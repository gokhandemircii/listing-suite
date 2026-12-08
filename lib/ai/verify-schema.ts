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
import { humanizeOption } from "@/lib/listings/features";
import { formatPrice } from "@/lib/money/format";
import {
  TR_LETTERS,
  canonicalNumerals,
  compactTr,
  foldTr,
  lowerTr,
  parseTurkishNumberWords,
  readRoomPattern,
  sameWord,
  wordsTr,
} from "@/lib/text/turkish";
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
  "monthly_dues",
  "deposit",
  "listing_kind",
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

/**
 * Turkish rules, every time: toLocaleLowerCase("tr"), because the default
 * lowercase turns I into "i" where Turkish needs "ı" and leaves "İ" as an i with
 * a combining dot. A word list folded the default way stops matching half of
 * what it was written for, and the test stays green (section 8).
 */
function normalize(text: string): string {
  return lowerTr(text);
}

/**
 * Scale words a Turkish figure puts after its digits: "450 bin", "1,2 milyon".
 * A bare "m" is not among them — in Turkish copy "120 m²" is an area, and
 * reading its m as a million is how a correct sentence becomes a finding.
 */
const SCALE_SUFFIXES: Readonly<Record<string, number>> = {
  bin: 1_000,
  k: 1_000,
  milyon: 1_000_000,
  mn: 1_000_000,
  milyar: 1_000_000_000,
};

/**
 * The quantity a phrase states, whichever way it is written: "2", "iki",
 * "450 bin", "dört yüz elli bin", "8.750.000".
 *
 * Digits first, then the words. Both conventions for grouping and decimals
 * are read by `canonicalNumerals`, because the listing's own figures are
 * formatted for a Turkish reader and the copy is whatever the model wrote.
 */
export function parseAssertedNumber(value: string): number | null {
  const cleaned = canonicalNumerals(normalize(value));

  const digits = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (digits?.index !== undefined) {
    const after = cleaned.slice(digits.index + digits[0].length);
    const scale = after.match(
      new RegExp(`^\\s*(bin|milyon|milyar|mn|k)(?![${TR_LETTERS}])`),
    );
    const factor = scale?.[1] ? (SCALE_SUFFIXES[scale[1]] ?? 1) : 1;
    return Number(digits[0]) * factor;
  }

  return parseTurkishNumberWords(cleaned);
}

type AreaUnitFamily = "sqm" | "sqft" | "acre" | "hectare";

/**
 * Which unit a measurement is written in, when it says. Numbers alone would
 * let "120 sq ft" pass for 120 m² — a tenth of the size, and a claim a buyer
 * can check with a tape measure.
 */
function areaUnitOf(text: string): AreaUnitFamily | null {
  const folded = foldTr(text);
  if (/ft²|ft2|fit kare|square (feet|foot)|sq\.?\s?ft/.test(folded)) return "sqft";
  if (/m²|\bm2\b|metrekare|\bsqm\b/.test(folded)) return "sqm";
  if (/\bakr\b|\bacres?\b/.test(folded)) return "acre";
  if (/\bha\b|hektar/.test(folded)) return "hectare";
  return null;
}

/**
 * The currency a price is written in, when it says. Only clear conflicts
 * count: "$450,000" against £450,000 is a different price, while a price that
 * names no currency, or one this cannot read, is left to the number.
 */
