import "server-only";

import sharp from "sharp";

import { stagedLabelSvg } from "./label";

/**
 * The two photo sets (section 7.4), produced from one stored file.
 *
 * The stored object is never modified. Both sets are derived at download time,
 * so an agent can take the portal set today and the marketing set tomorrow
 * from the same upload, and neither one has changed the other.
 */

/**
 * Portal set (K5): the stored bytes, unchanged.
 *
 * Not "resized again" or "re-encoded to be safe" — returned exactly as stored.
 * K5 forbids every overlay on this set: no watermark, no logo, no contact
 * details, no text, and no staging label either, since that belongs in the
 * listing copy where a portal reads it. Doing nothing at all is the only
 * implementation that cannot drift into doing something.
 *
 * The size and format were settled at upload (2048px long edge, JPEG, section
 * 7.4), so there is nothing left to do here.
 */
export function renderPortalPhoto(stored: Uint8Array): Uint8Array {
  return stored;
}

/**
 * Marketing set: the same photo, with the staging label when K6 requires one.
 *
 * K5 allows overlays here. K6 requires this particular one on any photo a
 * third party virtually staged, and gives no way to switch it off — which is
 * why `staged` comes from the database column rather than from an option the
 * caller chose.
 *
 * The photograph itself is untouched. A label composited over an image is a
 * disclosure printed on top of it, not an edit of what it shows; everything K1
 * bans makes a photo misrepresent the property, and this does the opposite.
 */
export async function renderMarketingPhoto(
  stored: Uint8Array,
  staged: boolean,
): Promise<Uint8Array> {
  if (!staged) return stored;

  const image = sharp(Buffer.from(stored));
  const { width, height } = await image.metadata();

  if (!width || !height) {
    // Without dimensions the label cannot be placed, and an unlabelled staged
    // photo is the one thing K6 does not allow. Refuse rather than ship it.
    throw new Error("Could not read the photo's dimensions to place the label");
  }

  const label = Buffer.from(stagedLabelSvg(width, height));

  return new Uint8Array(
    await image
      .composite([{ input: label, top: 0, left: 0 }])
      .jpeg({ quality: 88 })
      .toBuffer(),
  );
}
