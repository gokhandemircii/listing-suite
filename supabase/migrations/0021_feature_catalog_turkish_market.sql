-- The features a Turkish listing leads with, which 0020 deliberately left out.
--
-- 0020 translated the catalogue; it said in its own header that the rows a
-- Turkish listing actually opens with were a separate job because they are new
-- rows and new shapes. This is that job.
--
-- What is NOT here, because the catalogue already carries it: asansör (`lift`),
-- otopark (`off_street_parking`, `residents_parking`, `visitor_parking`),
-- kapalı site (`gated_community`), ısıtma tipi (`heating_type`, whose `gas`
-- option is doğalgazlı ısıtma), cephe (`aspect`) and bina yaşı
-- (`listings.year_built`). Adding second rows for those would split one fact
-- across two slugs and give the verifier two places to look (K2).
--
-- Aidat is not here either: it is a sum of money, not a feature, so it belongs
-- on `listings` with a minor-unit column rather than in a catalogue whose
-- numeric values carry no currency. That is 0022.
--
-- Slugs stay English (section 8). Labels and option labels are Turkish; the
-- option *values* stay English machine words and are rendered for display in
-- lib/listings/features.ts, exactly as 0020 established.

-- Boolean rows -----------------------------------------------------------------
--
-- `natural_gas_connection` overlaps `heating_type = 'gas'` but is not the same
-- fact: Turkish listings state that the flat has a doğalgaz subscription even
-- where the heating is merkezi, and a plot or a shell unit can have the
-- connection and no heating system at all.
--
-- `security_staff` is separate from `concierge` for the same reason. A Turkish
-- site's 24-hour güvenlik is not a resepsiyon görevlisi; conflating them would
-- let the model write the wrong one from the right tick.

insert into public.feature_catalog (slug, label, category) values
  ('natural_gas_connection', 'Doğalgaz aboneliği', 'systems'),
  ('steel_door', 'Çelik kapı', 'interior'),
  ('security_staff', 'Güvenlik görevlisi', 'community')
on conflict (slug) do nothing;

-- Numeric rows -----------------------------------------------------------------
--
-- Which floor the unit is on, and how many the building has. Turkish listings
-- print both, and the pair is what makes "ara kat" or "en üst kat" checkable.
--
-- `floor_number` takes negatives (bodrum) and zero (zemin kat); the column is
-- `numeric`, so nothing here forbids that, and the form's own validation is
-- what decides the sensible range.

insert into public.feature_catalog (slug, label, category, value_type, value_unit) values
  ('floor_number', 'Bulunduğu kat', 'interior', 'number', 'floor'),
  ('total_floors', 'Binadaki kat sayısı', 'community', 'number', 'floor')
on conflict (slug) do nothing;

-- One-of rows --------------------------------------------------------------------
--
-- `furnishing` is a three-way state in Turkish listings, not a boolean: eşyalı,
-- yarı eşyalı and boş are each written as such, and "not furnished" is a thing
-- an agent states rather than omits.
--
-- Tapu durumu (kat mülkiyeti / kat irtifakı / hisseli) is NOT here, though a
-- Turkish listing prints it. Every category this table allows — interior,
-- exterior, systems, community — describes part of a building, and a deed type
-- is a fact about a document. Filing it under "İç mekân" would put it in the
-- wrong group in the form and teach the catalogue that its categories mean
-- nothing. It needs a category of its own, which is a check-constraint change
-- and a separate decision.

insert into public.feature_catalog (slug, label, category, value_type, value_options) values
  ('furnishing', 'Eşya durumu', 'interior', 'enum',
   array['furnished', 'part_furnished', 'unfurnished'])
on conflict (slug) do nothing;