function currencyOf(text: string): string | null {
  const folded = foldTr(text);
  const symbol = folded.match(/[₺£$€¥₹]/)?.[0];
  if (symbol) return symbol;
  if (/\btl\b|\btry\b|lira/.test(folded)) return "₺";
  if (/\bsterlin\b|\bgbp\b/.test(folded)) return "£";
  if (/\bdolar\b|\busd\b/.test(folded)) return "$";
  if (/\beuro?\b|\bavro\b|\beur\b/.test(folded)) return "€";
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
    case "monthly_dues":
      // Aidat. Formatted exactly as the price is, and for the same reason:
      // promptFacts handed the model a string, so the string is what the copy
      // reproduces.
      return context.monthlyDues === undefined
        ? { present: false }
        : {
            present: true,
            text: formatPrice(
              context.monthlyDues.minorUnits,
              context.monthlyDues.currencyCode,
            ),
          };
    case "deposit":
      // Depozito. Formatted like the price, and present only on a rental —
      // a sale has no deposit for a sentence to rest on.
      return context.deposit === undefined
        ? { present: false }
        : {
            present: true,
            text: formatPrice(
              context.deposit.minorUnits,
              context.deposit.currencyCode,
            ),
          };
    case "listing_kind":
      // Always recorded, so the question is never whether it is there but
      // whether the copy named the other one. Compared by listingKindMismatch
      // rather than as text: "satılıktır" and "satılık" are the same word
      // with a suffix, and specMismatch would read them as two claims.
      return { present: true, text: context.listingKind };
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

/**
 * The sentence the repair pass is handed for a finding (`assemble.ts` writes
 * it into the prompt). Turkish, because the prompt it lands in is Turkish:
 * an English explanation inside a Turkish instruction is one more thing for
 * the model to get wrong.
 */
const NOT_MENTIONED = "İlan bilgilerinde böyle bir şey yok.";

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
        finding(claim, NOT_MENTIONED),
      );
      continue;
    }

    if (claim.qualifier !== null) {
      // An addition to a feature. Only a recorded qualifier can support it,
      // and only a feature carries qualifiers — a spec field never does.
      const attachedTo = featuresBySlug.get(claim.supportedBy);
      const mismatch = attachedTo
        ? qualifierMismatch(attachedTo, claim.qualifier, claim)
        : NOT_MENTIONED;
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
        findings.push(finding(claim, NOT_MENTIONED));
        continue;
      }

      if (claim.assertedValue !== null) {
        const mismatch = ADDRESS_KEYS.has(claim.supportedBy)
          ? addressMismatch(spec.text, claim.assertedValue)
          : claim.supportedBy === "listing_kind"
            ? listingKindMismatch(spec.text, claim.assertedValue)
            : claim.supportedBy === "year_built"
              ? yearMismatch(spec.numeric, claim.assertedValue)
              : claim.supportedBy === "beds" || claim.supportedBy === "rooms"
                ? roomMismatch(
                    spec.numeric,
                    claim.assertedValue,
                    claim.supportedBy,
                  )
                : specMismatch(spec, claim.assertedValue);
        if (mismatch) findings.push(finding(claim, mismatch));
      }
      continue;
    }

    // Named a supporting detail that is not on the listing at all.
    findings.push(finding(claim, NOT_MENTIONED));
  }

  return { findings, discarded, puffery };
}

/**
 * A room count. Turkish states two of them in one expression: "3+1" is three
 * bedrooms plus a living room, so it says 3 bedrooms and 4 rooms in total.
 *
 * The extractor is told to split that into two claims, and this reads the
 * compound whole as well — because the verifier must not depend on the
 * extractor having obeyed. Comparing the first digit of "3+1" against a
 * recorded room count of 4 would call a true listing false, and the repair
 * pass would then take the rooms out of correct copy.
 */
function roomMismatch(
  recorded: number | undefined,
  asserted: string,
  key: "beds" | "rooms",
): string | null {
  if (recorded === undefined) return NOT_MENTIONED;

  const pattern = readRoomPattern(asserted);
  const stated = pattern
    ? key === "beds"
      ? pattern.beds
      : pattern.rooms
    : parseAssertedNumber(asserted);

  return stated !== null && stated === recorded
    ? null
    : `İlan bilgilerinde ${recorded} yazıyor, ${asserted} değil.`;
}

function featureMismatch(
  feature: ListingContext["features"][number],
  assertedValue: string | null,
): string | null {
  if (assertedValue === null) return null;

  if (feature.value?.kind === "number") {
    const asserted = parseAssertedNumber(assertedValue);
    if (asserted === null || asserted !== feature.value.amount) {
      return `İlan bilgilerinde ${feature.label} ${feature.value.amount} olarak kayıtlı, ${assertedValue} değil.`;
    }
    return null;
  }

  if (feature.value?.kind === "enum") {
    if (!enumMatches(feature.value.option, assertedValue)) {
      return `İlan bilgilerinde ${feature.label} ${humanizeOption(feature.value.option)} olarak kayıtlı, ${assertedValue} değil.`;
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
        return `İlan bilgilerinde ${feature.label} için ${QUALIFIER_SUBJECT[kind]} kaydı yok.`;
      }
      if (recorded !== option) {
        return `İlan bilgilerinde ${feature.label} ${qualifierPhrase(kind, recorded)} olarak kayıtlı, ${assertedValue} değil.`;
      }
    }
    return null;
  }

  // The feature is present but carries no value, so the copy has attached a
  // number to something the listing never quantified — the "two-car garage"
  // case in section 5.
  return `İlan bilgilerinde ${feature.label} bir sayı olmadan kayıtlı; ${assertedValue} desteklenmiyor.`;
}

// --- Periods, decades and centuries ----------------------------------------------

/**
 * Turkish copy dates a building by decade or by century — "1990'lar", "20.
 * yüzyıl" — and not by a named period. The English table that used to sit here
 * (Victorian, Edwardian) was removed with the language: those words name
 * settled dates in a market we no longer write for, and a Turkish period word
 * with settled dates does not exist. A style word has never counted — it is
 * not a date.
 */

/**
 * A build-year claim: an exact year must be the recorded one; a period,
 * decade or century must contain it. "1930s" on a 1935 house is true, and
 * comparing its 1930 to 1935 would call it false.
 */
function yearMismatch(recorded: number | undefined, asserted: string): string | null {
  if (recorded === undefined) return NOT_MENTIONED;

  const range = yearRangeOf(asserted);
  if (range !== null) {
    return recorded >= range[0] && recorded <= range[1]
      ? null
      : `İlan bilgilerinde ${recorded} yazıyor, ${asserted} değil.`;
  }

  return parseAssertedNumber(asserted) === recorded
    ? null
    : `İlan bilgilerinde ${recorded} yazıyor, ${asserted} değil.`;
}

/** The years a period, decade or century covers, or null if it names none. */
export function yearRangeOf(text: string): readonly [number, number] | null {
  const folded = foldTr(text);

  // "1990'lar", "1990 lı yıllar", "1990lar" — the apostrophe is optional in
  // practice, and so is the space.
  // The suffix harmonises with the stem's last vowel, so a decade is "1990'lar"
  // but "1970'ler" — and both are written with "lı/li" as often as not. Reading
  // only "l[ia]" matched the first and missed the second, which made a true
  // sentence ("1970'ler yapımı" on a 1978 building) a block-level finding.
  const decade = folded.match(/(1[5-9]|20)(\d)0\s*'?\s*l[iae]/);
  if (decade?.[1] && decade[2]) {
    const start = Number(`${decade[1]}${decade[2]}0`);
    return [start, start + 9];
  }

  // "20. yüzyıl", "19. yy".
  const century = folded.match(/(1[5-9]|2[01])\s*\.\s*(?:yuzyil|yy)/);
  if (century?.[1]) {
    const number = Number(century[1]);
    return [(number - 1) * 100 + 1, number * 100];
  }

  return null;
}

/**
 * Words a bare period span carries besides the period itself: "1990'ların
 * sonunda yapılmış bir bina". Matched as stems, so every inflection of them
 * counts — "yıl", "yılında", "yılların".
 */
const PERIOD_FILLER = [
  "yil", "yapi", "yapim", "yapili", "yapilmis", "insa", "edilmis", "edilen",
  "bina", "ev", "daire", "mulk", "yapidir", "donem", "bir", "bu", "ve",
  "bas", "son", "orta", "civar", "sonras", "onces", "tarihli", "tarih",
  "gec", "erken", "kadar", "olan", "yuzyil",
];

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

  const rest = wordsTr(
    foldTr(span)
      .replace(/(1[5-9]|20)\d0\s*'?\s*l[ia]\w*/g, " ")
      .replace(/(1[5-9]|2[01])\s*\.\s*(?:yuzyil|yy)\w*/g, " "),
  ).filter((word) => !/^\d+$/.test(word) && !isOneOf(word, PERIOD_FILLER));

  return rest.length === 0 && year >= range[0] && year <= range[1];
}

// --- The address ------------------------------------------------------------------

/**
 * Letters and digits only, diacritics folded: "34710", "Kadıköy" and "Kadikoy"
 * all compare as themselves. The folding is deliberate — our own text carries
 * its diacritics (section 8), but a model writing back drops them often
 * enough that a district failing to match gets repaired out of true copy.
 */
function compact(text: string): string {
  return compactTr(text);
}

/**
 * An address part is text, not a quantity: "BS6 1AA" against a recorded
 * "BS6 5LP" shares a 6 and is still the wrong postcode. It matches when one
 * contains the other — copy may quote "BS6" of "BS6 5LP", or "Ashgrove Road"
 * of "14 Ashgrove Road".
 */
function addressMismatch(recorded: string | undefined, asserted: string): string | null {
  if (recorded === undefined) return NOT_MENTIONED;
  const a = compact(asserted);
  const r = compact(recorded);
  // Containment either way, which is also what carries the suffix: copy
  // writes "Kadıköy'de" where the listing records "Kadıköy", and the
  // compacted claim contains the compacted record.
  if (a !== "" && (r.includes(a) || a.includes(r))) return null;
  return `İlan bilgilerinde ${recorded} yazıyor, ${asserted} değil.`;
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
 * Words a bare qualifier span is made of besides the qualifier itself: "evin
 * arka tarafında", "güneye bakan", "mülkün çevresini saran". Anything outside
 * this list — "elektrikli kapısıyla", "ikindi güneşi alan" — is content the
 * vocabulary cannot check, and keeps the span a finding.
 *
 * Stems, not words: Turkish inflects all of these, and a list of exact forms
 * would need every case of every one of them.
 */
const QUALIFIER_FILLER = [
  "ve", "ile", "bu", "su", "o", "bir", "de", "da", "ki",
  "ev", "daire", "mulk", "bina", "yapi", "konut",
  "taraf", "yon", "cephe", "cepheli", "yer", "kisim", "boyunca",
  "bulunan", "bulunuyor", "bulunur", "yeralan", "alan", "alir", "aliyor",
  "duruyor", "durur", "duran", "ediyor", "edilmis",
  "konumlanmis", "konumlu", "yerlesik", "uzanan", "uzanir",
  "bakan", "bakiyor", "bakar", "gore",
  "tum", "tamami", "her", "oda", "bazi", "komple", "butun",
  "on", "arka", "yan", "cevre", "cevresi", "saran", "etraf",
  "olan", "olarak", "halinde", "icin", "dogru",
];

/** The eight compass points, however a writer spells them. */
const COMPASS_STEMS = [
  "kuzey", "guney", "dogu", "bati",
  "kuzeydogu", "guneydogu", "guneybati", "kuzeybati",
];

function isOneOf(word: string, stems: readonly string[]): boolean {
  return stems.some((stem) => sameWord(word, stem));
}

/** Label words that name a feature rather than describe it. */
const LABEL_NOISE = ["ozel", "ortak", "tipi", "tip", "alani", "sistemi", "yok", "var"];

function labelWords(label: string): string[] {
  return wordsTr(foldTr(label)).filter(
    (word) => word.length >= 4 && !isOneOf(word, LABEL_NOISE),
  );
}

/**
 * The clause a span sits in: from the last break before it to the first break
 * after. Commas and "ve" count as breaks — "arka tarafta bir bahçe ve yan
 * tarafta bir garaj" yields one clause per feature.
 */
function clauseAround(copy: string, span: string): string | null {
  const lowered = normalize(copy);
  const at = lowered.indexOf(normalize(span));
  if (at === -1) return null;

  const breaks = new RegExp(
    `[.;:!?\n,]|(?<![${TR_LETTERS}])(?:ve|ile|ayrıca|hem|aynı zamanda)(?![${TR_LETTERS}])`,
    "g",
  );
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

  const spanWords = wordsTr(foldTr(span));
  const clause = clauseAround(copy, span);
  if (clause === null) return false;
  const clauseWords = wordsTr(foldTr(clause));

  // A feature is named in the clause when one of its label words appears
  // there in any inflection: "bahçe" is named by "bahçede" and "bahçesi",
  // and a softened stem counts too ("ocağı" for "ocak").
  const named = context.features.filter((feature) =>
    labelWords(feature.label).some((word) =>
      clauseWords.some((clauseWord) => sameWord(clauseWord, word)),
    ),
  );
  if (named.length === 0) return false;

  const namedWords = named.flatMap((feature) => labelWords(feature.label));
  const onlyQualifier = spanWords.every(
    (word) =>
      isOneOf(word, QUALIFIER_FILLER) ||
      isOneOf(word, COMPASS_STEMS) ||
      isOneOf(word, namedWords),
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
 * Words copy wraps around an option without changing it: "çift camlı
 * pencereler" is the double option, "güney cepheli" is the south one, "ısı
 * pompası sistemi" is the heat pump. Stems, so every inflection counts.
 */
const OPTION_FILLER = [
  "pencere", "sistem", "tesisat", "baglanti", "altyapi",
  "isitma", "sogutma", "havalandirma", "cephe", "cepheli", "bakan",
  "ile", "ve", "olan", "mevcut", "kullanilan", "destekli", "tipi", "tip",
];

/**
 * Whether copy states the recorded option.
 *
 * The catalog stores the option in English ("heat_pump") because that is what
 * the database holds; the agent and the model both see the Turkish name
 * (`humanizeOption`). Copy is therefore checked against the Turkish name as
 * well as the slug — against the slug alone, every correct Turkish sentence
 * about the heating would be a finding.
 *
 * A compass option is read as a compass point, so "kuzeydoğu" is never taken
 * for "kuzey". Everything else must state the option's own words, give or take
 * the filler above: a stated word may be an inflection of an expected one,
 * and anything left over has to be filler.
 */
function enumMatches(recorded: string, asserted: string): boolean {
  if (COMPASS_OPTIONS.has(recorded)) {
    return readQualifier("orientation", asserted) === recorded;
  }

  const stated = wordsTr(foldTr(asserted));
  if (stated.length === 0) return false;

  return [recorded, humanizeOption(recorded)].some((name) => {
    const expected = wordsTr(foldTr(name));
    if (expected.length === 0) return false;
    const everyExpectedStated = expected.every((word) =>
      stated.some((said) => sameWord(said, word)),
    );
    const leftover = stated.filter(
      (said) => !expected.some((word) => sameWord(said, word)),
    );
    if (everyExpectedStated && leftover.every((word) => isOneOf(word, OPTION_FILLER))) {
      return true;
    }

    // Saying less than the label is not saying something else. The option
    // "double" renders as "Çift cam", and copy that says "çift cam" has the
    // extractor record the value as "çift" alone — the noun sits in the
    // feature's own name. Requiring every word of the label produced
    // "Cam Çift cam olarak kayıtlı, çift değil", which contradicts itself.
    //
    // So a stated subset passes, as long as it states at least one word of the
    // label and adds nothing beyond filler. "üçlü" still fails: it is not one
    // of the label's words.
    const statedSomething = stated.some((said) =>
      expected.some((word) => sameWord(said, word)),
    );
    return statedSomething && leftover.every((word) => isOneOf(word, OPTION_FILLER));
  });
}

const QUALIFIER_SUBJECT: Readonly<Record<QualifierKind, string>> = {
  extent: "ne kadarını kapsadığı",
  position: "nerede olduğu",
  orientation: "hangi cepheye baktığı",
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
    return `İlan bilgilerinde ${feature.label} var ama bu ayrıntı yok.`;
  }

  const recorded = feature.qualifiers?.[kind];
  if (recorded === undefined) {
    return `İlan bilgilerinde ${feature.label} için ${QUALIFIER_SUBJECT[kind]} kaydı yok.`;
  }

  const stated = claim.assertedValue ?? claim.text;
  if (readQualifier(kind, stated) === recorded) return null;

  return `İlan bilgilerinde ${feature.label} ${qualifierPhrase(kind, recorded)} olarak kayıtlı, ${stated} değil.`;
}

/**
 * Satılık against kiralık.
 *
 * The copy writes the word with whatever suffix the sentence needs —
 * "satılıktır", "kiralık daire", "kiraya verilecektir" — so the comparison
 * looks for the stem rather than the whole word. A claim that names neither
 * stem says nothing about the kind and is left alone; getting this wrong in
 * the strict direction would flag correct sentences, and this is a field the
 * copy mentions in almost every output.
 */
function listingKindMismatch(
  recorded: string | undefined,
  assertedValue: string,
): string | null {
  const asserted = normalize(assertedValue);
  const saysRent = asserted.includes("kiral") || asserted.includes("kiraya");
  const saysSale = asserted.includes("satıl") || asserted.includes("satış");

  if (saysRent === saysSale) return null;

  const wanted = recorded === "rent" ? "kiralık" : "satılık";
  const matches = recorded === "rent" ? saysRent : saysSale;

  return matches
    ? null
    : `Bu ilan ${wanted}, ${assertedValue} değil.`;
}

function specMismatch(
  spec: { numeric?: number; text?: string },
  assertedValue: string,
): string | null {
  if (spec.numeric !== undefined) {
    const asserted = parseAssertedNumber(assertedValue);
    return asserted !== null && asserted === spec.numeric
      ? null
      : `İlan bilgilerinde ${spec.numeric} yazıyor, ${assertedValue} değil.`;
  }

  if (spec.text !== undefined) {
    if (normalize(spec.text) === normalize(assertedValue)) return null;

    const mismatch = `İlan bilgilerinde ${spec.text} yazıyor, ${assertedValue} değil.`;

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
    // normalize(), not toLowerCase(): the default rule leaves "İ" as an i
    // with a combining dot, so "Çok İyi Okullar" and "çok iyi okullar" would
    // compare as different spans and the same problem would be recorded twice.
    const already = merged.some(
      (existing) =>
        existing.category === finding.category &&
        normalize(existing.excerpt) === normalize(finding.excerpt),
    );
    if (!already) merged.push(finding);
  }

  return merged;
}
