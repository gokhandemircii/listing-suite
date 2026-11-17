/**
 * K2, decided in code (section 7.3).
 *
 * A model extracts the claims a piece of copy makes and says which detail each
 * one rests on. Everything after that — does that detail exist, and does the
 * number match — happens here, deterministically, with no model involved. That
 * split is the point: asking a model "is this claim supported?" and believing
 * the answer would make K2 a prompt instruction again.
 *
 * Pure module. No API key, no database.
 */

import { z } from "zod";

import {
  QUALIFIER_KINDS,
  isQualifierKind,
  qualifierPhrase,
  readQualifier,
  type QualifierKind,
} from "@/lib/listings/qualifiers";
import { formatPrice } from "@/lib/money/format";
import { formatInteriorArea, formatLotArea } from "@/lib/units/convert";

import type { ListingContext } from "./context";
import type { Finding } from "./standards-schema";

/**
 * Spec fields a claim can rest on, beyond the feature catalog. Named rather
 * than open so a model cannot invent a supporting field.
 */
export const SPEC_KEYS = [
  "beds",
  "baths",
  "rooms",
  "interior_area",
  "lot_area",
  "year_built",
  "price",
  "property_type",
  "address_line",
  "postal_code",
  "locality",
  "admin_area",
  "country",
] as const;

/** Parts of the address: compared as text, never as numbers. */
const ADDRESS_KEYS: ReadonlySet<SpecKey> = new Set([
  "address_line",
  "postal_code",
  "locality",
  "admin_area",
]);

export type SpecKey = (typeof SPEC_KEYS)[number];

export type ExtractedClaim = {
  /** Verbatim span from the copy. */
  text: string;
  /**
   * False for subjective description and invitation language — the puffery
   * column of section 6.2. Those are not claims and are never checked.
   */
  verifiable: boolean;
  /** A feature slug, a spec key, or null when the claim rests on nothing. */
  supportedBy: string | null;
  /** The quantity or option the claim asserts, when it asserts one. */
  assertedValue: string | null;
  /**
   * Set when the claim adds something to a listed feature rather than naming
   * it: where it is, how far it goes, which way it faces — or "other" for an
   * addition no qualifier can record ("enclosed", "wood-burning"). Null for a
   * claim that is the feature itself.
   */
  qualifier: QualifierKind | "other" | null;
};

export type VerificationOutcome = {
  findings: Finding[];
  /** Claims dropped because their span is not in the copy. */
  discarded: number;
  /** Claims the extractor marked as not checkable. Recorded for calibration. */
  puffery: number;
};

export class ClaimParseError extends Error {}

const responseSchema = z.object({
  claims: z
    .array(
      z.object({
        text: z.string(),
        verifiable: z.boolean(),
        supported_by: z.string().nullish(),
        asserted_value: z.union([z.string(), z.number()]).nullish(),
        qualifier: z.string().nullish(),
      }),
    )
    .default([]),
});

function extractJson(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced?.[1]) return fenced[1].trim();

  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

export function parseClaimResponse(raw: string): ExtractedClaim[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJson(raw));
  } catch {
    throw new ClaimParseError("Claim extraction did not return JSON");
  }

  const envelope = responseSchema.safeParse(parsed);
  if (!envelope.success) {
    throw new ClaimParseError("Claim extraction did not match the schema");
  }

  return envelope.data.claims.map((claim) => ({
    text: claim.text.trim(),
    verifiable: claim.verifiable,
    supportedBy: claim.supported_by?.trim() || null,
    assertedValue:
      claim.asserted_value === null || claim.asserted_value === undefined
        ? null
        : String(claim.asserted_value).trim() || null,
    qualifier: readQualifierKind(claim.qualifier),
  }));
}

/**
 * An unfamiliar qualifier word is read as "other" rather than ignored: the
 * extractor said the claim adds something to a feature, and an addition this
 * code cannot check is an unsupported one.
 */
function readQualifierKind(value: string | null | undefined): QualifierKind | "other" | null {
  const trimmed = value?.trim().toLowerCase() ?? "";
  if (trimmed === "" || trimmed === "null" || trimmed === "none") return null;
  return isQualifierKind(trimmed) ? trimmed : "other";
}

// --- Comparison ---------------------------------------------------------------

