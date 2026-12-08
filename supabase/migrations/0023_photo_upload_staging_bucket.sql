-- A private bucket for the file the agent picked, before we have resized it.
--
-- Why a second bucket exists at all: a photo used to travel to the server
-- inside a server action, and the hosting platform refuses a function request
-- body over 4.5 MB. That cap is not ours to raise, so a camera photograph
-- could not reach us at all, and the cap we advertised (12 MB) was a number
-- production never honoured. The browser now uploads the original straight to
-- storage with a signed upload URL, and the server reads it from there — the
-- bytes never pass through a function, so the only limits left are this
-- bucket's and what sharp can hold in memory.
--
-- Why not reuse 'listing-photos': that bucket accepts image/jpeg and nothing
-- else, and every object in it is the output of /lib/photos/process.ts. That
-- is a guarantee worth keeping exactly as narrow as it is. Originals are a
-- different thing with different rules — PNG, WebP, whatever the camera
-- produced — and they are temporary. Mixing them in would mean the stored set
-- no longer describes itself.
--
-- K1 is untouched. Nothing resizes, re-encodes or edits anything here; this is
-- a holding place. The pixels are still only ever touched by the two server
-- modules that K1 names.
--
-- K6 is untouched too. An object here has no row in listing_photos and is not
-- a photo of anything yet. The staging question is answered before the row is
-- written, and the row is the only thing that makes a photo part of a listing.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-photo-uploads',
  'listing-photo-uploads',
  false,
  -- 30 MB. A 24-megapixel JPEG is 6-12 MB; this leaves room for a raw-ish
  -- export without inviting someone to upload a video.
  31457280,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Same shape as the policies on 'listing-photos' in migration 0006: the first
-- path segment is the agent's own id, and that is what authorises the object.
-- The signed upload URL is created server-side by the agent's own client, so
-- it can only ever be issued for a path this policy already allows.

create policy "Agents can read their own photo uploads"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'listing-photo-uploads'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Agents can stage their own photo uploads"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'listing-photo-uploads'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

-- The original is deleted as soon as the resized object is stored. An upload
-- the agent abandoned — tab closed between the upload and the save — is the
-- one case that leaves an object behind, and deleting it is their own right
-- rather than a job that needs a service role.
create policy "Agents can remove their own photo uploads"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'listing-photo-uploads'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );
