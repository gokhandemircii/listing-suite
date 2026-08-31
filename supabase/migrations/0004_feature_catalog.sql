-- Controlled feature dictionary. This table is the ground K2 stands on: a
-- generated sentence may only name a feature that exists here AND is attached
-- to the listing, and /lib/ai/verify.ts checks that in code rather than asking
-- the model nicely.
--
-- Entries are facts about a building, not selling points. "gated_community" is
-- here because it is a real, checkable attribute of a property; whether a
-- sentence about it drifts into exclusivity language is the writing standard's
-- job (section 6.2), not this table's. Keeping the two apart is deliberate —
-- a catalog that quietly drops true attributes to avoid awkward phrasing would
-- push agents back to free text, which is the one thing K2 cannot police.
--
-- Labels are English, and where British and American English genuinely diverge
-- both terms appear. Section 8 says no country is the default; a US agent
-- hunting for "closet" and finding only "wardrobe" is that rule breaking in a
-- small way.

create table public.feature_catalog (
  id uuid primary key default gen_random_uuid(),

  -- Stable identifier used by prompts, tests and verification. Never renamed:
  -- a slug that changes silently breaks every listing that points at it.
  slug text unique not null check (slug ~ '^[a-z][a-z0-9_]*$'),

  label text not null check (length(trim(label)) > 0),

  category text not null
    check (category in ('interior', 'exterior', 'systems', 'community')),

  -- 'none'   the feature is present or it is not
  -- 'number' it carries a quantity (two-car garage, 4 kW of panels)
  -- 'enum'   it carries one of a fixed set of values (heating is gas or oil…)
  value_type text not null default 'none'
    check (value_type in ('none', 'number', 'enum')),

  value_unit text check (value_unit is null or value_unit ~ '^[a-z][a-z0-9_]*$'),
  value_options text[],

  active boolean not null default true,

  -- The three shapes are mutually exclusive. Without this, a row could claim
  -- to be an enum and carry no options, and the listing form would render a
  -- select with nothing in it.
  constraint feature_catalog_value_shape check (
    (value_type = 'none' and value_unit is null and value_options is null)
    or (value_type = 'number' and value_options is null)
    or (
      value_type = 'enum'
      and value_unit is null
      and value_options is not null
      and array_length(value_options, 1) >= 2
    )
  )
);

comment on table public.feature_catalog is
  'K2 depends on this being the only vocabulary a listing can draw on. Rows are added by migration, never by the application.';

alter table public.feature_catalog enable row level security;

-- Shared reference data: every signed-in agent reads the same rows. There is
-- nothing per-agent here, so there is nothing to scope.
create policy "Signed-in agents can read the catalog"
  on public.feature_catalog for select to authenticated
  using (true);

revoke all on table public.feature_catalog from anon, authenticated;
grant select on table public.feature_catalog to authenticated;

-- No insert, update or delete privilege to anyone. The catalog changes by
-- migration, which is what keeps "the model may only use these words" a
-- statement about the database rather than about the application's good
-- behaviour.

-- Seed ------------------------------------------------------------------------

-- Present-or-absent features. value_type defaults to 'none'.