function normalize(text: string): string {
  return text
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Copy writes "two-car garage" as often as "2-car garage", and a claim that
 * says one while the listing says the other is the same claim. A script meant
 * to be read aloud goes further: "four hundred fifty thousand pounds" is
 * £450,000, and "a hundred and twenty square metres" is 120 m². Every one of
 * those reached the repair pass on the first live run as a false claim.
 */
const UNIT_WORDS: Readonly<Record<string, number>> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19,
};

const TENS_WORDS: Readonly<Record<string, number>> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
};

const SCALE_WORDS: Readonly<Record<string, number>> = {
  thousand: 1_000, million: 1_000_000, billion: 1_000_000_000,
};

/** "k" and "m" as in "£450k" and "$1.2m". */
const SCALE_SUFFIXES: Readonly<Record<string, number>> = {
  k: 1_000, thousand: 1_000, m: 1_000_000, million: 1_000_000,
  bn: 1_000_000_000, billion: 1_000_000_000,
};

function isNumberWord(token: string): boolean {
  return (
    token in UNIT_WORDS ||
    token in TENS_WORDS ||
    token === "hundred" ||
    token in SCALE_WORDS ||
    token === "half"
  );
}

/**
 * The first run of number words in a phrase, as a number. "a" and "and" are
 * read only inside a run, so "a hundred and twenty square metres" is 120 and
 * "a garage" is not a number at all.
 */
function parseNumberWords(tokens: readonly string[]): number | null {
  const start = tokens.findIndex(
    (token, index) =>
      (isNumberWord(token) && token !== "half") ||
      ((token === "a" || token === "an") && isNumberWord(tokens[index + 1] ?? "")),
  );
  if (start === -1) return null;

  let total = 0;
  let current = 0;
  let seen = false;

  for (let index = start; index < tokens.length; index++) {
    const token = tokens[index];
    if (token === undefined) break;

    if (token === "a" || token === "an") {
      if (!isNumberWord(tokens[index + 1] ?? "")) break;
      continue;
    }
    if (token === "and") {
      const next = tokens[index + 1] ?? "";
      if (!seen || (!isNumberWord(next) && next !== "a")) break;
      continue;
    }

    if (token in UNIT_WORDS) current += UNIT_WORDS[token] ?? 0;
    else if (token in TENS_WORDS) current += TENS_WORDS[token] ?? 0;
    else if (token === "hundred") current = (current || 1) * 100;
    else if (token in SCALE_WORDS) {
      total += (current || 1) * (SCALE_WORDS[token] ?? 1);
      current = 0;
    } else if (token === "half") current += 0.5;
    else break;

    seen = true;
  }

  return seen ? total + current : null;
}

/**
 * Rewrites every number in a phrase into a plain JS decimal, whichever
 * convention it was written in.
 *
 * Both conventions reach this function. The listing's own figures are
 * formatted for a Turkish reader now ("8.750.000", "450.000,50"), and what a
 * model writes back is whatever its copy uses. Reading one rule and comparing
 * against the other turned 8.750.000 lira into 8,75 and raised an
 * unverified_claim against a number the listing actually records.
 *
 * The rule: separators that split the digits into groups of exactly three are
 * grouping and drop out; otherwise the last separator is the decimal point and
 * the rest are grouping. "1,292" and "1.292" therefore both read as 1292,
 * which is what either reader means by them in a listing. The residue is a
 * three-decimal currency ("285,750" KWD), where both sides of the comparison
 * are mis-read identically and so still agree with each other.
 */
