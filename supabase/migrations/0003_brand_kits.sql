-- Brand kit: the agent's logo, headshot, colours and typeface.
--
-- One kit per agent. ListingContext carries a single optional `brand` object
-- (section 7.1) and the flyer renders one set of colours, so a second kit would
-- have no way to be chosen. The unique constraint says that in the schema
-- rather than leaving the app to pick a row and hope.
--
-- Nothing here touches listing photos. Brand assets are the material K5 keeps
-- OUT of the portal photo set and allows only in the marketing set.

create table public.brand_kits (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null unique references public.agents (id) on delete cascade,

  -- Object keys inside the private 'brand-assets' bucket, always
  -- '<agent_id>/logo.png' and '<agent_id>/headshot.jpg'. Stored rather than
  -- derived so a future layout change does not orphan existing files.
  logo_path text,
  headshot_path text,

  -- Lowercase six-digit hex. Constrained so the flyer and the landing page
  -- never receive a colour they cannot parse; '#FFF', 'red' and 'rgb(…)' are
  -- all rejected at the door.
  primary_color text
    check (primary_color is null or primary_color ~ '^#[0-9a-f]{6}$'),
  secondary_color text
    check (secondary_color is null or secondary_color ~ '^#[0-9a-f]{6}$'),

  -- A family, not a font name. The PDF flyer (phase 3) can only embed what it
  -- ships with, so an arbitrary string would either be ignored or break the
  -- render. Three families resolve on both the web page and in the PDF.
  font_choice text not null default 'sans'
    check (font_choice in ('sans', 'serif', 'mono')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.brand_kits is
  'Marketing-set branding only. K5 forbids every one of these assets on the portal photo set.';

alter table public.brand_kits enable row level security;

create policy "Agents can read their own brand kit"
  on public.brand_kits for select to authenticated
  using ((select auth.uid()) = agent_id);

create policy "Agents can create their own brand kit"
  on public.brand_kits for insert to authenticated
  with check ((select auth.uid()) = agent_id);

create policy "Agents can update their own brand kit"
  on public.brand_kits for update to authenticated
  using ((select auth.uid()) = agent_id)
  with check ((select auth.uid()) = agent_id);

revoke all on table public.brand_kits from anon, authenticated;
grant select, insert, update on table public.brand_kits to authenticated;

-- No delete. Clearing a logo is an update that nulls the path; there is no
-- state where an agent needs the row itself to disappear.

create trigger brand_kits_set_updated_at
  before update on public.brand_kits
  for each row execute function public.set_updated_at();

-- Storage ---------------------------------------------------------------------

-- Private, like every bucket in this project. The size limit guards the stored
-- object, which is always the resized output of /lib/brand/process.ts — the
-- raw file the agent picked never reaches storage.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'brand-assets',
  'brand-assets',
  false,
  8388608,
  array['image/png', 'image/jpeg']
)
on conflict (id) do nothing;

-- Every object lives under '<agent_id>/', so the first path segment is the
-- whole authorisation rule.
create policy "Agents can read their own brand assets"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'brand-assets'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Agents can upload their own brand assets"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'brand-assets'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

-- Replacing a logo is an upsert, which storage performs as an update.
create policy "Agents can replace their own brand assets"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'brand-assets'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'brand-assets'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

-- anon gets nothing here. The public property page (phase 3) needs a way to
-- show the logo; that decision belongs with the rest of the anon read policies
-- and is not pre-empted by guessing at it now.
