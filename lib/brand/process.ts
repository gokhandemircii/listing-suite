import "server-only";

import sharp from "sharp";

import { BRAND_ASSET_SPECS, type BrandAssetKind } from "./assets";

/**
 * Resize and re-encode a brand image before it reaches storage.
 *
 * K1 boundary. Everything this function does is on the permitted list: a
 * proportional resize and a format conversion. There is no blur, no sharpen,
 * no colour correction, no background removal, no generative step of any kind,
 * and none may be added here — K1 is not negotiable and this is the only file
 * in the project that touches image bytes.
 *
 * rotate() with no argument deserves its own line of explanation, because at a
 * glance it looks like it changes the picture. It applies the orientation the
 * camera already recorded in EXIF. Resizing drops that metadata, so skipping
 * this call is what would alter the image: a headshot taken in portrait would
 * come out of the pipeline lying on its side. The call keeps the photo as it
 * was shot rather than editing it.
 */
export async function processBrandAsset(
  kind: BrandAssetKind,
  input: ArrayBuffer,
): Promise<Uint8Array> {
  const spec = BRAND_ASSET_SPECS[kind];

  const resized = sharp(Buffer.from(input))
    .rotate()
    .resize({
      width: spec.maxEdge,
      height: spec.maxEdge,
      // "inside" keeps the aspect ratio and fits the image within the box;
      // withoutEnlargement leaves a small logo at its own size rather than
      // upscaling it into a blurry one.
      fit: "inside",
      withoutEnlargement: true,
    });

  const encoded =
    spec.format === "png"
      ? resized.png({ compressionLevel: 9 })
      : resized.jpeg({ quality: 82 });

  return new Uint8Array(await encoded.toBuffer());
}