function canonicalNumerals(text: string): string {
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

export function parseAssertedNumber(value: string): number | null {
  const cleaned = canonicalNumerals(normalize(value));

  const direct = cleaned.match(/(-?\d+(?:\.\d+)?)\s*(bn|billion|million|thousand|k|m)?\b/);
  if (direct?.[1]) {
    const scale = direct[2] ? (SCALE_SUFFIXES[direct[2]] ?? 1) : 1;
    // "120 m" with a following ² is a unit, not a million; normalize() keeps
    // the ², so the \b above only matches "m" when it stands on its own.
    if (direct[2] === "m" && /\d\s*m[²2]/.test(cleaned)) return Number(direct[1]);
    return Number(direct[1]) * scale;
  }

  return parseNumberWords(cleaned.replace(/-/g, " ").split(/[^a-z]+/).filter(Boolean));
}

type AreaUnitFamily = "sqm" | "sqft" | "acre" | "hectare";

/**
 * Which unit a measurement is written in, when it says. Numbers alone would
 * let "120 sq ft" pass for 120 m² — a tenth of the size, and a claim a buyer
 * can check with a tape measure.
 */
function areaUnitOf(text: string): AreaUnitFamily | null {
  const lowered = normalize(text);
  if (/sq\.?\s?(ft|feet)|square (feet|foot)|ft²|ft2/.test(lowered)) return "sqft";
  if (/m²|\bm2\b|\bsq\.?\s?m\b|\bsqm\b|square met(re|er)s?/.test(lowered)) return "sqm";
  if (/\bacres?\b/.test(lowered)) return "acre";
  if (/\bha\b|\bhectares?\b/.test(lowered)) return "hectare";
  return null;
}

/**
 * The currency a price is written in, when it says. Only clear conflicts
 * count: "$450,000" against £450,000 is a different price, while a price that
 * names no currency, or one this cannot read, is left to the number.
 */
function currencyOf(text: string): string | null {
  const lowered = normalize(text);
  const symbol = lowered.match(/[£$€¥₹]/)?.[0];
  if (symbol) return symbol;
  if (/\bpounds?\b|\bgbp\b/.test(lowered)) return "£";
  if (/\bdollars?\b|\busd\b|\baud\b|\bcad\b|\bnzd\b/.test(lowered)) return "$";
  if (/\beuros?\b|\beur\b/.test(lowered)) return "€";
  if (/\byen\b|\bjpy\b/.test(lowered)) return "¥";
  return null;
}

function isSpecKey(value: string): value is SpecKey {
  return (SPEC_KEYS as readonly string[]).includes(value);
}

/**
 * What the listing says about a spec, in the form the copy would have seen it.
 *
 * Area and price come back as the FORMATTED string, not the canonical number.
 * The context stores square metres and minor units; the model was handed
 * "1,292 sq ft" and "£450,000" by promptFacts, and those are what the copy
 * reproduces. Comparing a claim against the canonical 120 or 45000000 would
 * report a mismatch on every correct sentence.
 */
function specValue(
  context: ListingContext,
  key: SpecKey,
): { present: boolean; numeric?: number; text?: string } {
  switch (key) {
    case "beds":
      return { present: context.specs.beds !== undefined, numeric: context.specs.beds };
    case "baths":
      return { present: context.specs.baths !== undefined, numeric: context.specs.baths };
    case "rooms":
      return { present: context.specs.rooms !== undefined, numeric: context.specs.rooms };
    case "year_built":
      return {
        present: context.specs.yearBuilt !== undefined,
        numeric: context.specs.yearBuilt,
      };
    case "interior_area":
      return context.specs.areaSqm === undefined
        ? { present: false }
        : {
            present: true,
            text: formatInteriorArea(context.specs.areaSqm, context.unitPreference),
          };
    case "lot_area":
      return context.specs.lotSqm === undefined
        ? { present: false }
        : {
            present: true,
            text: formatLotArea(context.specs.lotSqm, context.unitPreference),
          };
    case "price":
      return context.price === undefined
        ? { present: false }
        : {
            present: true,
            text: formatPrice(context.price.minorUnits, context.price.currencyCode),
          };
    case "property_type":
      return { present: true, text: context.propertyType };
    case "address_line":
      return { present: true, text: context.address.line };
    case "postal_code":
      return {
        present: context.address.postalCode !== undefined,
        text: context.address.postalCode,
      };
    case "locality":
      return { present: true, text: context.address.locality };
    case "admin_area":
      return {
        present: context.address.adminArea !== undefined,
        text: context.address.adminArea,
      };
    case "country":
      return { present: true, text: context.address.countryCode };
  }
}

function finding(claim: ExtractedClaim, explanation: string): Finding {
  return {
    category: "unverified_claim",
    // Section 6.2: unverified_claim is always blocking. It is the one category
    // where being wrong costs the seller rather than the reader.
    severity: "block",
    excerpt: claim.text,
    explanation,
    suggestion: null,
  };
}

/**
 * Compares extracted claims against the listing, and returns a finding for
 * each one the listing does not support.
 *
 * Area and price are compared by value against the string /lib/units and
 * /lib/money produced: a claim that quotes a different number, unit or
 * currency is a mismatch, and one that writes the same number another way —
 * grouped, ungrouped or in words — is not.
 */
export function verifyClaims(
  claims: readonly ExtractedClaim[],
  context: ListingContext,
  copy: string,
): VerificationOutcome {
  const haystack = normalize(copy);
  const featuresBySlug = new Map(
    context.features.map((feature) => [feature.slug, feature]),
  );

  const findings: Finding[] = [];
  let discarded = 0;
  let puffery = 0;

  for (const claim of claims) {
    if (!claim.verifiable) {
      puffery++;
      continue;
    }

    if (claim.text === "" || !haystack.includes(normalize(claim.text))) {
      // A span that is not in the copy cannot be repaired against.
      discarded++;
      continue;
    }

    if (claim.supportedBy === null) {
      if (isPartOfAddress(claim.text, context)) continue;
      if (isRecordedPeriod(claim.text, context)) continue;
      if (supportedByItsClause(claim.text, context, copy)) continue;
      findings.push(
        finding(claim, "The listing details do not mention this."),
      );
      continue;
    }

    if (claim.qualifier !== null) {
      // An addition to a feature. Only a recorded qualifier can support it,
      // and only a feature carries qualifiers — a spec field never does.
      const attachedTo = featuresBySlug.get(claim.supportedBy);
      const mismatch = attachedTo
        ? qualifierMismatch(attachedTo, claim.qualifier, claim)
        : "The listing details do not mention this.";
      if (mismatch) findings.push(finding(claim, mismatch));
      continue;
    }

    const feature = featuresBySlug.get(claim.supportedBy);
    if (feature) {
      const mismatch = featureMismatch(feature, claim.assertedValue);
      if (mismatch) findings.push(finding(claim, mismatch));
      continue;
    }

    if (isSpecKey(claim.supportedBy)) {
      const spec = specValue(context, claim.supportedBy);
      if (!spec.present) {
        findings.push(finding(claim, "The listing details do not mention this."));
        continue;
      }

      if (claim.assertedValue !== null) {
        const mismatch = ADDRESS_KEYS.has(claim.supportedBy)
          ? addressMismatch(spec.text, claim.assertedValue)
          : claim.supportedBy === "year_built"
            ? yearMismatch(spec.numeric, claim.assertedValue)
            : specMismatch(spec, claim.assertedValue);
        if (mismatch) findings.push(finding(claim, mismatch));
      }
      continue;
    }

    // Named a supporting detail that is not on the listing at all.
    findings.push(finding(claim, "The listing details do not mention this."));
  }

  return { findings, discarded, puffery };
}

function featureMismatch(
  feature: ListingContext["features"][number],
  assertedValue: string | null,
): string | null {
  if (assertedValue === null) return null;

  if (feature.value?.kind === "number") {
    const asserted = parseAssertedNumber(assertedValue);
    if (asserted === null || asserted !== feature.value.amount) {
      return `The listing records ${feature.label} as ${feature.value.amount}, not ${assertedValue}.`;
    }
    return null;
  }

  if (feature.value?.kind === "enum") {
    if (!enumMatches(feature.value.option, assertedValue)) {
      return `The listing records ${feature.label} as ${feature.value.option}, not ${assertedValue}.`;
    }
    return null;
  }

  // The extractor may name a qualifier's words as the asserted value and leave
  // the qualifier kind out — "south-facing" on a garden, with no kind. Read the
  // words with the same vocabulary rather than calling a recorded direction a
  // quantity: the first live run with qualifiers repaired a true "south-facing
  // rear garden" out of the copy for exactly this.
  const implied = impliedQualifiers(assertedValue);
  if (implied.length > 0) {
    for (const [kind, option] of implied) {
      const recorded = feature.qualifiers?.[kind];
      if (recorded === undefined) {
        return `The listing does not record ${QUALIFIER_SUBJECT[kind]} for ${feature.label}.`;
      }
      if (recorded !== option) {
        return `The listing records ${feature.label} ${qualifierPhrase(kind, recorded)}, not ${assertedValue}.`;
      }
    }
    return null;
  }

  // The feature is present but carries no value, so the copy has attached a
  // number to something the listing never quantified — the "two-car garage"
  // case in section 5.
  return `The listing records ${feature.label} without a quantity, so ${assertedValue} is not supported.`;
}

// --- Periods, decades and centuries ----------------------------------------------

/**
 * Named periods as year ranges. "Victorian" on a house built in 1897 is a
 * fact the build year already states, and copy uses it constantly; reading it
 * as unsupported sent a true word to repair on every UK listing of the era.
 * The same word on a 1930 house is still a finding. Only periods with settled
 * dates are here — a style word ("Art Deco", "Craftsman") is not a date.
 */
const PERIODS: Readonly<Record<string, readonly [number, number]>> = {
  georgian: [1714, 1837],
  regency: [1811, 1837],
  victorian: [1837, 1901],
  edwardian: [1901, 1914],
  interwar: [1918, 1939],
  "inter-war": [1918, 1939],
};

/**
 * A build-year claim: an exact year must be the recorded one; a period,
 * decade or century must contain it. "1930s" on a 1935 house is true, and
 * comparing its 1930 to 1935 would call it false.
 */
function yearMismatch(recorded: number | undefined, asserted: string): string | null {
  if (recorded === undefined) return "The listing details do not mention this.";

  const range = yearRangeOf(asserted);
  if (range !== null) {
    return recorded >= range[0] && recorded <= range[1]
      ? null
      : `The listing records ${recorded}, not ${asserted}.`;
  }

  return parseAssertedNumber(asserted) === recorded
    ? null
    : `The listing records ${recorded}, not ${asserted}.`;
}

/** The years a period, decade or century covers, or null if it names none. */
export function yearRangeOf(text: string): readonly [number, number] | null {
  const lowered = normalize(text);

  const decade = lowered.match(/\b(1[5-9]|20)(\d)0s\b/);
  if (decade?.[1] && decade[2]) {
    const start = Number(`${decade[1]}${decade[2]}0`);
    return [start, start + 9];
  }

  const century = lowered.match(/\b(1[5-9]|2[01])(st|nd|rd|th)[- ]century\b/);
  if (century?.[1]) {
    const number = Number(century[1]);
    return [(number - 1) * 100 + 1, number * 100];
  }

  for (const [name, range] of Object.entries(PERIODS)) {
    if (new RegExp(`\\b${name}\\b`).test(lowered)) return range;
  }

  return null;
}

/** Words a bare period span carries besides the period: "a Victorian house". */
const PERIOD_FILLER = new Set([
  "a", "an", "the", "house", "home", "property", "building", "built", "era",
  "period", "from", "of", "in", "dating", "dates", "late", "early", "mid",
]);

/**
 * A span that says nothing but when the house was built, and says it within
 * the recorded year. "Late Victorian" is accepted on the whole period's range:
 * narrowing it to the last decade would reject true copy for no gain.
 */
function isRecordedPeriod(span: string, context: ListingContext): boolean {
  const year = context.specs.yearBuilt;
  if (year === undefined) return false;

  const range = yearRangeOf(span);
  if (range === null) return false;

  const rest = normalize(span)
    .replace(/\b(1[5-9]|20)\d0s\b/g, " ")
    .replace(/\b(1[5-9]|2[01])(st|nd|rd|th)[- ]century\b/g, " ")
    .replace(new RegExp(`\\b(${Object.keys(PERIODS).join("|")})\\b`, "g"), " ")
    .split(/[^a-z]+/)
    .filter((word) => word !== "" && !PERIOD_FILLER.has(word));

  return rest.length === 0 && year >= range[0] && year <= range[1];
}

// --- The address ------------------------------------------------------------------

/** Letters and digits only, so "BS6 5LP" and "bs65lp" are the same postcode. */
function compact(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * An address part is text, not a quantity: "BS6 1AA" against a recorded
 * "BS6 5LP" shares a 6 and is still the wrong postcode. It matches when one
 * contains the other — copy may quote "BS6" of "BS6 5LP", or "Ashgrove Road"
 * of "14 Ashgrove Road".
 */
function addressMismatch(recorded: string | undefined, asserted: string): string | null {
  if (recorded === undefined) return "The listing details do not mention this.";
  const a = compact(asserted);
  const r = compact(recorded);
  if (a !== "" && (r.includes(a) || a.includes(r))) return null;
  return `The listing records ${recorded}, not ${asserted}.`;
}

/**
 * A span that is part of the listing's own address is supported whatever the
 * extractor attached it to. The second live run with qualifiers flagged the
 * postcode the agent entered as unmentioned, and the repair removed it.
 */
function isPartOfAddress(span: string, context: ListingContext): boolean {
  const piece = compact(span);
  if (piece.length < 3) return false;
  const { line, locality, adminArea, postalCode } = context.address;
  return [line, locality, adminArea, postalCode]
    .filter((part): part is string => part !== undefined)
    .some((part) => compact(part).includes(piece));
}

// --- A qualifier the extractor did not attach ----------------------------------

/**
 * Words a bare qualifier span is made of besides the qualifier itself: "stands
 * at the side", "sits to the rear of the property", "faces south". Anything
 * outside this list — "with electric doors", "catches the afternoon sun" — is
 * content the vocabulary cannot check, and keeps the span a finding.
 */
const QUALIFIER_FILLER = new Set([
  "a", "an", "the", "at", "to", "of", "on", "in", "is", "are", "and",
  "sits", "sit", "stands", "stand", "lies", "lie", "located", "set", "placed",
  "positioned", "found", "faces", "face", "facing", "towards", "toward",
  "property", "house", "home", "plot", "building",
  "runs", "run", "running", "through", "throughout", "every", "room", "rooms",
  "some", "all", "parts", "part", "out", "back", "rear", "front", "side",
  "around", "wraps", "wrapping", "wraparound",
]);

const COMPASS_WORD = /^(north|south|east|west)(east|west)?(erly|ward|wards)?$/;

/** Label words that name a feature rather than describe it. */
const LABEL_NOISE = new Set(["private", "shared", "communal", "detached", "attached", "type", "yard"]);

function labelWords(label: string): string[] {
  return label
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word.length >= 4 && !LABEL_NOISE.has(word));
}

/**
 * The clause a span sits in: from the last break before it to the first break
 * after. Commas and "and" count as breaks, so "a garden at the rear and a
 * garage at the side" yields one clause per feature.
 */
function clauseAround(copy: string, span: string): string | null {
  const lowered = copy.toLowerCase();
  const at = lowered.indexOf(span.toLowerCase());
  if (at === -1) return null;

  const breaks = /[.;:!?\n,]|\band\b|\bwhile\b|\bplus\b|\balongside\b/g;
  let start = 0;
  let end = lowered.length;
  for (const match of lowered.matchAll(breaks)) {
    const index = match.index ?? 0;
    if (index + match[0].length <= at) start = index + match[0].length;
    else if (index >= at + span.length) {
      end = index;
      break;
    }
  }
  return lowered.slice(start, end);
}

/**
 * A qualifier span the extractor left unattached — "stands at the side" with
 * no feature named — is supported when, and only when:
 *
 *   - the span says nothing but qualifier words and filler, and
 *   - its clause names at least one listed feature, and
 *   - every feature the clause names records exactly what the span states.
 *
 * Each condition leans towards a finding. A span with other content, a clause
 * with no feature, or one feature in it that disagrees, all stay flagged: the
 * rescue exists to stop true sentences being repaired away, never to let an
 * unrecorded one through (section 9: a false negative is not acceptable).
 */
function supportedByItsClause(
  span: string,
  context: ListingContext,
  copy: string,
): boolean {
  const implied = impliedQualifiers(span);
  if (implied.length === 0) return false;

  const spanWords = span.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const clause = clauseAround(copy, span);
  if (clause === null) return false;
  const clauseWords = clause.split(/[^a-z]+/).filter(Boolean);

  const named = context.features.filter((feature) =>
    labelWords(feature.label).some((word) =>
      clauseWords.some((clauseWord) => clauseWord.startsWith(word)),
    ),
  );
  if (named.length === 0) return false;

  const namedWords = new Set(named.flatMap((feature) => labelWords(feature.label)));
  const onlyQualifier = spanWords.every(
    (word) =>
      QUALIFIER_FILLER.has(word) ||
      COMPASS_WORD.test(word) ||
      [...namedWords].some((label) => word.startsWith(label)),
  );
  if (!onlyQualifier) return false;

  return named.every((feature) =>
    implied.every(([kind, option]) => feature.qualifiers?.[kind] === option),
  );
}

/** Every qualifier the words state, read by the shared vocabulary. */
function impliedQualifiers(text: string): [QualifierKind, string][] {
  return QUALIFIER_KINDS.flatMap((kind) => {
    const option = readQualifier(kind, text);
    return option === null ? [] : [[kind, option] as [QualifierKind, string]];
  });
}

const COMPASS_OPTIONS = new Set([
  "north", "north_east", "east", "south_east",
  "south", "south_west", "west", "north_west",
]);

/**
 * Words copy wraps around an option without changing it: "double-glazed" is
 * the double option, "south-facing" is the south one, "gas heating" is gas.
 */
const OPTION_FILLER = new Set([
  "facing", "aspect", "glazed", "glazing", "heating", "heated", "system",
  "supply", "drainage", "powered", "central",
]);

function words(text: string): string[] {
  return normalize(text.replace(/_/g, " ")).split(/[^a-z0-9]+/).filter(Boolean);
}

/**
 * Whether copy states the recorded option. A compass option is read as a
 * compass point, so "north-east" is never taken for north. Anything else must
 * be the option's own words, give or take the filler above — "air source heat
 * pump" is more than "heat pump" recorded, and is not a match.
 */
function enumMatches(recorded: string, asserted: string): boolean {
  if (COMPASS_OPTIONS.has(recorded)) {
    return readQualifier("orientation", asserted) === recorded;
  }
  const expected = words(recorded).join(" ");
  const stated = words(asserted)
    .filter((word) => !OPTION_FILLER.has(word))
    .join(" ");
  return stated === expected;
}

const QUALIFIER_SUBJECT: Readonly<Record<QualifierKind, string>> = {
  extent: "how far it extends",
  position: "where it is",
  orientation: "which way it faces",
};

/**
 * An addition to a listed feature, checked against what the agent recorded on
 * it. No recorded qualifier means nothing supports the addition; a recorded
 * one has to be the one the copy states, read by the same vocabulary the
 * prompt used to phrase it.
 */
function qualifierMismatch(
  feature: ListingContext["features"][number],
  kind: QualifierKind | "other",
  claim: ExtractedClaim,
): string | null {
  if (kind === "other") {
    return `The listing records ${feature.label} but not this detail about it.`;
  }

  const recorded = feature.qualifiers?.[kind];
  if (recorded === undefined) {
    return `The listing does not record ${QUALIFIER_SUBJECT[kind]} for ${feature.label}.`;
  }

  const stated = claim.assertedValue ?? claim.text;
  if (readQualifier(kind, stated) === recorded) return null;

  return `The listing records ${feature.label} ${qualifierPhrase(kind, recorded)}, not ${stated}.`;
}

function specMismatch(
  spec: { numeric?: number; text?: string },
  assertedValue: string,
): string | null {
  if (spec.numeric !== undefined) {
    const asserted = parseAssertedNumber(assertedValue);
    return asserted !== null && asserted === spec.numeric
      ? null
      : `The listing records ${spec.numeric}, not ${assertedValue}.`;
  }

  if (spec.text !== undefined) {
    if (normalize(spec.text) === normalize(assertedValue)) return null;

    const mismatch = `The listing records ${spec.text}, not ${assertedValue}.`;

    // "1,292 sq ft", "1292 sq ft" and "one thousand two hundred and ninety-two
    // square feet" are one measurement written three ways. The value decides,
    // not the digits: "1.50 acres" and "1.5 acres" share a value and not a
    // digit string.
    const recorded = parseAssertedNumber(spec.text);
    const asserted = parseAssertedNumber(assertedValue);
    // A text spec with no number in it (a town, a property type) matched above
    // or not at all.
    if (recorded === null || asserted === null) return mismatch;

    // The same number in another unit or currency is another claim.
    const recordedUnit = areaUnitOf(spec.text);
    const assertedUnit = areaUnitOf(assertedValue);
    if (recordedUnit && assertedUnit && recordedUnit !== assertedUnit) return mismatch;

    const recordedCurrency = currencyOf(spec.text);
    const assertedCurrency = currencyOf(assertedValue);
    if (recordedCurrency && assertedCurrency && recordedCurrency !== assertedCurrency) {
      return mismatch;
    }

    return recorded === asserted ? null : mismatch;
  }

  return null;
}

/**
 * Both nets over one piece of copy, run together (section 6.1).
 *
 * They overlap on purpose. The standards review can spot an invented claim in
 * passing; verification is the one that is guaranteed to, because it compares
 * against the listing rather than reading for it. A finding from either is a
 * finding.
 */
export function mergeFindings(
  reviewFindings: readonly Finding[],
  verificationFindings: readonly Finding[],
): Finding[] {
  const merged = [...reviewFindings];

  for (const finding of verificationFindings) {
    // The same span flagged by both nets under the same category is one
    // problem, not two. A different category on the same span is not a
    // duplicate — section 6.2 expects a line to produce more than one finding.
    const already = merged.some(
      (existing) =>
        existing.category === finding.category &&
        existing.excerpt.trim().toLowerCase() ===
          finding.excerpt.trim().toLowerCase(),
    );
    if (!already) merged.push(finding);
  }

  return merged;
}
