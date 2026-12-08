-- Two additions to `listings` for the Turkish market (A16.11). Both are
-- additive: no column is dropped, no existing value becomes invalid, and every
-- row already in the table stays legal under the new constraints.

-- Aidat -------------------------------------------------------------------------
--
-- The monthly service charge. A Turkish listing states it next to the price,
-- and a buyer treats it as part of the cost of living there — leaving it out
-- was the single most visible gap in the form.
--
-- It follows section 5's canonical money rule exactly: integer minor units, no
-- float, no "cents" assumption. It carries no currency of its own because it is
-- always in the listing's own currency; a service charge billed in a different
-- currency from the price is not a case this product has, and inventing a
-- second currency column to allow for it would mean every reader has to decide
-- which of the two applies.
--
-- Nullable, and null means "not recorded" rather than zero. The difference
-- matters to K2: a listing that never recorded a service charge must produce
-- text that says nothing about one, and 0 would have the model write "aidat
-- yok", which is a claim nobody made.

alter table public.listings
  add column monthly_dues_minor_units bigint
    check (monthly_dues_minor_units is null or monthly_dues_minor_units >= 0);

comment on column public.listings.monthly_dues_minor_units is
  'Aidat: monthly service charge, in the minor units of this listing''s currency_code. Null means not recorded, which is not the same as zero (K2).';

-- Property types ----------------------------------------------------------------
--
-- Three Turkish categories the enum had no slot for. lib/listings/form.ts said
-- so in a comment: condo was being labelled "Rezidans" because it was the
-- nearest available box, and villa and yazlık had nowhere to go at all.
--
-- The six existing values stay. Dropping 'townhouse' or re-pointing 'condo'
-- would rewrite listings that already exist and silently change what their
-- generated text was written from, and a check constraint cannot be narrowed
-- without deciding what happens to the rows that fail it. Adding is free;
-- removing is not, so the enum only grows.
--
-- 'duplex' is the Turkish dubleks — a single dwelling over two floors — not the
-- North American duplex, which is two dwellings in one building. The slug is
-- the same word in both markets and the product is single-market (A16.11), so
-- the label is what disambiguates; the comment is here so that a later port
-- does not read the slug and assume the other meaning.

alter table public.listings
  drop constraint if exists listings_property_type_check;

alter table public.listings
  add constraint listings_property_type_check check (
    property_type in (
      'house', 'apartment', 'condo', 'townhouse', 'land', 'commercial',
      'villa', 'summer_house', 'duplex'
    )
  );