insert into public.feature_catalog (slug, label, category) values
  ('hardwood_floors', 'Hardwood floors', 'interior'),
  ('tiled_floors', 'Tiled floors', 'interior'),
  ('carpeted_floors', 'Carpeted floors', 'interior'),
  ('laminate_floors', 'Laminate floors', 'interior'),
  ('polished_concrete_floors', 'Polished concrete floors', 'interior'),
  ('underfloor_heating', 'Underfloor heating', 'interior'),
  ('open_plan_living', 'Open-plan living area', 'interior'),
  ('separate_dining_room', 'Separate dining room', 'interior'),
  ('home_office', 'Home office', 'interior'),
  ('utility_room', 'Utility room', 'interior'),
  ('pantry', 'Pantry', 'interior'),
  ('walk_in_wardrobe', 'Walk-in wardrobe / closet', 'interior'),
  ('built_in_wardrobes', 'Built-in wardrobes / closets', 'interior'),
  ('en_suite_bathroom', 'En-suite bathroom', 'interior'),
  ('guest_cloakroom', 'Guest cloakroom / powder room', 'interior'),
  ('bathtub', 'Bathtub', 'interior'),
  ('walk_in_shower', 'Walk-in shower', 'interior'),
  ('wood_burning_stove', 'Wood-burning stove', 'interior'),
  ('high_ceilings', 'High ceilings', 'interior'),
  ('exposed_beams', 'Exposed beams', 'interior'),
  ('bay_window', 'Bay window', 'interior'),
  ('skylight', 'Skylight', 'interior'),
  ('basement', 'Basement', 'interior'),
  ('cellar', 'Cellar', 'interior'),
  ('attic_storage', 'Attic / loft storage', 'interior'),
  ('loft_conversion', 'Loft / attic conversion', 'interior'),
  ('kitchen_island', 'Kitchen island', 'interior'),
  ('breakfast_bar', 'Breakfast bar', 'interior'),
  ('stone_worktops', 'Stone worktops / countertops', 'interior'),
  ('integrated_appliances', 'Integrated appliances', 'interior'),
  ('laundry_room', 'Laundry room', 'interior'),
  ('wine_cellar', 'Wine cellar', 'interior'),
  ('media_room', 'Media room', 'interior'),
  ('home_gym', 'Home gym', 'interior'),

  ('private_garden', 'Private garden / yard', 'exterior'),
  ('shared_garden', 'Shared garden / yard', 'exterior'),
  ('courtyard', 'Courtyard', 'exterior'),
  ('terrace', 'Terrace', 'exterior'),
  ('roof_terrace', 'Roof terrace', 'exterior'),
  ('patio', 'Patio', 'exterior'),
  ('decking', 'Deck / decking', 'exterior'),
  ('swimming_pool', 'Swimming pool', 'exterior'),
  ('hot_tub', 'Hot tub', 'exterior'),
  ('outdoor_kitchen', 'Outdoor kitchen', 'exterior'),
  ('garden_shed', 'Garden shed', 'exterior'),
  ('greenhouse', 'Greenhouse', 'exterior'),
  ('outbuilding_workshop', 'Outbuilding or workshop', 'exterior'),
  ('driveway', 'Driveway', 'exterior'),
  ('gated_entrance', 'Gated entrance', 'exterior'),
  ('mature_trees', 'Mature trees', 'exterior'),
  ('lawn', 'Lawn', 'exterior'),
  ('irrigation_system', 'Irrigation system', 'exterior'),
  ('sea_view', 'Sea view', 'exterior'),
  ('mountain_view', 'Mountain view', 'exterior'),
  ('river_view', 'River view', 'exterior'),
  ('park_view', 'Park view', 'exterior'),
  ('city_view', 'City view', 'exterior'),
  ('corner_plot', 'Corner plot', 'exterior'),
  ('cul_de_sac_position', 'Cul-de-sac position', 'exterior'),

  ('insulation_upgraded', 'Upgraded insulation', 'systems'),
  ('solar_hot_water', 'Solar hot water', 'systems'),
  ('heat_recovery_ventilation', 'Heat recovery ventilation', 'systems'),
  ('water_softener', 'Water softener', 'systems'),
  ('rainwater_harvesting', 'Rainwater harvesting', 'systems'),
  ('backup_generator', 'Backup generator', 'systems'),
  ('smart_thermostat', 'Smart thermostat', 'systems'),
  ('smart_lighting', 'Smart lighting', 'systems'),
  ('security_alarm', 'Security alarm', 'systems'),
  ('cctv', 'CCTV', 'systems'),
  ('video_doorbell', 'Video doorbell', 'systems'),
  ('fire_sprinklers', 'Fire sprinklers', 'systems'),
  ('fibre_broadband', 'Fibre / fiber broadband', 'systems'),
  ('three_phase_power', 'Three-phase power', 'systems'),

  ('lift', 'Lift / elevator', 'community'),
  ('concierge', 'Concierge', 'community'),
  ('communal_gym', 'Communal gym', 'community'),
  ('communal_pool', 'Communal pool', 'community'),
  ('communal_garden', 'Communal garden / yard', 'community'),
  ('communal_roof_terrace', 'Communal roof terrace', 'community'),
  ('communal_laundry', 'Communal laundry', 'community'),
  ('secure_bike_storage', 'Secure bike storage', 'community'),
  ('residents_parking', 'Residents parking', 'community'),
  ('visitor_parking', 'Visitor parking', 'community'),
  ('childrens_play_area', 'Children''s play area', 'community'),
  ('clubhouse', 'Clubhouse', 'community'),
  ('tennis_court', 'Tennis court', 'community'),
  ('gated_community', 'Gated community', 'community'),
  ('on_site_management', 'On-site management', 'community'),
  ('step_free_access', 'Step-free access', 'community'),
  ('pet_friendly_building', 'Pet-friendly building', 'community')
