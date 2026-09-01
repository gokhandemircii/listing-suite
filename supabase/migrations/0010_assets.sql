-- Generated outputs. K11 lives in one column here.
--
-- review_id is NOT NULL and points at the review that judged this exact text.
-- An output row therefore cannot exist without the record of how it was
-- checked, and the ordering that follows is not a convention anyone has to
-- remember: standards_reviews is inserted first because assets cannot be
-- inserted at all until it is.
--
-- This constraint is not relaxable. There is no nullable variant, no default,
-- no "temporarily" — section 2, K11.

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,

  type text not null check (
    type in (
      'listing_description',
      'short_description',
      'social_caption',
      'reel_script',
      'email',
      'flyer',
      'landing_page',
      'viewing_invite'
    )
  ),

  -- Regenerating or editing writes a new version rather than replacing one.
  version integer not null check (version >= 1),

  -- jsonb because the eight output types are not one shape: a description is a
  -- string, social captions are several, a reel script has shots.
  content jsonb not null,

  source text not null check (source in ('generated', 'repaired', 'edited')),

  -- Section 6.4. True only when a blocking finding survived both repair
  -- rounds, which is expected to be under 1% of outputs.
  needs_attention boolean not null default false,

  -- K11.
  review_id uuid not null references public.standards_reviews (id),

  created_at timestamptz not null default now(),

  unique (listing_id, type, version)
);

comment on table public.assets is
  'K11: review_id is NOT NULL, so an output cannot exist without the review that checked it. The insert order follows from the constraint, not from discipline.';

create index assets_listing_type_idx
  on public.assets (listing_id, type, version desc);

alter table public.assets enable row level security;

create policy "Agents can read outputs for their own listings"
  on public.assets for select to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

create policy "Agents can write outputs for their own listings"
  on public.assets for insert to authenticated
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

-- needs_attention is cleared by writing a new version, not by editing this one
-- (section 6.4), so there is no UPDATE policy. Regenerating produces a new row
-- with its own review; that is the whole mechanism.
create policy "Agents can remove outputs for their own listings"
  on public.assets for delete to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

revoke all on table public.assets from anon, authenticated;
grant select, insert, delete on table public.assets to authenticated;

-- anon reads nothing yet. The public page (phase 3) needs 'landing_page' at the
-- newest version for an active listing, and that policy belongs with the rest
-- of the anon rules.
