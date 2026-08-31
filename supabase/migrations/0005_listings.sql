-- Listings and the features attached to them.
--
-- Two rules from section 5 shape every column here. Area is stored in square
-- metres and nothing else, so no row ever holds two units side by side. Price
-- is integer minor units plus its currency code, so no row holds a float and
-- no code has to assume "cents" — JPY has none, KWD has three.
--
-- country_code is the PROPERTY's country, not the agent's. An agent in one
-- market listing a place in another is an ordinary case, and the writing
-- standard runs against the property (section 6.2).

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents (id) on delete cascade,

  -- Public page address (/p/[slug]). Generated once, at creation, and never
  -- rewritten: a sold listing keeps its page and its inbound links (A16.4).
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),

  country_code text not null check (country_code ~ '^[A-Z]{2}$'),

  -- State, province, region, county — the level above the town. Optional
  -- because plenty of countries have nothing that fits.
  admin_area text,
  locality text not null check (length(trim(locality)) > 0),
  -- Optional: some countries have no postal codes at all.
  postal_code text,
  address_line text not null check (length(trim(address_line)) > 0),

  property_type text not null check (
    property_type in ('house', 'apartment', 'condo', 'townhouse', 'land', 'commercial')
  ),

  -- Numeric rather than integer: half-baths are counted in some markets.
  -- rooms sits beside beds because much of Europe quotes rooms instead.
  beds numeric check (beds is null or (beds >= 0 and beds <= 100)),
  baths numeric check (baths is null or (baths >= 0 and baths <= 100)),
  rooms numeric check (rooms is null or (rooms >= 0 and rooms <= 100)),

  -- CANONICAL. An imperial agent types square feet, /lib/units/convert.ts
  -- converts, this column holds metres. The bound matches MAX_SQM there and
  -- exists to catch an extra digit, not to judge a real property.
  area_sqm numeric check (area_sqm is null or (area_sqm > 0 and area_sqm <= 100000000)),
  lot_sqm numeric check (lot_sqm is null or (lot_sqm > 0 and lot_sqm <= 100000000)),

  year_built integer check (year_built is null or year_built between 1000 and 2100),

  -- Minor units, never a float. Nullable because price is not always set while
  -- a listing is still a draft.
  price_minor_units bigint check (price_minor_units is null or price_minor_units >= 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),

  -- MLS number, portal reference, whatever the agent's market uses. Free text
  -- on purpose: this is an identifier the agent copies, not something we parse.
  portal_reference text,

  status text not null default 'draft'
    check (status in ('draft', 'active', 'pending', 'sold')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.listings is
  'Area is square metres and price is minor units, always. Conversion happens in /lib/units and /lib/money, never here.';

-- The listing index reads newest first for one agent.
create index listings_agent_updated_idx
  on public.listings (agent_id, updated_at desc);

alter table public.listings enable row level security;

create policy "Agents can read their own listings"
  on public.listings for select to authenticated
  using ((select auth.uid()) = agent_id);

create policy "Agents can create their own listings"
  on public.listings for insert to authenticated
  with check ((select auth.uid()) = agent_id);

create policy "Agents can update their own listings"
  on public.listings for update to authenticated
  using ((select auth.uid()) = agent_id)
  with check ((select auth.uid()) = agent_id);

create policy "Agents can delete their own listings"
  on public.listings for delete to authenticated
  using ((select auth.uid()) = agent_id);

revoke all on table public.listings from anon, authenticated;
grant select, insert, update, delete on table public.listings to authenticated;

-- anon reads nothing yet. The public page (phase 3) needs a narrow policy for
-- status = 'active' only, and that belongs with the anon policies for assets
-- and listing_photos rather than half-built here.

create trigger listings_set_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

-- Listing features ------------------------------------------------------------

-- No free text column, by design. Everything a listing claims to have comes
-- from feature_catalog, which is what lets /lib/ai/verify.ts check a generated
-- sentence against something concrete (K2).

create table public.listing_features (
  listing_id uuid not null references public.listings (id) on delete cascade,
  -- restrict, not cascade: a catalog entry that listings point at must not be
  -- removable. Nobody holds delete on feature_catalog anyway; this is the
  -- second lock on the same door.
  feature_id uuid not null references public.feature_catalog (id) on delete restrict,

  value_numeric numeric,
  value_option text,

  primary key (listing_id, feature_id)
);

comment on table public.listing_features is
  'The whole vocabulary a listing may claim. Values are validated against feature_catalog by trigger, not by the application.';

-- A check constraint cannot read another table, so the rule that a value must
-- match its catalog entry needs a trigger. It is worth the trigger: this is the
-- join where "two-car garage" either is or is not backed by a real number, and
-- K2 says that is decided in code rather than in a prompt.
create or replace function public.validate_listing_feature()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  entry record;
begin
  select value_type, value_options, active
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

  return new;
end;
$$;

create trigger listing_features_validate_value
  before insert or update on public.listing_features
  for each row execute function public.validate_listing_feature();

alter table public.listing_features enable row level security;

-- Ownership lives on the parent listing; there is no agent_id here to compare.
create policy "Agents can read features of their own listings"
  on public.listing_features for select to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

create policy "Agents can add features to their own listings"
  on public.listing_features for insert to authenticated
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

create policy "Agents can change features on their own listings"
  on public.listing_features for update to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

create policy "Agents can remove features from their own listings"
  on public.listing_features for delete to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

revoke all on table public.listing_features from anon, authenticated;
grant select, insert, update, delete on table public.listing_features to authenticated;
