-- The feature catalogue in Turkish (A16.11, phase 6).
--
-- These labels are read twice, and both readers matter. The agent ticks them
-- in the listing form, and the model is handed them as the only facts it may
-- write from (K2) — so English labels would have produced Turkish copy with
-- English feature names embedded in it.
--
-- Only `label` changes. `slug` is an identifier and stays English, like every
-- other identifier in the project (section 8); `value_options` stay English
-- too and are turned into Turkish for display in lib/listings/features.ts.
-- No column is added or dropped, so this is a data migration, not a schema
-- change.
--
-- Where the markets differ, the Turkish name is the one a Turkish listing
-- actually uses rather than a literal translation: "Lift / elevator" is
-- "Asansör", "Communal garden / yard" is "Ortak bahçe", and "Off-street
-- parking" becomes "Otopark" because the Anglo distinction between on- and
-- off-street parking is not one Turkish listings draw.
--
-- What this migration does NOT do is add the features a Turkish listing leads
-- with — aidat, doğalgaz/kombi, site içi, eşyalı — because those are new rows
-- and new shapes, and phase 6 leaves the catalogue's contents to the schema
-- phase that follows. Translating what exists does not pretend to fix that.

-- A temporary table rather than an inline VALUES list, so the UPDATE and the
-- guard below read from exactly the same 112 rows and cannot drift apart.
create temporary table turkish_feature_labels (
  slug  text primary key,
  label text not null
);

insert into turkish_feature_labels (slug, label) values
    -- Interior ---------------------------------------------------------------
    ('attic_storage',            'Çatı arası depolama'),
    ('basement',                 'Bodrum'),
    ('bathroom_renovated',       'Banyo yenilendi'),
    ('bathtub',                  'Küvet'),
    ('bay_window',               'Cumba'),
    ('breakfast_bar',            'Kahvaltı barı'),
    ('built_in_wardrobes',       'Ankastre gardırop'),
    ('carpeted_floors',          'Halı zemin'),
    ('cellar',                   'Kiler'),
    ('en_suite_bathroom',        'Ebeveyn banyosu'),
    ('exposed_beams',            'Açık ahşap kirişler'),
    ('fireplace',                'Şömine'),
    ('guest_cloakroom',          'Misafir tuvaleti'),
    ('hardwood_floors',          'Masif ahşap zemin'),
    ('high_ceilings',            'Yüksek tavan'),
    ('home_gym',                 'Ev spor salonu'),
    ('home_office',              'Çalışma odası'),
    ('integrated_appliances',    'Ankastre beyaz eşya'),
    ('kitchen_island',           'Mutfak adası'),
    ('kitchen_renovated',        'Mutfak yenilendi'),
    ('laminate_floors',          'Laminat zemin'),
    ('laundry_room',             'Çamaşır odası'),
    ('loft_conversion',          'Çatı katı dönüşümü'),
    ('media_room',               'Sinema odası'),
    ('open_plan_living',         'Açık plan yaşam alanı'),
    ('pantry',                   'Kiler dolabı'),
    ('polished_concrete_floors', 'Parlatılmış beton zemin'),
    ('separate_dining_room',     'Ayrı yemek odası'),
    ('skylight',                 'Çatı penceresi'),
    ('stone_worktops',           'Doğal taş tezgâh'),
    ('tiled_floors',             'Seramik zemin'),
    ('underfloor_heating',       'Yerden ısıtma'),
    ('utility_room',             'Hizmet odası'),
    ('walk_in_shower',           'Duşakabin'),
    ('walk_in_wardrobe',         'Giyinme odası'),
    ('wine_cellar',              'Şarap mahzeni'),
    ('wood_burning_stove',       'Odun sobası'),

    -- Exterior ---------------------------------------------------------------
    ('aspect',                   'Cephe yönü'),
    ('attached_garage',          'Bitişik garaj'),
    ('balcony',                  'Balkon'),
    ('carport',                  'Üstü kapalı otopark'),
    ('city_view',                'Şehir manzarası'),
    ('corner_plot',              'Köşe parsel'),
    ('courtyard',                'Avlu'),
    ('cul_de_sac_position',      'Çıkmaz sokak konumu'),
    ('decking',                  'Ahşap teras'),
    ('detached_garage',          'Müstakil garaj'),
    ('driveway',                 'Araç yolu'),
    ('garden_shed',              'Bahçe kulübesi'),
    ('gated_entrance',           'Kapalı giriş'),
    ('greenhouse',               'Sera'),
    ('hot_tub',                  'Jakuzi'),
    ('irrigation_system',        'Sulama sistemi'),
    ('lawn',                     'Çim alan'),
    ('mature_trees',             'Yetişkin ağaçlar'),
    ('mountain_view',            'Dağ manzarası'),
    ('off_street_parking',       'Otopark'),
    ('outbuilding_workshop',     'Müştemilat veya atölye'),
    ('outdoor_kitchen',          'Dış mekân mutfağı'),
    ('park_view',                'Park manzarası'),
    ('patio',                    'Veranda'),
    ('private_garden',           'Özel bahçe'),
    ('river_view',               'Nehir manzarası'),
    ('roof_replaced',            'Çatı yenilendi'),
    ('roof_terrace',             'Çatı terası'),
    ('sea_view',                 'Deniz manzarası'),
    ('shared_garden',            'Ortak bahçe'),
    ('swimming_pool',            'Yüzme havuzu'),
    ('terrace',                  'Teras'),

    -- Systems ----------------------------------------------------------------
    ('backup_generator',         'Jeneratör'),
    ('battery_storage',          'Batarya depolama'),
    ('boiler_replaced',          'Kombi/kazan yenilendi'),
    ('cctv',                     'Güvenlik kamerası'),
    ('cooling_type',             'Soğutma tipi'),
    ('drainage',                 'Atık su bağlantısı'),
    ('ev_charger',               'Elektrikli araç şarjı'),
    ('fibre_broadband',          'Fiber internet'),
    ('fire_sprinklers',          'Yangın söndürme sistemi'),
    ('glazing',                  'Cam tipi'),
    ('heat_recovery_ventilation','Isı geri kazanımlı havalandırma'),
    ('heating_type',             'Isıtma tipi'),
    ('insulation_upgraded',      'Yalıtım yenilendi'),
    ('rainwater_harvesting',     'Yağmur suyu toplama'),
    ('replumbed',                'Tesisat yenilendi'),
    ('rewired',                  'Elektrik tesisatı yenilendi'),
    ('security_alarm',           'Alarm sistemi'),
    ('smart_lighting',           'Akıllı aydınlatma'),
    ('smart_thermostat',         'Akıllı termostat'),
    ('solar_hot_water',          'Güneş enerjili su ısıtma'),
    ('solar_panels',             'Güneş paneli'),
    ('three_phase_power',        'Trifaze elektrik'),
    ('video_doorbell',           'Görüntülü diafon'),
    ('water_softener',           'Su yumuşatma'),
    ('water_supply',             'Su kaynağı'),
    ('windows_replaced',         'Pencereler yenilendi'),

    -- Community --------------------------------------------------------------
    ('childrens_play_area',      'Çocuk oyun alanı'),
    ('clubhouse',                'Sosyal tesis'),
    ('communal_garden',          'Ortak bahçe alanı'),
    ('communal_gym',             'Ortak spor salonu'),
    ('communal_laundry',         'Ortak çamaşırhane'),
    ('communal_pool',            'Ortak havuz'),
    ('communal_roof_terrace',    'Ortak çatı terası'),
    ('concierge',                'Resepsiyon görevlisi'),
    ('gated_community',          'Kapalı site'),
    ('lift',                     'Asansör'),
    ('on_site_management',       'Site yönetimi'),
    ('pet_friendly_building',    'Evcil hayvana izin veren bina'),
    ('residents_parking',        'Sakinlere otopark'),
    ('secure_bike_storage',      'Güvenli bisiklet deposu'),
    ('step_free_access',         'Basamaksız giriş'),
    ('tennis_court',             'Tenis kortu'),
    ('visitor_parking',          'Misafir otoparkı')
  ;

