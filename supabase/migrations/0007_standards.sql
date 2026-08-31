-- The record of how every output was checked. APPEND ONLY (K4).
--
-- There is no UPDATE and no DELETE here: not for the agent, not for the
-- service role, not for anyone. A finding is never edited and never removed.
-- When a repair fixes something, the proof is that the NEXT round's review
-- does not contain the finding — not that the old row changed.
--
-- Three layers hold that, and they do NOT hold it equally. Measured against
-- the live database rather than assumed:
--
--   1. No UPDATE or DELETE policy is written. This stops `authenticated`,
--      which is the role every PostgREST request arrives as, and therefore
--      every request the application makes on a user's behalf.
--
--   2. No UPDATE, DELETE or TRUNCATE privilege is granted (0008 removes the
--      TRUNCATE that default privileges left behind). This is the layer doing
--      the real work: `service_role` carries BYPASSRLS, so policies are
--      invisible to it and only a missing privilege stops it. Section 5 said
--      this first — a policy can be forgotten, a privilege that was never
--      granted cannot be.
--
--   3. FORCE ROW LEVEL SECURITY, which subjects a table owner to its own
--      policies. Worth having, but it is NOT the guarantee: BYPASSRLS beats
--      FORCE, and the migration role has both BYPASSRLS and ownership. An
--      insert as that role was attempted here and succeeded.
--
-- So the honest statement of K4 is: no role the application can reach may
-- edit or remove a row. The migration role can, because it can also drop the
-- table; no arrangement of policies changes that. The section 12 check has to
-- be run as `authenticated` to mean anything.

create table public.standards_reviews (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,

  asset_type text not null check (
    asset_type in (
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

  -- 0 is the first generation, 1 and 2 are the repair rounds. Section 6.1 caps
  -- repairs at two, so a round of 3 means the loop guard failed.
  round integer not null check (round between 0 and 2),

  -- The exact text that was reviewed. Kept so a finding can be read back
  -- against what produced it, years later, without guessing.
  input_text text not null,

  status text not null check (status in ('clean', 'issues')),

  -- The country given to the model as CONTEXT (section 6.2). It does not fork
  -- the rules; it is recorded so a later question about why a phrase was read
  -- one way has an answer.
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),

  -- Which version of the standard produced this row. Old rows are never
  -- reinterpreted under a newer standard.
  standard_version text not null check (length(trim(standard_version)) > 0),
  model_id text not null check (length(trim(model_id)) > 0),

  reviewed_at timestamptz not null default now()
);

comment on table public.standards_reviews is
  'K4: append only. No UPDATE, no DELETE, for any role. A resolved finding is proved by its absence from the next round, never by an edit.';

create index standards_reviews_listing_idx
  on public.standards_reviews (listing_id, asset_type, reviewed_at desc);

create table public.standards_findings (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.standards_reviews (id) on delete cascade,

  category text not null check (
    category in (
      'protected_class_direct',
      'occupant_targeting',
      'proxy_language',
      'exclusionary',
      'steering',
      'unverified_claim'
    )
  ),

  severity text not null check (severity in ('block', 'warn', 'info')),

  -- The span as it appeared in the reviewed text, and why it was flagged.
  excerpt text not null check (length(trim(excerpt)) > 0),
  explanation text not null check (length(trim(explanation)) > 0),
  suggestion text
);

comment on table public.standards_findings is
  'K4: append only, like its parent review. Cascade on the review is the only way a row leaves.';

create index standards_findings_review_idx
  on public.standards_findings (review_id);

-- Row level security -----------------------------------------------------------

alter table public.standards_reviews enable row level security;
alter table public.standards_reviews force row level security;

alter table public.standards_findings enable row level security;
alter table public.standards_findings force row level security;

-- SELECT and INSERT only. The absence of the other two policies IS the rule.

create policy "Agents can read reviews of their own listings"
  on public.standards_reviews for select to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

create policy "Agents can record reviews for their own listings"
  on public.standards_reviews for insert to authenticated
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

create policy "Agents can read findings of their own reviews"
  on public.standards_findings for select to authenticated
  using (
    exists (
      select 1
      from public.standards_reviews r
      join public.listings l on l.id = r.listing_id
      where r.id = review_id and l.agent_id = (select auth.uid())
    )
  );

create policy "Agents can record findings for their own reviews"
  on public.standards_findings for insert to authenticated
  with check (
    exists (
      select 1
      from public.standards_reviews r
      join public.listings l on l.id = r.listing_id
      where r.id = review_id and l.agent_id = (select auth.uid())
    )
  );

-- Privileges -------------------------------------------------------------------

revoke all on table public.standards_reviews from anon, authenticated;
revoke all on table public.standards_findings from anon, authenticated;

grant select, insert on table public.standards_reviews to authenticated;
grant select, insert on table public.standards_findings to authenticated;

-- Deliberately absent, and not an oversight:
--   grant update ... -- never
--   grant delete ... -- never
