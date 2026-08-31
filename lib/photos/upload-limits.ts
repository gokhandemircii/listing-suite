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

/** JPEG: a photograph has nothing transparent, and every portal takes it. */
export const PHOTO_CONTENT_TYPE = "image/jpeg";
export const PHOTO_EXTENSION = "jpg";

/** Phone photos are large. What gets stored is far smaller than this. */
export const MAX_PHOTO_UPLOAD_BYTES = 12 * 1024 * 1024;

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
