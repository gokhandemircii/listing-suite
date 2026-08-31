import "server-only";

import sharp from "sharp";

import { PHOTO_MAX_EDGE } from "./upload-limits";

/**
 * Resize and re-encode a listing photo before it reaches storage.
 *
 * K1 boundary, same as /lib/brand/process.ts and for the same reason: these
 * are the only two files in the project that touch image bytes, and both do
 * exactly two things — a proportional resize and a format conversion. No blur,
 * no sharpen, no colour correction, no sky replacement, no object removal, no
 * generative step. None of those may be added here under any framing.
 *
 * rotate() applies the orientation the camera recorded. Resizing drops that
 * metadata, so without this call a photo taken in portrait would be stored on
 * its side — the call preserves the photograph rather than editing it.
 */
export async function processListingPhoto(
  input: ArrayBuffer,
): Promise<Uint8Array> {
  const encoded = sharp(Buffer.from(input))
    .rotate()
    .resize({
      width: PHOTO_MAX_EDGE,
      height: PHOTO_MAX_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85 });

  return new Uint8Array(await encoded.toBuffer());
}
