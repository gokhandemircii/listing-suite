/**
 * What the photo picker accepts, shared by the browser and the server action.
 *
 * Separate from ./process.ts because that module is server-only: it loads
 * sharp, and a client component importing it would fail the build by design
 * (K9). These are plain numbers and strings, so both sides can read them and
 * neither has to restate them.
 */

/** Private bucket created in migration 0006. */
export const PHOTO_BUCKET = "listing-photos";

/**
 * Section 7.4: one long edge for every portal.
 *
 * 2048 while a photograph could not reach the server at all — the stored file
 * was usually smaller than this anyway. 2560 now, because the same object is
 * the portal set AND the flyer's hero, and the flyer is printed: 2560 across
 * a 523pt hero is about 350 dpi, which survives a crop. Portals downscale
 * what they are given, so the larger file costs them nothing.
 *
 * It costs US storage, and that is the honest trade: roughly 1.6x the bytes
 * per photo, against a free tier of 1 GB (section 12 already calls for Pro
 * before real user data).
 */
export const PHOTO_MAX_EDGE = 2560;

/**
 * JPEG quality for the stored object.
 *
 * 85 is the usual default and the usual default is tuned for web pages. This
 * file gets printed. 90 with mozjpeg lands near the same file size as a plain
 * 85 encode, and 4:4:4 chroma keeps window frames, railings and brickwork
 * from smearing — the edges a property photograph is made of.
 */
export const PHOTO_JPEG_QUALITY = 90;

/**
 * Below this long edge a photo is too small to print, and we say so.
 *
 * The resize never enlarges (K1 and /lib/photos/process.ts): a small file is
 * stored at the size it arrived. That is the correct behaviour — inventing
 * pixels is exactly what this product does not do — but it means a thumbnail
 * saved off a portal goes through the whole pipeline without complaint and
 * then fills the flyer's hero at about fifty times its own width. Three such
 * photos reached production, at 100x75 and 259x194, and nothing anywhere told
 * the agent why their brochure looked soft.
 *
 * 1000 because the flyer draws the hero about 523pt wide, which needs roughly
 * 1090px to print at 150 dpi, and most portals ask for a 1024px long edge.
 * It is a warning and not a rule: the agent may have only this photograph,
 * and refusing it would be the product deciding what they may publish.
 */
export const PHOTO_MIN_EDGE = 1000;

export function isPrintTooSmall(width: number, height: number): boolean {
  return Math.max(width, height) < PHOTO_MIN_EDGE;
}

/** JPEG: a photograph has nothing transparent, and every portal takes it. */
export const PHOTO_CONTENT_TYPE = "image/jpeg";
export const PHOTO_EXTENSION = "jpg";

/** Where the browser puts the original, before the server resizes it. */
export const PHOTO_UPLOAD_BUCKET = "listing-photo-uploads";

/**
 * How large a photograph may be, now that the hosting platform no longer
 * decides it.
 *
 * This was 12 MB, then 4. Neither was a judgement about photographs: a file
 * used to travel inside a server action, and the platform refuses a function
 * request body over 4.5 MB before any of our code runs — so 12 was a promise
 * production broke, and 4 was the truth but rejected ordinary camera files.
 *
 * The browser now uploads the original straight to storage with a signed
 * upload URL (migration 0023) and the server reads it from there, so no
 * request body carries a photograph any more. What is left is a real
 * judgement: 25 MB is past any 24-megapixel JPEG, and stays under the
 * bucket's own 30 MB so the message the agent reads is ours.
 */
export const MAX_PHOTO_UPLOAD_MB = 25;
export const MAX_PHOTO_UPLOAD_BYTES = MAX_PHOTO_UPLOAD_MB * 1024 * 1024;

/**
 * HEIC is here because that is what an iPhone produces by default, and an
 * agent should not have to convert their own photos before uploading them.
 */
export const ACCEPTED_PHOTO_UPLOAD_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export function isAcceptedPhotoType(type: string): boolean {
  return (ACCEPTED_PHOTO_UPLOAD_TYPES as readonly string[]).includes(type);
}
