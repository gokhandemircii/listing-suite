/**
 * How long a listing description may be, per portal.
 *
 * This is not an integration. No portal is called, no page is read, nothing
 * is scraped (K8) — it is a table of numbers an agent would otherwise have to
 * remember, so that "write for sahibinden" is a choice rather than a figure
 * typed into a box labelled "karakter".
 *
 * The limit is the only portal difference the product can honestly act on.
 * Field shapes, category trees and required attributes differ too, but we
 * cannot verify them without reading the portals, and guessing at them would
 * put wrong rules in front of the one person who actually knows.
 *
 * Pure module.
 */

export type PortalProfile = {
  slug: string;
  label: string;
  /**
   * The cap on the published description field, in characters.
   *
   * These are the figures agents work to, not values read from an API. They
   * move; when one does, the fix is this table and nothing else, which is the
   * reason the table exists. Where a portal is generous, the number here is
   * deliberately the conservative one: a text that fits a smaller box fits a
   * larger one, and the reverse is a truncated listing.
   */
  descriptionLimit: number;
  /** Why an agent would pick it. One line, shown under the name. */
  hint: string;
};

export const PORTAL_PROFILES: readonly PortalProfile[] = [
  {
    slug: "sahibinden",
    label: "sahibinden.com",
    descriptionLimit: 1000,
    hint: "Türkiye'nin en büyük ilan sitesi.",
  },
  {
    slug: "hepsiemlak",
    label: "Hepsiemlak",
    descriptionLimit: 2000,
    hint: "Daha uzun metne yer var.",
  },
  {
    slug: "emlakjet",
    label: "Emlakjet",
    descriptionLimit: 1500,
    hint: "Orta uzunluk.",
  },
  {
    slug: "short",
    label: "Kısa ve her yere uyan",
    descriptionLimit: 750,
    hint: "Hangi portala koyacağınızı bilmiyorsanız bu metin her yere sığar.",
  },
];

/** The floor and ceiling a hand-typed limit may take. */
export const MIN_DESCRIPTION_LIMIT = 300;
export const MAX_DESCRIPTION_LIMIT = 4000;

/** What the product uses when an agent has never chosen (section 7.2). */
export const DEFAULT_DESCRIPTION_LIMIT = 1000;

/**
 * The profile a stored limit corresponds to, or null for a number the agent
 * typed themselves.
 *
 * Only the number is stored. Storing the portal's name instead would mean a
 * listing written last month silently changes length the day a portal moves
 * its cap, and the agent would have no way to tell why.
 */
export function profileForLimit(limit: number): PortalProfile | null {
  return (
    PORTAL_PROFILES.find((profile) => profile.descriptionLimit === limit) ??
    null
  );
}

export type LimitParseResult =
  | { ok: true; limit: number }
  | { ok: false; message: string };

/** Validates a hand-typed limit. Shared by the form and the server action. */
export function parseDescriptionLimit(input: string): LimitParseResult {
  const cleaned = input.trim();
  if (cleaned === "") {
    return { ok: false, message: "Bir sayı girin." };
  }
  if (!/^\d{1,5}$/.test(cleaned)) {
    return { ok: false, message: "Yalnızca rakam girin, örneğin 1000." };
  }

  const limit = Number(cleaned);
  if (limit < MIN_DESCRIPTION_LIMIT || limit > MAX_DESCRIPTION_LIMIT) {
    return {
      ok: false,
      message: `${MIN_DESCRIPTION_LIMIT} ile ${MAX_DESCRIPTION_LIMIT} arasında bir sayı girin.`,
    };
  }

  return { ok: true, limit };
}