update public.feature_catalog as c
   set label = t.label
  from turkish_feature_labels t
 where c.slug = t.slug;

-- Every catalogue row must have been matched, in both directions.
--
-- Checking for "looks English" was the first attempt and it was wrong: plenty
-- of correct Turkish labels carry no Turkish-specific letter at all — Balkon,
-- Teras, Avlu, Sera, Jakuzi — so that guard would have failed on good data.
-- Matching on slug is the thing that actually matters anyway: an untranslated
-- row would leave an English label in the form AND in the prompts (K2), with
-- nothing failing to say so.
do $$
declare
  v_missed  text;
  v_unknown text;
begin
  select string_agg(c.slug, ', ' order by c.slug)
    into v_missed
    from public.feature_catalog c
    left join turkish_feature_labels t on t.slug = c.slug
   where t.slug is null;

  if v_missed is not null then
    raise exception 'Feature rows with no Turkish label: %', v_missed;
  end if;

  -- The other direction: a translation for a slug that no longer exists is a
  -- silent typo, and it would sit here unnoticed.
  select string_agg(t.slug, ', ' order by t.slug)
    into v_unknown
    from turkish_feature_labels t
    left join public.feature_catalog c on c.slug = t.slug
   where c.slug is null;

  if v_unknown is not null then
    raise exception 'Turkish labels for slugs not in the catalogue: %', v_unknown;
  end if;
end $$;

drop table turkish_feature_labels;
