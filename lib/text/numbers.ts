/**
 * Numbers read out of running text, in Turkish or in English.
 *
 * This exists for one job: checking that an English rendering of a Turkish
 * output says the same numbers. Nothing else in a translation can be compared
 * character by character — the words are supposed to change — but "120 m²",
 * "3" and "5.000.000" are supposed not to, and those are precisely the claims
 * that cost a seller something when they are wrong.
 *
 * Pure, no model. Section 7.3's rule applies here too: telling the model not
 * to change the figures is not the same as checking that it did not.
 */

import { lowerTr, parseTurkishNumberWords, TR_LETTERS } from "./turkish";

/**
 * Thousands and decimal separators are swapped between the two languages:
 * Turkish writes 5.000.000 and 120,5 where English writes 5,000,000 and
 * 120.5. Comparing the written forms would report every price as changed, so
 * both are read into an actual number first.
 */
export function parseGroupedNumber(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d[\d.,]*$/.test(text)) return null;

  const lastDot = text.lastIndexOf(".");
  const lastComma = text.lastIndexOf(",");

  // Whichever separator comes last is the decimal point — true in both
  // conventions — unless it groups exactly three digits and is not alone,
  // which makes it a thousands separator in a number like 1.234.567.
  let decimalAt = Math.max(lastDot, lastComma);
  if (decimalAt >= 0) {
    const tail = text.slice(decimalAt + 1);
    const separators = (text.match(/[.,]/g) ?? []).length;
    if (tail.length === 3 && (separators > 1 || /^\d{4,}$/.test(text.slice(0, decimalAt) + tail))) {
      decimalAt = -1;
    }
    if (tail.length === 3 && separators === 1 && text.slice(0, decimalAt).length <= 3) {
      // 1.234 / 1,234: ambiguous by itself. Read it as thousands, which is
      // what both conventions mean far more often in a listing.
      decimalAt = -1;
    }
  }

  const digitsOnly =
    decimalAt < 0
      ? text.replace(/[.,]/g, "")
      : `${text.slice(0, decimalAt).replace(/[.,]/g, "")}.${text.slice(decimalAt + 1)}`;

  const value = Number(digitsOnly);
  return Number.isFinite(value) ? value : null;
}

const EN_UNITS: Readonly<Record<string, number>> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90,
};

const EN_SCALES: Readonly<Record<string, number>> = {
  hundred: 100,
  thousand: 1000,
  million: 1_000_000,
  billion: 1_000_000_000,
};

/**
 * "four hundred and fifty thousand" -> 450000.
 *
 * The same shape as parseTurkishNumberWords, and needed for the same reason:
 * a model writing English prose spells small numbers out, so a check that
 * only reads digits would see "three bedrooms" and "3 yatak odası" as a
 * disagreement when they agree.
 */
export function parseEnglishNumberWords(text: string): number | null {
  const words = text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word !== "" && word !== "and" && word !== "a");

  if (words.length === 0) return null;

  let total = 0;
  let current = 0;
  let seen = false;

  for (const word of words) {
    const unit = EN_UNITS[word];
    if (unit !== undefined) {
      current += unit;
      seen = true;
      continue;
    }

    const scale = EN_SCALES[word];
    if (scale === undefined) return null;

    if (scale === 100) {
      current = (current === 0 ? 1 : current) * 100;
    } else {
      total += (current === 0 ? 1 : current) * scale;
      current = 0;
    }
    seen = true;
  }

  return seen ? total + current : null;
}

const NUMBER_WORD_RUN =
  /\b(?:(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion)(?:\s+and\s+|\s+|-)?)+/gi;

const TR_NUMBER_WORDS =
  "sıfır|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|" +
  "elli|altmış|yetmiş|seksen|doksan|yüz|bin|milyon|milyar";

/**
 * Turkish number words, and only where they are words.
 *
 * `` is no good here: it treats ç, ğ, ı, ö, ş and ü as non-letters, so it
 * puts a boundary in the middle of Turkish words. Without a working boundary
 * this pattern read "bina" as bin (1000), "balkon" as on (10) and "birlikte"
 * as bir (1) — which is how a first live run reported the same three phantom
 * figures missing from every single output. Lookarounds over a Turkish letter
 * class instead, the same fix the rest of lib/text uses.
 */
const TR_NUMBER_WORD_RUN = new RegExp(
  `(?<![${TR_LETTERS}])(?:(?:${TR_NUMBER_WORDS})(?![${TR_LETTERS}])\\s*)+`,
  "g",
);

/**
 * Turkish "bir" is also the indefinite article: "bir salonu var" is "it has a
 * living room", not "it has one living room". Counted as a figure it turns
 * every sentence that contains an "a" into a number the translation dropped.
 * English already drops its own "a" for this reason; inside a longer run
 * ("bir milyon", "yüz bir") the word is a figure again and stays.
 */
function isBareArticle(run: string): boolean {
  return run.trim().toLocaleLowerCase("tr") === "bir";
}

/**
 * Every number a text states, however it states it.
 *
 * A multiset, not a set: "2 bedrooms, 2 bathrooms" says two twos, and a
 * translation that drops one of them has dropped a fact.
 */
export function numbersIn(text: string, language: "tr" | "en"): number[] {
  const found: number[] = [];
  let remaining = text;

  const runs = language === "en" ? NUMBER_WORD_RUN : TR_NUMBER_WORD_RUN;
  const parseWords =
    language === "en" ? parseEnglishNumberWords : parseTurkishNumberWords;

  // Case-folded for Turkish rather than matched with the /i flag: "İ" and "i"
  // are not a case pair under the default rules, so a capitalised "İki" at the
  // start of a sentence would slip past. Digits are untouched by the fold.
  if (language === "tr") remaining = lowerTr(remaining);

  remaining = remaining.replace(runs, (run) => {
    if (language === "tr" && isBareArticle(run)) return run;
    const value = parseWords(run);
    if (value === null) return run;
    found.push(value);
    return " ";
  });

  for (const match of remaining.matchAll(/\d[\d.,]*/g)) {
    const value = parseGroupedNumber(match[0]);
    if (value !== null) found.push(value);
  }

  return found.sort((a, b) => a - b);
}

/** What one text says and the other does not, counted. */
export type NumberDrift = {
  /** Stated by the translation, absent from the source: invented. */
  added: number[];
  /** Stated by the source, absent from the translation: dropped. */
  dropped: number[];
};

export function numberDrift(
  source: string,
  translation: string,
  options: { sourceLanguage: "tr" | "en"; translationLanguage: "tr" | "en" },
): NumberDrift {
  const left = numbersIn(source, options.sourceLanguage);
  const right = numbersIn(translation, options.translationLanguage);

  const remaining = [...left];
  const added: number[] = [];

  for (const value of right) {
    const at = remaining.indexOf(value);
    if (at === -1) added.push(value);
    else remaining.splice(at, 1);
  }

  return { added, dropped: remaining };
}
