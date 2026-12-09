/**
 * The "Virtually Staged" label (K6).
 *
 * K6 requires a visible label on any photo a third party virtually staged,
 * wherever it appears in marketing, and says it cannot be removed. K5 permits
 * overlays on the marketing set and forbids them on the portal set, so this is
 * only ever composited onto a marketing copy — never onto the stored original,
 * which stays exactly as it was uploaded (K1).
 *
 * Worth being precise about why this does not conflict with K1. Everything K1
 * bans — inpainting, virtual staging, object removal, sky replacement, blemish
 * removal — makes a photograph misrepresent the property. This does the
 * opposite: it is a disclosure printed over the image. The photograph
 * underneath is unchanged and the file it came from is untouched.
 *
 * Pure module: geometry and markup only, no image library.
 */

import { foldTr } from "@/lib/text/turkish";

export const STAGED_LABEL_TEXT = "SANAL DÖŞEME";

export type LabelGeometry = {
  fontSize: number;
  paddingX: number;
  paddingY: number;
  barHeight: number;
  /** Distance from the left and bottom edges of the photo. */
  margin: number;
  barWidth: number;
};

/**
 * Sized from the photo rather than fixed, so the label reads the same on a
 * 2048px landscape shot and a 900px portrait one. The floor stops it
 * disappearing on a small image; a label too small to read is not a label.
 */
export function labelGeometry(width: number, height: number): LabelGeometry {
  const shortEdge = Math.min(width, height);

  const fontSize = Math.max(14, Math.round(shortEdge * 0.032));
  const paddingX = Math.round(fontSize * 0.85);
  const paddingY = Math.round(fontSize * 0.5);
  const barHeight = fontSize + paddingY * 2;

  // Average glyph width for a bold sans face at this size, close enough for a
  // background bar that only has to be wide enough.
  const textWidth = Math.round(STAGED_LABEL_TEXT.length * fontSize * 0.62);

  return {
    fontSize,
    paddingX,
    paddingY,
    barHeight,
    margin: Math.round(shortEdge * 0.03),
    barWidth: textWidth + paddingX * 2,
  };
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * The label as a standalone SVG, sized to the photo it will sit on.
 *
 * A dark bar behind light text rather than text alone: a photograph can be any
 * colour, and a label that vanishes against a white kitchen wall would satisfy
 * K6 on paper only.
 */
export function stagedLabelSvg(width: number, height: number): string {
  const geometry = labelGeometry(width, height);
  const barY = height - geometry.margin - geometry.barHeight;
  const textY = barY + geometry.paddingY + geometry.fontSize * 0.8;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">`,
    `<rect x="${geometry.margin}" y="${barY}" `,
    `width="${geometry.barWidth}" height="${geometry.barHeight}" `,
    `rx="${Math.round(geometry.fontSize * 0.25)}" fill="rgba(0,0,0,0.72)"/>`,
    `<text x="${geometry.margin + geometry.paddingX}" y="${Math.round(textY)}" `,
    `font-family="Helvetica, Arial, sans-serif" font-size="${geometry.fontSize}" `,
    `font-weight="700" letter-spacing="${(geometry.fontSize * 0.06).toFixed(2)}" `,
    `fill="#ffffff">${escapeXml(STAGED_LABEL_TEXT)}</text>`,
    `</svg>`,
  ].join("");
}

/** Filenames an agent can sort in a folder without opening anything. */
export function photoFileName(
  set: "portal" | "marketing",
  position: number,
  roomLabel: string | null,
): string {
  const index = String(position).padStart(2, "0");
  // foldTr, not NFD: "ı" is its own letter, not an i with something on top,
  // so the decomposition pass left it in place and the next line turned it
  // into a dash. "Oturma Odası" came out "oturma-odas" and "Işıklı Oda"
  // came out "is-kl-oda" — the file names an agent sorts a folder by.
  const room = foldTr(roomLabel ?? "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return room === ""
    ? `${set}-${index}.jpg`
    : `${set}-${index}-${room}.jpg`;
}
