-- record_standards_review learns the language of the text it reviewed.
--
-- Migration 0024 added standards_reviews.language, but nothing could write it:
-- a review row is only ever inserted through this function, because K4 needs
-- the review and its findings to land in one transaction or not at all. A
-- column nothing can fill is a column that lies by omission.
--
-- The old signature is dropped rather than left beside the new one. Adding a
-- parameter with a default creates an overload, not a replacement, and two
-- functions of the same name differing only by a defaulted argument make
-- every call ambiguous — Postgres refuses it at call time, which would mean
-- the review stops being recorded at all.
--
-- p_language defaults to null so the shape of the record stays honest: null
-- means not recorded, which is what the rows written before 0024 are.

drop function if exists public.record_standards_review(
  uuid, text, integer, text, text, text, text, text, jsonb
);

create or replace function public.record_standards_review(
  p_listing_id uuid,
  p_asset_type text,
  p_round integer,
  p_input_text text,
  p_status text,
  p_country_code text,
  p_standard_version text,
  p_model_id text,
  p_findings jsonb,
  p_language text default null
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
    status, country_code, standard_version, model_id, language
  )
  values (
    p_listing_id, p_asset_type, p_round, p_input_text,
    p_status, p_country_code, p_standard_version, p_model_id, p_language
  )
  returning id into v_review_id;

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

revoke all on function public.record_standards_review(
  uuid, text, integer, text, text, text, text, text, jsonb, text
) from public, anon;

grant execute on function public.record_standards_review(
  uuid, text, integer, text, text, text, text, text, jsonb, text
) to authenticated;
