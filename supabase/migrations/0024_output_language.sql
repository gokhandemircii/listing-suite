-- An output now knows which language it is written in.
--
-- The product is Turkish and stays Turkish (A16.11): the agent's screens, the
-- standard, the prompts and the default output are all Turkish, and nothing
-- about that changes here. What this adds is a second rendering of an output
-- that already exists, for the foreign buyer or tenant looking at a property
-- in Turkey. It is an extra, produced on request, per listing.
--
-- This is not the i18n layer section 10 rules out. There is no locale
-- routing, no dictionary, no second set of screens, and no second writing
-- standard — one standard still governs every output (section 6.2). An
-- English asset is a row beside the Turkish one, not a parallel product.

alter table public.assets
  add column language text not null default 'tr'
    check (language in ('tr', 'en'));

-- Rows written before the product was translated were English. Stamping all
-- of them 'tr' would be convenient and false, and these rows are the evidence
-- the standard layer is measured against.
update public.assets set language = 'en' where created_at < timestamptz '2026-11-17';

-- One version sequence per language. Without language in the key, writing an
-- English rendering of an output would collide with the Turkish one it was
-- translated from, and the only way out would have been to bump the Turkish
-- version — which would mean the Turkish output changed, when it did not.
alter table public.assets drop constraint assets_listing_id_type_version_key;
alter table public.assets
  add constraint assets_listing_id_type_language_version_key
    unique (listing_id, type, language, version);

comment on column public.assets.language is
  'ISO 639-1. The language the output is written in. Turkish is the product''s
   own language and the default; English is an optional second rendering of an
   output that already passed the standard in Turkish.';

-- The review records the language it read, next to the country code and the
-- standard version it already records. Nullable, and deliberately: these rows
-- are append-only (K4) and nothing may be asserted about the ones written
-- before the column existed. Null means the language was not recorded, which
-- is true, where 'tr' would have been a guess written into evidence.
alter table public.standards_reviews add column language text
  check (language is null or language in ('tr', 'en'));

comment on column public.standards_reviews.language is
  'ISO 639-1 of the reviewed text. Null on rows written before this column
   existed: not recorded, rather than assumed.';
