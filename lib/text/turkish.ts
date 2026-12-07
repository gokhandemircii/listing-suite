/**
 * Reading Turkish text in code.
 *
 * Three things about Turkish break the string handling the rest of this
 * codebase was written with, and all three sit in the verifier's path (K2):
 *
 *  1. `toLowerCase()` maps I to "i" where Turkish needs "ı", and leaves "İ"
 *     as "i̇" (an i with a combining dot). Half of a word list silently stops
 *     matching. Every fold here goes through `toLocaleLowerCase("tr")`.
 *
 *  2. `\b` in a JavaScript regex is an ASCII word boundary, and ç, ğ, ı, ö, ş,
 *     ü are not ASCII word characters. `/\bgüney\b/` therefore finds a
 *     boundary *inside* "güney", between the g and the ü, and matches things
 *     it should not. Turkish word edges are expressed here as explicit
 *     lookarounds over a Turkish letter class instead.
 *
 *  3. Turkish is agglutinative. "Bahçe", "bahçede", "bahçesi" and "bahçeye"
 *     are one word to a reader and four to `includes()`. Matching is therefore
 *     stem-plus-suffix, not equality — and the suffix set is closed, so "ön"
 *     matches "önde" and "önü" but not "önemli".
 *
 * Pure module. No model, no database, no locale data beyond `Intl`.
 */

/** The Turkish alphabet, lowercase, as a regex character class body. */
export const TR_LETTERS = "a-zçğıöşü";

const LETTER = new RegExp(`[${TR_LETTERS}]`);

/**
 * The inflections a listing's words actually take: case, plural, possessive,
 * and the handful of derivational endings that turn a noun into a modifier
 * ("bahçeli", "güneyli" — and "cepheli", which arrives attached to a
 * direction). Closed on purpose: an open suffix rule would let "ön" match
 * "önemli" and quietly accept a claim about something else.
 */
const SUFFIX = [
  "", // the bare stem
  "[dt]e", "[dt]a", "[dt]en", "[dt]an", "[dt]eki", "[dt]akı", "[dt]aki",
  "ye", "ya", "e", "a",
  "yi", "yı", "yu", "yü", "i", "ı", "u", "ü",
  "nin", "nın", "nun", "nün", "in", "ın", "un", "ün",
  "ler", "lar", "leri", "ları", "lerin", "ların", "lere", "lara",
  "li", "lı", "lu", "lü",
  "siz", "sız", "suz", "süz",
  "si", "sı", "su", "sü",
  "yle", "yla", "le", "la",
  "n[dt]e", "n[dt]a", "n[dt]en", "n[dt]an", "ne", "na", "nı", "ni",
  "ki",
].join("|");

/**
 * Suffixes stack: "arka" + "sı" + "nda" is "arkasında", and a listing writes
 * it that way far more often than the bare stem. Two is as deep as a listing
 * goes; allowing more would start matching unrelated words.
 */
const SUFFIXES = `(?:${SUFFIX})(?:${SUFFIX})?`;

/** Lowercase by Turkish rules, flatten the dashes and collapse the spaces. */
export function lowerTr(text: string): string {
  return text
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("tr");
}

/**
 * Lowercase and drop the diacritics: "Kadıköy" and "Kadikoy" become the same
 * string.
 *
 * Only for matching, never for anything a user reads — section 8 requires our
 * own text to carry its diacritics. But a model writing back, or an agent
 * typing on a keyboard set to another layout, drops them routinely, and a
 * postcode or a district that fails to match gets repaired out of true copy.
 */
export function foldTr(text: string): string {
  return lowerTr(text)
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .replace(/â/g, "a")
    .replace(/î/g, "i")
    .replace(/û/g, "u");
}

/** Letters and digits only, diacritics folded. For postcodes and addresses. */
export function compactTr(text: string): string {
  return foldTr(text).replace(/[^a-z0-9]/g, "");
}

/**
 * A regex that matches any of these stems as a whole word, suffixes allowed.
 * Stems are matched folded, so give them folded ("bahce", not "bahçe") or pass
 * them through `foldTr` first — `stemPattern` does that for you.
 */
