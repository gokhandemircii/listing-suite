-- Writes a review and its findings in one statement, or neither.
--
-- Two round trips would have a failure mode that matters here: the review row
-- lands, the findings do not, and the record now says a piece of copy was
-- checked and found clean when it was not. On an append-only table (K4) that
-- lie cannot be corrected afterwards — there is no UPDATE — so it has to be
-- impossible to write in the first place. A function body is one transaction.
--
-- security invoker, so the caller's own row level security applies: an agent
-- can only record a review for a listing the INSERT policy already lets them
-- reach. The function grants no authority it did not have.

create or replace function public.record_standards_review(
  p_listing_id uuid,
  p_asset_type text,
  p_round integer,
  p_input_text text,
  p_status text,
  p_country_code text,
  p_standard_version text,
  p_model_id text,
  p_findings jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_review_id uuid;
begin
  insert into public.standards_reviews (
    listing_id, asset_type, round, input_text,
    status, country_code, standard_version, model_id
  )
  values (
    p_listing_id, p_asset_type, p_round, p_input_text,
    p_status, p_country_code, p_standard_version, p_model_id
  )
  returning id into v_review_id;

  -- The column checks on standards_findings still apply to every row here, so
  -- a malformed finding fails the whole call rather than being written half.
  insert into public.standards_findings (
    review_id, category, severity, excerpt, explanation, suggestion
  )
  select
    v_review_id,
    finding ->> 'category',
    finding ->> 'severity',
    finding ->> 'excerpt',
    finding ->> 'explanation',
    nullif(finding ->> 'suggestion', '')
  from jsonb_array_elements(coalesce(p_findings, '[]'::jsonb)) as finding;

  return v_review_id;
end;
$$;

comment on function public.record_standards_review is
  'K4: a review and its findings are written together or not at all. There is no UPDATE to fix a half-written record with.';

-- EXECUTE is granted to PUBLIC by default. Narrow it to the one role that
-- should be calling this.
revoke all on function public.record_standards_review(
  uuid, text, integer, text, text, text, text, text, jsonb
) from public, anon;

grant execute on function public.record_standards_review(
  uuid, text, integer, text, text, text, text, text, jsonb
) to authenticated;
