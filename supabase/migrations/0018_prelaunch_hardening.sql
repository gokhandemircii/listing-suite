-- Pre-launch hardening: the database findings of the pre-launch audit.
--
-- Five fixes, each tested against the live project before and after:
--
--   1. The invite gate was enforced only in the signup server action. Signup
--      itself is a public Supabase Auth endpoint reachable with the publishable
--      key, so an account could be created without any code, and nothing below
--      the app stopped it from being used.
--   2. The public page could never read the agent's unit preference: anon had
--      that column but not `id`, so filtering by id was denied, the page fell
--      back to metric, and an imperial agent's page printed m² beside copy in
--      sq ft — to visitors only; the agent, signed in, saw it right.
--   3. anon could read every version of a published listing's page copy, not
--      only the latest (section 5 says latest only). A corrected price stayed
--      readable in the old version.
--   4. anon could read the raw disclosure form fields, not only the rendered
--      block the page prints.
--   5. Three foreign keys had no covering index.

-- 1. Invites are spent where a profile is made ------------------------------------
--
-- The code travels in the signup's user metadata and is spent atomically when
-- the agent row is created, in the same statement. An account made straight
-- against the Auth API, with no code or a spent one, can sign in and can do
-- nothing: every page past onboarding needs an agent row, and this is the only
-- way one comes to exist.
--
-- Spending at profile creation rather than at signup also means an unconfirmed
-- signup no longer burns a code the person can then never use.

create or replace function public.spend_invite_for_new_agent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_spent boolean;
begin
  select upper(trim(u.raw_user_meta_data ->> 'invite_code'))
    into v_code
    from auth.users u
   where u.id = new.id;

  update public.invite_codes
     set uses = uses + 1
   where code = v_code
     and uses < max_uses
     and (expires_at is null or expires_at > now())
  returning true into v_spent;

  if not coalesce(v_spent, false) then
    raise exception 'invite_required: this account has no usable invite code'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.spend_invite_for_new_agent() from public, anon, authenticated;

create trigger agents_require_invite
  before insert on public.agents
  for each row execute function public.spend_invite_for_new_agent();

-- The code is now spent by the trigger alone. Calling redeem directly from
-- outside only ever let someone burn a code they knew without using it.
revoke execute on function public.redeem_invite_code(text) from anon, authenticated;

-- 2. The public page may filter agents by id -----------------------------------------
--
-- id is already public as listings.agent_id, so this exposes nothing new.

grant select (id) on table public.agents to anon;

-- 3. Only the latest page copy is public ----------------------------------------------
--
-- A security definer helper because a policy on assets that queried assets
-- would recurse through its own RLS. It answers only for published listings.

create or replace function public.latest_page_version(p_listing_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select max(a.version)
    from public.assets a
   where a.listing_id = p_listing_id
     and a.type = 'landing_page'
     and public.listing_is_public(p_listing_id);
$$;

revoke all on function public.latest_page_version(uuid) from public;
grant execute on function public.latest_page_version(uuid) to anon, authenticated;

drop policy "Anyone can read the page copy of a published listing" on public.assets;

create policy "Anyone can read the current page copy of a published listing"
  on public.assets for select to anon
  using (
    type = 'landing_page'
    and public.listing_is_public(listing_id)
    and version = public.latest_page_version(listing_id)
  );

-- 4. anon reads the printed block, not the form behind it ----------------------------

revoke select on table public.agent_disclosures from anon;
grant select (agent_id, rendered_block) on table public.agent_disclosures to anon;

-- 5. Covering indexes for foreign keys ---------------------------------------------------

create index if not exists assets_review_id_idx on public.assets (review_id);
create index if not exists feedback_agent_id_idx on public.feedback (agent_id);
create index if not exists listing_features_feature_id_idx on public.listing_features (feature_id);
