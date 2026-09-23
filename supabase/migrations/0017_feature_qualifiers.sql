-- Feature qualifiers: where a feature is, how far it goes, which way it faces.
--
-- A listed feature says a thing exists. Standard version 2 made everything
-- copy adds to it — "a garden to the rear", "hardwood floors throughout",
-- "south-facing" — a claim that needs support, because the first live run
-- placed a garage "out front" that nobody had placed. Refusing those additions
-- is only half the answer: when the agent knows the garden is at the back and
-- faces south, the copy should be able to say so. This is where they say it.
--
-- Three kinds, each a closed set, each optional. An empty qualifier means
-- "not recorded", and generation says nothing about it (K2).
--
--   extent       throughout | partial
--   position     front | rear | side | wraparound
--   orientation  the eight compass points, as `aspect` already uses them
--
-- The option lists are written here as check constraints AND in
-- /lib/listings/qualifiers.ts. The constraint is what holds; the TypeScript is
-- what renders. qualifiers.test.ts compares the two against this file so they
-- cannot drift apart unnoticed.

-- Which qualifiers a catalog entry accepts ---------------------------------------

alter table public.feature_catalog
  add column qualifiers text[] not null default '{}'
    check (qualifiers <@ array['extent', 'position', 'orientation']::text[]);

comment on column public.feature_catalog.qualifiers is
  'Optional qualifiers a listing may record on this feature. Empty for most: a bay window has no extent worth recording.';

-- Floors, heating and glazing cover some of a property or all of it.
update public.feature_catalog
   set qualifiers = array['extent']
 where slug in (
   'hardwood_floors',
   'carpeted_floors',
   'tiled_floors',
   'laminate_floors',
   'polished_concrete_floors',
   'underfloor_heating',
   'high_ceilings',
   'glazing'
 );

-- Outdoor space sits somewhere and faces somewhere.
update public.feature_catalog
   set qualifiers = array['position', 'orientation']
 where slug in (
   'private_garden',
   'shared_garden',
   'patio',
   'decking',
   'terrace'
 );

-- Position without orientation: nobody sells a lawn or a garage by the way it
-- faces.
update public.feature_catalog
   set qualifiers = array['position']
 where slug in (
   'lawn',
   'courtyard',
   'attached_garage',
   'detached_garage',
   'carport',
   'driveway'
 );

-- Orientation without position: a balcony or roof terrace has no front or rear
-- of the plot, but it does face a direction.
update public.feature_catalog
   set qualifiers = array['orientation']
 where slug in (
   'balcony',
   'roof_terrace'
 );

-- The recorded qualifiers ---------------------------------------------------------

alter table public.listing_features
  add column extent text
    check (extent in ('throughout', 'partial')),
  add column position text
    check (position in ('front', 'rear', 'side', 'wraparound')),
  add column orientation text
    check (orientation in (
      'north', 'north_east', 'east', 'south_east',
      'south', 'south_west', 'west', 'north_west'
    ));

comment on column public.listing_features.extent is
  'throughout | partial. Null means not recorded, and copy says nothing about extent.';
comment on column public.listing_features.position is
  'front | rear | side | wraparound. Null means not recorded.';
comment on column public.listing_features.orientation is
  'Compass point the feature faces. Null means not recorded.';

-- The trigger gains one rule: a qualifier is accepted only where the catalog
-- entry allows it. A check constraint could hold the option lists but not this
-- — it needs the catalog row, which is why it lives with the value rules.

create or replace function public.validate_listing_feature()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  entry record;
begin
  select value_type, value_options, active, qualifiers
    into entry
    from public.feature_catalog
   where id = new.feature_id;

  if not found then
    raise exception 'feature % is not in the catalog', new.feature_id;
  end if;

  if not entry.active then
    raise exception 'feature % is no longer selectable', new.feature_id;
  end if;

  if entry.value_type = 'none' then
    if new.value_numeric is not null or new.value_option is not null then
      raise exception 'feature % takes no value', new.feature_id;
    end if;

  elsif entry.value_type = 'number' then
    if new.value_numeric is null or new.value_option is not null then
      raise exception 'feature % needs a number and nothing else', new.feature_id;
    end if;

  elsif entry.value_type = 'enum' then
    if new.value_option is null or new.value_numeric is not null then
      raise exception 'feature % needs one of its options and nothing else', new.feature_id;
    end if;
    if not (new.value_option = any (entry.value_options)) then
      raise exception 'value % is not an option for feature %', new.value_option, new.feature_id;
    end if;
  end if;

  if new.extent is not null and not ('extent' = any (entry.qualifiers)) then
    raise exception 'feature % does not take an extent', new.feature_id;
  end if;

  if new.position is not null and not ('position' = any (entry.qualifiers)) then
    raise exception 'feature % does not take a position', new.feature_id;
  end if;

  if new.orientation is not null and not ('orientation' = any (entry.qualifiers)) then
    raise exception 'feature % does not take an orientation', new.feature_id;
  end if;

  return new;
end;
$$;

-- Grants: none needed. listing_features and feature_catalog are granted at
-- table level (0004, 0005), which covers columns added later. anon reads
-- neither table.
