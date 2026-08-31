/**
 * Public page addresses (/p/[slug]).
 *
 * A slug is generated once, when the listing is created, and never rewritten:
 * a sold listing keeps its page and whatever links point at it (A16.4).
 *
 * The product is global, so the input is not reliably Latin. An address in
 * Japanese, Greek or Arabic reduces to nothing here, and that is fine —
 * `buildListingSlug` falls back rather than producing an empty slug. What it
 * must never do is emit a character that changes meaning in a URL.
 */

/**
 * Letters that carry no combining mark, so NFD leaves them alone. Everything
 * accented — é, ü, ş, ğ, å, ō — is handled by the decomposition below and does
 * not need an entry here.
 */
const TRANSLITERATIONS: Readonly<Record<string, string>> = {
  ø: "o",
  æ: "ae",
  œ: "oe",
  ß: "ss",
  ł: "l",
  đ: "d",
  ð: "d",
  þ: "th",
  ı: "i",
  ħ: "h",
  ŋ: "n",
};

export function slugify(input: string): string {
  const lowered = input.toLowerCase();

  let mapped = "";
  for (const character of lowered) {
    mapped += TRANSLITERATIONS[character] ?? character;
  }

  return mapped
    // Split accented letters into base + mark, then drop the marks.
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    // Anything that is not a-z or 0-9 becomes a separator. This is a
    // whitelist rather than a blacklist on purpose: a slug reaches a URL, and
    // guessing which punctuation is safe is how a wrong guess gets shipped.
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Keeps a slug readable and well under the length any URL cares about. */
const MAX_SLUG_WORDS_LENGTH = 60;

function trimToWordBoundary(value: string, max: number): string {
  if (value.length <= max) return value;
  const cut = value.slice(0, max);
  const lastSeparator = cut.lastIndexOf("-");
  return lastSeparator > 0 ? cut.slice(0, lastSeparator) : cut;
}

/**
 * Address words plus a short random suffix.
 *
 * The suffix is what makes the slug unique; two flats at the same address are
 * an ordinary case, not an error. It is passed in rather than generated here
 * so the function stays pure and the tests are not guessing at randomness.
 */
export function buildListingSlug(
  parts: { addressLine: string; locality: string; propertyType: string },
  suffix: string,
): string {
  const words = trimToWordBoundary(
    slugify(`${parts.addressLine} ${parts.locality}`),
    MAX_SLUG_WORDS_LENGTH,
  );

  // A script with no Latin letters leaves nothing behind. The property type is
  // ASCII by construction, so it always gives the slug something to say.
  const stem = words.length > 0 ? words : slugify(parts.propertyType) || "listing";

  return `${stem}-${suffix}`;
}

const SUFFIX_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const SUFFIX_LENGTH = 7;

/** Random enough that a collision is a retry, not a design problem. */
export function randomSlugSuffix(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SUFFIX_LENGTH));
  let suffix = "";
  for (const byte of bytes) {
    suffix += SUFFIX_ALPHABET[byte % SUFFIX_ALPHABET.length];
  }
  return suffix;
}
