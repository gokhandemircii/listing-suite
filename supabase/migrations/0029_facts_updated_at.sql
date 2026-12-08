-- When was this listing's description last made wrong?
--
-- The product's claim is that the text comes from the data (K2). The
-- corollary went unsaid: change the data and a stored text becomes false.
-- An agent who corrects a price keeps a listing description quoting the old
-- one, and nothing anywhere said so. That is the worst failure this product
-- can have, because the stale text looks finished.
--
-- `updated_at` cannot answer it. It is bumped by anything that touches the
-- row, including marking a listing sold and setting its description length,
-- and neither of those makes a sentence untrue. A warning that fires on a
-- status change is a warning the agent learns to ignore.
--
-- So: a second timestamp that moves only when something the writers read
-- changes. Enforced in the database rather than in the actions, because four
-- code paths already write this table and the fifth would forget.

alter table public.listings
  add column facts_updated_at timestamptz;

-- Backfilled to created_at, not now(). We do not know when an existing
-- listing's facts last changed, and the two errors are not equal: too early
-- means an old edit goes unflagged, too late announces every text written
-- before today as stale. Understating is the safe direction.
update public.listings set facts_updated_at = created_at;

alter table public.listings
  alter column facts_updated_at set default now(),
  alter column facts_updated_at set not null;

comment on column public.listings.facts_updated_at is
  'Last change to a column the generators read. Not bumped by status or description_limit. Compared against assets.created_at to spot stale text.';

-- The describing columns, listed once. Status, description_limit, slug and
-- the timestamps are deliberately absent: none of them appears in any
-- generated sentence.
create or replace function public.listings_touch_facts()
returns trigger
language plpgsql
as $$
begin
  if  new.country_code               is distinct from old.country_code
  or  new.admin_area                 is distinct from old.admin_area
  or  new.locality                   is distinct from old.locality
  or  new.postal_code                is distinct from old.postal_code
  or  new.address_line               is distinct from old.address_line
  or  new.property_type              is distinct from old.property_type
  or  new.listing_kind               is distinct from old.listing_kind
  or  new.beds                       is distinct from old.beds
  or  new.baths                      is distinct from old.baths
  or  new.rooms                      is distinct from old.rooms
  or  new.area_sqm                   is distinct from old.area_sqm
  or  new.lot_sqm                    is distinct from old.lot_sqm
  or  new.year_built                 is distinct from old.year_built
  or  new.price_minor_units          is distinct from old.price_minor_units
  or  new.monthly_dues_minor_units   is distinct from old.monthly_dues_minor_units
  or  new.deposit_minor_units        is distinct from old.deposit_minor_units
  or  new.currency_code              is distinct from old.currency_code
  or  new.portal_reference           is distinct from old.portal_reference
  then
    new.facts_updated_at := now();
  end if;
  return new;
end;
$$;

create trigger listings_touch_facts
  before update on public.listings
  for each row
  execute function public.listings_touch_facts();

-- Features are facts too, and they live in another table. A feature-only
-- edit changes no listings column, so the trigger above never sees it; this
-- one reaches across. It bumps updated_at through that table's own trigger,
-- which is harmless: updated_at was always the broad one.
create or replace function public.listing_features_touch_facts()
returns trigger
language plpgsql
as $$
begin
  update public.listings
     set facts_updated_at = now()
   where id = coalesce(new.listing_id, old.listing_id);
  return null;
end;
$$;

create trigger listing_features_touch_facts
  after insert or update or delete on public.listing_features
  for each row
  execute function public.listing_features_touch_facts();
