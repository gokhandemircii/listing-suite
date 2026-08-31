-- Photos: storage and metadata only.
--
-- K1 governs this table by what it does NOT contain. There is no edited
-- variant, no retouched copy, no generated version — one stored object per
-- photo, produced by a proportional resize and a format conversion and nothing
-- else. Any future column that implies an altered image is a K1 violation.

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,

  -- Object key in the private 'listing-photos' bucket, always
  -- '<agent_id>/<listing_id>/<random>.jpg'. The first segment is what the
  -- storage policies authorise on.
  storage_path text not null check (length(trim(storage_path)) > 0),

  sort_order integer not null check (sort_order >= 0),

  -- K5. The portal set leads with the front of the building, so exactly one
  -- photo per listing may carry this and the unique index below enforces it.
  is_front_exterior boolean not null default false,

  -- K6. No default, deliberately. A default would mean the question can go
  -- unasked and still produce a row, which is the one thing this column exists
  -- to prevent: an insert that stays silent about staging fails.
  third_party_virtually_staged boolean not null,

  room_label text check (room_label is null or length(trim(room_label)) > 0),

  created_at timestamptz not null default now()
);

comment on table public.listing_photos is
  'K1: pixels are never edited. K5: no overlay reaches the portal set. K6: third_party_virtually_staged has no default so the question cannot be skipped.';

-- sort_order is not unique. Reordering swaps values, and a unique constraint
-- would reject the intermediate state of a swap for no benefit; ties fall back
-- to created_at when reading.
create index listing_photos_listing_order_idx
  on public.listing_photos (listing_id, sort_order, created_at);

-- At most one front exterior per listing (K5). Choosing a new one means
-- clearing the old one first, which is the correct order anyway.
create unique index listing_photos_one_front_exterior_idx
  on public.listing_photos (listing_id)
  where is_front_exterior;

alter table public.listing_photos enable row level security;

-- Ownership comes from the parent listing, as with listing_features.
create policy "Agents can read photos of their own listings"
  on public.listing_photos for select to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

create policy "Agents can add photos to their own listings"
  on public.listing_photos for insert to authenticated
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

create policy "Agents can change photos on their own listings"
  on public.listing_photos for update to authenticated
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

create policy "Agents can remove photos from their own listings"
  on public.listing_photos for delete to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id and l.agent_id = (select auth.uid())
    )
  );

revoke all on table public.listing_photos from anon, authenticated;
grant select, insert, update, delete on table public.listing_photos to authenticated;

-- anon reads nothing yet; the public page (phase 3) decides that alongside the
-- other anon policies.

-- Storage ---------------------------------------------------------------------

-- Private. The stored object is always the resized output of
-- /lib/photos/process.ts, so the limit here guards that rather than the
-- original file the agent picked.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-photos',
  'listing-photos',
  false,
  15728640,
  array['image/jpeg']
)
on conflict (id) do nothing;

create policy "Agents can read their own listing photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'listing-photos'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Agents can upload their own listing photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'listing-photos'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

-- Removing a photo removes its object; there is no reason to keep an orphan.
create policy "Agents can remove their own listing photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'listing-photos'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );
