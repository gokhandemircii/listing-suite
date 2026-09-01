-- Product metrics (section 11, phase 4).
--
-- No tracking table and no events. Every number section 11 asks for is already
-- implied by what the product stores: a repair round left a review row, an
-- output that needed an agent's eye left needs_attention, an agent who came
-- back left a newer updated_at. Adding an event pipeline to re-record facts the
-- database already holds would be new machinery that can disagree with the
-- truth.
--
-- security_invoker on every view, so row level security still applies to
-- whoever is asking. Combined with granting nothing to anon or authenticated,
-- that means these are readable only by a role that bypasses RLS — the SQL
-- editor, not the application. An agent cannot read another agent's numbers
-- even by accident, because the view has no privileges to offer them.

-- One row per delivered output, with how it got there ---------------------------

create view public.metrics_outputs with (security_invoker = true) as
select
  a.id            as asset_id,
  a.listing_id,
  l.agent_id,
  a.type,
  a.version,
  a.source,
  a.needs_attention,
  a.created_at,
  -- The review this output points at is the one that judged the delivered
  -- text, so its round is the number of repairs it took: 0 clean first time,
  -- 1 or 2 repaired (section 6.1).
  r.round         as rounds_used,
  r.status        as final_status,
  r.standard_version,
  r.model_id
from public.assets a
join public.listings l on l.id = a.listing_id
join public.standards_reviews r on r.id = a.review_id;

comment on view public.metrics_outputs is
  'Every output ever delivered, with the rounds it took. The grain the other metric views aggregate.';

-- Repair rate and the rare path -------------------------------------------------

create view public.metrics_repair_rate with (security_invoker = true) as
select
  date_trunc('month', created_at)                       as month,
  count(*)                                              as outputs,
  count(*) filter (where rounds_used = 0)               as clean_first_time,
  count(*) filter (where rounds_used >= 1)              as repaired,
  count(*) filter (where rounds_used = 2)               as repaired_twice,
  count(*) filter (where needs_attention)               as needed_attention,
  -- Section 9 watches this: under 90% and the rare path stops being rare.
  round(
    100.0 * count(*) filter (where not needs_attention) / nullif(count(*), 0),
    1
  )                                                     as cleared_pct,
  -- Section 6.4 expects this under 1%.
  round(
    100.0 * count(*) filter (where needs_attention) / nullif(count(*), 0),
    1
  )                                                     as attention_pct
from public.metrics_outputs
group by 1;

comment on view public.metrics_repair_rate is
  'Section 9: cleared_pct should stay at or above 90. Section 6.4: attention_pct should stay under 1.';

-- How many of the seven outputs a listing actually uses --------------------------

create view public.metrics_output_breadth with (security_invoker = true) as
select
  l.id                        as listing_id,
  l.agent_id,
  l.created_at,
  count(distinct a.type)      as output_types
from public.listings l
left join public.assets a on a.listing_id = l.id
group by 1, 2, 3;

comment on view public.metrics_output_breadth is
  'The differentiator, measured: a listing that only ever produces one output is a listing the product did not earn.';

-- Listings per agent per month ---------------------------------------------------

create view public.metrics_listings_per_agent with (security_invoker = true) as
select
  date_trunc('month', created_at)  as month,
  agent_id,
  count(*)                         as listings
from public.listings
group by 1, 2;

-- Retention ----------------------------------------------------------------------

create view public.metrics_retention with (security_invoker = true) as
select
  ag.id                            as agent_id,
  ag.created_at                    as signed_up_at,
  activity.last_activity_at,
  -- Doing anything at all counts: editing a listing or producing an output.
  -- A stricter definition would need an event log this project does not keep.
  (activity.last_activity_at >= ag.created_at + interval '30 days')
                                   as active_at_day_30,
  (now() >= ag.created_at + interval '30 days')
                                   as day_30_reached
from public.agents ag
cross join lateral (
  select greatest(
    ag.created_at,
    coalesce((
      select max(l.updated_at) from public.listings l where l.agent_id = ag.id
    ), ag.created_at),
    coalesce((
      select max(a.created_at)
      from public.assets a
      join public.listings l2 on l2.id = a.listing_id
      where l2.agent_id = ag.id
    ), ag.created_at)
  ) as last_activity_at
) as activity;

comment on view public.metrics_retention is
  'D30. Only count agents whose day_30_reached is true; the rest have not had the chance yet.';

-- Privileges ---------------------------------------------------------------------

-- Nothing to anon, nothing to authenticated. These aggregate across agents, so
-- the only role that should read them is one running the SQL editor.
revoke all on public.metrics_outputs from anon, authenticated;
revoke all on public.metrics_repair_rate from anon, authenticated;
revoke all on public.metrics_output_breadth from anon, authenticated;
revoke all on public.metrics_listings_per_agent from anon, authenticated;
revoke all on public.metrics_retention from anon, authenticated;
