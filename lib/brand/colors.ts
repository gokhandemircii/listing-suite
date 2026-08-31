/**
 * Brand colours and typeface, shared by the settings form, the flyer and the
 * landing page.
 *
 * Pure module — no database, no sharp, no React — so both the client form and
 * the server action can run the same rules and reach the same answer. The
 * check constraints in migration 0003 say the same thing in SQL: a value that
 * passes here is a value Postgres accepts.
 */

export const BRAND_FONTS = ["sans", "serif", "mono"] as const;

export type BrandFont = (typeof BRAND_FONTS)[number];

export const DEFAULT_BRAND_FONT: BrandFont = "sans";

export function isBrandFont(value: unknown): value is BrandFont {
  return (
    typeof value === "string" &&
    (BRAND_FONTS as readonly string[]).includes(value)
  );
}

const HEX_SHORTHAND = /^[0-9a-f]{3}$/;
const HEX_FULL = /^[0-9a-f]{6}$/;

/**
 * Narrows the shapes a colour arrives in down to the one that gets stored:
 * lowercase #rrggbb.
 *
 * A colour picker already produces exactly that, but the same field also takes
 * typed input, where "#FFF", "ffffff" and a trailing space are all things a
 * person reasonably writes. Anything that is not a hex colour returns null
 * instead of a guess — an empty brand colour is recoverable, a silently wrong
 * one gets printed on a flyer.
 */
export function normalizeHexColor(input: string): string | null {
  const value = input.trim().toLowerCase().replace(/^#/, "");

  if (HEX_FULL.test(value)) return `#${value}`;

  if (HEX_SHORTHAND.test(value)) {
    // CSS shorthand: #abc is #aabbcc.
    const [r, g, b] = [value[0], value[1], value[2]];
    return `#${r}${r}${g}${g}${b}${b}`;
  }

  return null;
}