on conflict (slug) do nothing;

-- Counted features. These are the reason value_type exists: without a number,
-- the catalog can support "attached garage" but not "two-car garage", and a
-- model writing the second would be inventing (section 5, qualified features).

insert into public.feature_catalog (slug, label, category, value_type, value_unit) values
  ('attached_garage', 'Attached garage', 'exterior', 'number', 'car'),
  ('detached_garage', 'Detached garage', 'exterior', 'number', 'car'),
  ('carport', 'Carport', 'exterior', 'number', 'car'),
  ('off_street_parking', 'Off-street parking', 'exterior', 'number', 'space'),
  ('balcony', 'Balcony', 'exterior', 'number', null),
  ('fireplace', 'Fireplace', 'interior', 'number', null),
  ('solar_panels', 'Solar panels', 'systems', 'number', 'kw'),
  ('battery_storage', 'Battery storage', 'systems', 'number', 'kwh'),
  ('ev_charger', 'EV charger', 'systems', 'number', 'charger'),
  -- Year-stamped work. "New roof" is a claim a buyer can check and a seller can
  -- be held to (section 6.2), so it carries the year rather than a bare boolean.
  ('roof_replaced', 'Roof replaced', 'exterior', 'number', 'year'),
  ('boiler_replaced', 'Boiler / furnace replaced', 'systems', 'number', 'year'),
  ('windows_replaced', 'Windows replaced', 'systems', 'number', 'year'),
  ('rewired', 'Rewired', 'systems', 'number', 'year'),
  ('replumbed', 'Replumbed', 'systems', 'number', 'year'),
  ('kitchen_renovated', 'Kitchen renovated', 'interior', 'number', 'year'),
  ('bathroom_renovated', 'Bathroom renovated', 'interior', 'number', 'year')
on conflict (slug) do nothing;

-- One-of features. The option lists are deliberately wide: heating runs on gas
-- in one market, oil in another and district heat in a third, and none of those
-- is the default case.

insert into public.feature_catalog (slug, label, category, value_type, value_options) values
  ('heating_type', 'Heating type', 'systems', 'enum',
   array['gas', 'electric', 'oil', 'heat_pump', 'district', 'wood', 'solar_thermal', 'none']),
  ('cooling_type', 'Cooling type', 'systems', 'enum',
   array['central', 'ducted', 'split_system', 'evaporative', 'none']),
  ('water_supply', 'Water supply', 'systems', 'enum',
   array['mains', 'well', 'tank']),
  ('drainage', 'Drainage', 'systems', 'enum',
   array['mains', 'septic_tank', 'treatment_plant']),
  ('glazing', 'Glazing', 'systems', 'enum',
   array['single', 'double', 'triple']),
  ('aspect', 'Aspect', 'exterior', 'enum',
   array['north', 'north_east', 'east', 'south_east', 'south', 'south_west', 'west', 'north_west'])
on conflict (slug) do nothing;