export function stemPattern(stems: readonly string[]): RegExp {
  const folded = stems.map((stem) => foldTr(stem).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(
    `(?<![${TR_LETTERS}])(?:${folded.join("|")})${SUFFIXES}(?![${TR_LETTERS}])`,
  );
}

/** Whether the text contains any of these stems as a word. */
export function hasStem(text: string, stems: readonly string[]): boolean {
  return stemPattern(stems).test(foldTr(text));
}

/**
 * Whether one word is an inflection of another: "bahçede" of "bahçe".
 *
 * The final consonant is allowed to soften, because Turkish softens it before
 * a vowel: "ocak" becomes "ocağı", "kitap" "kitabı", "kat" "katı". Comparing
 * on `startsWith` alone would call those different words, and they are the
 * same feature.
 */
export function sameWord(word: string, stem: string): boolean {
  const a = foldTr(word);
  const b = foldTr(stem);
  if (a === b) return true;
  if (a.startsWith(b)) return isSuffix(a.slice(b.length));

  // The softened pair: the stem's last letter changed before the suffix.
  if (b.length >= 3 && a.startsWith(b.slice(0, -1))) {
    const rest = a.slice(b.length - 1);
    const softened = rest.charAt(0);
    const hard = b.charAt(b.length - 1);
    if (SOFTENS[hard] === softened) return isSuffix(rest.slice(1));
  }

  return false;
}

/** Folded, so ğ and ç have already become g and c. */
const SOFTENS: Readonly<Record<string, string>> = {
  k: "g", p: "b", t: "d", c: "c", g: "g",
};

const SUFFIX_ONLY = new RegExp(`^${SUFFIXES}$`);

function isSuffix(tail: string): boolean {
  return tail === "" || SUFFIX_ONLY.test(tail);
}

/** The words of a phrase, Turkish letters kept, digits kept. */
export function wordsTr(text: string): string[] {
  return lowerTr(text.replace(/_/g, " "))
    .split(new RegExp(`[^${TR_LETTERS}0-9²]+`))
    .filter((word) => word !== "");
}

// --- Numbers written as words -------------------------------------------------

const UNITS: Readonly<Record<string, number>> = {
  sifir: 0, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5,
  alti: 6, yedi: 7, sekiz: 8, dokuz: 9,
};

const TENS: Readonly<Record<string, number>> = {
  on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50,
  altmis: 60, yetmis: 70, seksen: 80, doksan: 90,
};

const SCALES: Readonly<Record<string, number>> = {
  bin: 1_000, milyon: 1_000_000, milyar: 1_000_000_000,
};

const HALVES: Readonly<Record<string, number>> = { bucuk: 0.5, yarim: 0.5 };

const NUMBER_STEMS = [
  ...Object.keys(UNITS), ...Object.keys(TENS), ...Object.keys(SCALES),
  ...Object.keys(HALVES), "yuz",
];

/**
 * The stem of a number word, or null. Number words inflect like any other —
 * "üçü", "beşte", "binin" — and the digits they stand for do not change.
 */
function numberStem(word: string): string | null {
  return NUMBER_STEMS.find((stem) => sameWord(word, stem)) ?? null;
}

/**
 * The first run of number words in a phrase, as a number. Turkish builds them
 * by juxtaposition — "dört yüz elli bin" is 450.000, "yüz yirmi" is 120 —
 * so the run is read left to right with "yüz" and "bin" scaling what precedes
 * them.
 *
 * "Bir" is read as the number one, which it is. It is also the indefinite
 * article, so "bir daire" reads as 1 here; keeping the two apart is the
 * extractor's job, and its contract is to set a value only where the copy
 * asserts a quantity (section 7.3).
 */
export function parseTurkishNumberWords(text: string): number | null {
  const words = wordsTr(text);
  const start = words.findIndex((word) => {
    const stem = numberStem(word);
    return stem !== null && !(stem in HALVES);
  });
  if (start === -1) {
    // A bare "buçuk" or "yarım" says a half of something, not a quantity.
    return null;
  }

  let total = 0;
  let current = 0;
  let seen = false;

  for (let index = start; index < words.length; index++) {
    const word = words[index];
    if (word === undefined) break;
    const stem = numberStem(word);
    if (stem === null) break;

    if (stem in UNITS) current += UNITS[stem] ?? 0;
    else if (stem in TENS) current += TENS[stem] ?? 0;
    else if (stem === "yuz") current = (current || 1) * 100;
    else if (stem in SCALES) {
      total += (current || 1) * (SCALES[stem] ?? 1);
      current = 0;
    } else if (stem in HALVES) current += HALVES[stem] ?? 0;
    else break;

    seen = true;
  }

  return seen ? total + current : null;
}

/**
 * Rewrites every number in a phrase into a plain JavaScript decimal, whichever
 * convention wrote it.
 *
 * Both reach this function. The listing's own figures are formatted for a
 * Turkish reader ("8.750.000", "450.000,50"); what a model writes back is
 * whatever its copy used. Reading one convention and comparing against the
 * other turned 8.750.000 lira into 8,75 and raised an unverified_claim
 * against a number the listing records.
 *
 * The rule: separators that split the digits into groups of exactly three are
 * grouping and drop out; otherwise the last separator is the decimal point and
 * the rest are grouping. "1,292" and "1.292" therefore both read as 1292,
 * which is what either reader means by them in a listing. The residue is a
 * three-decimal currency ("285,750" KWD), where both sides of the comparison
 * are misread identically and so still agree with each other.
 */
export function canonicalNumerals(text: string): string {
  return text.replace(/\d[\d.,]*\d|\d/g, (run) => {
    const separators = run.match(/[.,]/g);
    if (!separators) return run;

    const parts = run.split(/[.,]/);
    const head = parts[0] ?? "";
    const grouped =
      head.length >= 1 &&
      head.length <= 3 &&
      parts.slice(1).every((part) => part.length === 3);

    if (grouped) return parts.join("");
    return `${parts.slice(0, -1).join("")}.${parts[parts.length - 1]}`;
  });
}

/**
 * The Turkish room pattern: "3+1" is three bedrooms plus a living room, so it
 * states two numbers — 3 bedrooms and 4 rooms in total.
 *
 * The extractor is told to return the two separately, and this exists because
 * the verifier must not depend on it having done so. A "3+1" that arrives
 * whole is read whole; comparing its first digit against a recorded room
 * count would call a true listing false.
 */
export function readRoomPattern(text: string): { beds: number; rooms: number } | null {
  const match = lowerTr(text).match(/(?<![\d.,])(\d{1,2})\s*\+\s*(\d{1,2})(?![\d.,])/);
  if (!match?.[1] || !match[2]) return null;

  const beds = Number(match[1]);
  const extra = Number(match[2]);
  if (!Number.isFinite(beds) || !Number.isFinite(extra)) return null;
  return { beds, rooms: beds + extra };
}

/** Whether the text contains a letter at all — a guard for word matching. */
export function hasLetter(text: string): boolean {
  return LETTER.test(lowerTr(text));
}
