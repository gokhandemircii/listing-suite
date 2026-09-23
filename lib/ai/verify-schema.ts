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
  "locality",
  "admin_area",
  "country",
] as const;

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
  }));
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

export function parseAssertedNumber(value: string): number | null {
  const cleaned = normalize(value).replace(/,/g, "");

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
      findings.push(
        finding(claim, "The listing details do not mention this."),
      );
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
        const mismatch = specMismatch(spec, claim.assertedValue);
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
    const recorded = normalize(feature.value.option.replace(/_/g, " "));
    if (normalize(assertedValue.replace(/_/g, " ")) !== recorded) {
      return `The listing records ${feature.label} as ${feature.value.option}, not ${assertedValue}.`;
    }
    return null;
  }

  // The feature is present but carries no value, so the copy has attached a
  // number to something the listing never quantified — the "two-car garage"
  // case in section 5.
  return `The listing records ${feature.label} without a quantity, so ${assertedValue} is not supported.`;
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
