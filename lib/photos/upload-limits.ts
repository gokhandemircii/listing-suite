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

/** Section 7.4: one conservative long edge for every portal. */
export const PHOTO_MAX_EDGE = 2048;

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

/**
 * What one request may carry, and it is the hosting platform that decides.
 *
 * This said 12 MB, and next.config.ts raised the server action body limit to
 * 15 MB to match. Neither number was ever reachable in production: Vercel caps
 * a function's request body at 4.5 MB and answers 413 above it, before any of
 * our code runs. So a large photo did not get our "too big" message — the
 * request died at the edge, the action threw, and the upload screen froze on
 * the photo that failed. Promising 12 MB was worse than promising 4.
 *
 * 4 MB rather than 4.5: the multipart envelope, the listing id and the two
 * small fields ride in the same body, and the cap is on all of it.
 */
export const MAX_PHOTO_UPLOAD_MB = 4;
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
