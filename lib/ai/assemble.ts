/**
 * What goes into a prompt, and what comes out the other side.
 *
 * Pure module, so both halves are testable without an API key: the facts a
 * model is shown, and the assembly of the finished text around what it wrote.
 */

import { COUNTRIES } from "@/lib/geo/countries";
import { PROPERTY_TYPE_LABELS } from "@/lib/listings/form";

import type { ListingContext, PromptFacts } from "./context";
import type { Finding } from "./standards-schema";
import {
  systemLines,
  withSystemLines,
  type OutputLanguage,
} from "./system-lines";

export { systemLines, withSystemLines } from "./system-lines";
export type { OutputLanguage } from "./system-lines";

const SEPARATOR = "\n\n";

/**
 * The envelope that copy handed to the model sits in.
 *
 * It used to be a line of three hyphens, and that was a mistake with teeth: a
 * social caption separates its own variants with exactly that line, so the
 * frame was indistinguishable from content. repair.md and translate.md both
 * tell the model to preserve the shape of what it was given — and it did,
 * handing back the word COPY and the fences as part of the listing. A repaired
 * description came back beginning with a line reading "COPY".
 *
 * These markers cannot occur in copy, so an echo is detectable and stripping
 * it is safe.
 */
const COPY_OPEN = "=== BEGIN COPY ===";
const COPY_CLOSE = "=== END COPY ===";

/** Copy for the model to work on, framed so the frame reads as a frame. */
function enveloped(label: string, text: string): string {
  return [label, COPY_OPEN, text, COPY_CLOSE].join("\n");
}

function isEnvelopeLine(value: string): boolean {
  const line = value.trim();
  return (
    line === "" ||
    line === "---" ||
    line === "COPY" ||
    line === "COPY TO REVIEW" ||
    line === COPY_OPEN ||
    line === COPY_CLOSE
  );
}

/**
 * The model's answer with any echoed envelope taken off.
 *
 * Belt as well as braces: the prompts say the frame is not part of the text,
 * but an instruction is not a guarantee and this one failed on a live run. A
 * stray leading or trailing lone "---" goes too, because that is what the old
 * frame looked like and no output of ours opens or closes with one — a caption
 * set puts that line only BETWEEN its variants.
 */
export function stripEnvelope(answer: string): string {
  let text = answer.trim();

  const open = text.indexOf(COPY_OPEN);
  if (open !== -1) text = text.slice(open + COPY_OPEN.length);

  const close = text.indexOf(COPY_CLOSE);
  if (close !== -1) text = text.slice(0, close);

  const lines = text.split(/\r?\n/);
  while (lines.length > 0 && isEnvelopeLine(lines[0]!)) lines.shift();
  while (lines.length > 0 && isEnvelopeLine(lines[lines.length - 1]!)) lines.pop();

  return lines.join("\n").trim();
}

function countryName(code: string): string {
  return COUNTRIES.find((country) => country.code === code)?.name ?? code;
}

function line(label: string, value: string | number | undefined): string | null {
  if (value === undefined || value === "") return null;
  return `${label}: ${value}`;
}

/**
 * The variable half of the request (section 3): everything below the cache
 * breakpoint. Rendered as labelled lines rather than JSON because the feature
 * list needs to read as a closed set, and "the complete list" says that more
 * plainly than an array does.
 */
export function renderFacts(facts: PromptFacts, characterLimit: number): string {
  return [
    `Maximum length: ${characterLimit} characters, including spaces.`,
    renderFactsBody(facts),
  ].join(SEPARATOR);
}

/**
 * The property itself, with no instruction attached. Generation prepends a
 * length limit; a standards review prepends nothing, because it is judging
 * copy rather than asking for any.
 */
export function renderFactsBody(facts: PromptFacts): string {
  const sections: string[] = [
    [
      "PROPERTY",
      // First line of the first block, because it changes what every other
      // line means: the same figure is an asking price or a month's rent
      // depending on it, and the copy has to say which.
      line(
        "Listing kind",
        facts.listingKind === "rent" ? "To let (kiralık)" : "For sale (satılık)",
      ),
      line("Type", PROPERTY_TYPE_LABELS[facts.propertyType]),
      line("Address", facts.address.line),
      line("City or town", facts.address.locality),
      line("Region", facts.address.adminArea),
      line("Postal code", facts.address.postalCode),
      line("Country", countryName(facts.address.countryCode)),
    ]
      .filter((entry): entry is string => entry !== null)
      .join("\n"),
  ];

  const specs = [
    line("Bedrooms", facts.specs.beds),
    line("Bathrooms", facts.specs.baths),
    line("Rooms", facts.specs.rooms),
    line("Interior area", facts.specs.interiorArea),
    line("Lot size", facts.specs.lotArea),
    line("Year built", facts.specs.yearBuilt),
    line(facts.listingKind === "rent" ? "Monthly rent" : "Price", facts.price),
    // Aidat. Absent when none was recorded, and absence here is the whole
    // mechanism: a line that is not in this block is a thing the copy may not
    // say (K2), so an unrecorded service charge produces text that is silent
    // about one rather than text that says there is none.
    line("Monthly service charge", facts.monthlyDues),
    // Depozito, on the same terms: a line that is not here is a thing the
    // copy may not say, so a rental with no recorded deposit produces text
    // that is silent about one rather than text that says none is wanted.
    line("Deposit", facts.deposit),
  ].filter((entry): entry is string => entry !== null);

  sections.push(
    specs.length > 0
      ? ["SPECIFICATION", ...specs].join("\n")
      : "SPECIFICATION\nNone recorded.",
  );

  // The closed-set framing is the point. A feature that is not on this list
  // does not exist for this description (K2).
  sections.push(
    facts.features.length > 0
      ? [
          "FEATURES — this is the complete list. The property has nothing else.",
          ...facts.features.map((feature) => `- ${feature}`),
        ].join("\n")
      : "FEATURES — this is the complete list. The property has nothing else.\nNone recorded.",
  );

  if (facts.photoRooms.length > 0) {
    sections.push(
      [
        "ROOMS THAT HAVE BEEN PHOTOGRAPHED",
        ...facts.photoRooms.map((room) => `- ${room}`),
      ].join("\n"),
    );
  }

  return sections.join(SEPARATOR);
}

/**
 * The variable half of a standards review.
 *
 * The country is context for reading the language and nothing more — the
 * standard says so, and it sits here rather than in the cached prefix because
 * it varies per request (section 3). The property details come along so the
 * reviewer can tell a claim the listing supports from one it invented, which
 * is the `unverified_claim` category.
 */
export function renderReviewInput(
  facts: PromptFacts,
  countryCode: string,
  text: string,
): string {
  return [
    `COUNTRY CONTEXT: ${countryName(countryCode)} (${countryCode}). ` +
      `Read the language with this market in mind. It does not change the standard.`,
    [
      "PROPERTY DETAILS — the closed set the copy is allowed to draw on.",
      renderFactsBody(facts),
    ].join("\n\n"),
    enveloped("COPY TO REVIEW", text),
  ].join(SEPARATOR);
}

/**
 * The variable half of a repair round (section 6.1).
 *
 * The findings are numbered and quoted exactly as they were recorded, because
 * the repair prompt asks for those spans and nothing else to change. The
 * property details come along so a fix can swap in a fact rather than invent
 * one — the failure mode that turns a repair into a fresh violation.
 */
export function renderRepairInput(
  facts: PromptFacts,
  findings: readonly Finding[],
  text: string,
  characterLimit: number,
  /**
   * The language the copy is in, when it is not the product's own.
   *
   * repair.md is written in Turkish and its examples are Turkish, which is
   * correct — it is an instruction to the model, not output. But a model
   * reading Turkish instructions about English copy will quietly hand back
   * Turkish, and a repaired output that changed language is worse than the
   * finding it fixed. Said here rather than in the prompt because it varies
   * per request and so belongs below the cache breakpoint (section 3).
   */
  language: "tr" | "en" = "tr",
): string {
  const problems = findings.map((finding, index) => {
    const lines = [`${index + 1}. "${finding.excerpt}" — ${finding.explanation}`];
    if (finding.suggestion) {
      lines.push(`   Suggested replacement: ${finding.suggestion}`);
    }
    return lines.join("\n");
  });

  return [
    [
      `Maximum length: ${characterLimit} characters, including spaces.`,
      language === "en"
        ? "The copy below is in ENGLISH. Return it in English. Do not " +
          "translate it, and do not answer in Turkish."
        : null,
    ]
      .filter((line) => line !== null)
      .join("\n"),
    [
      "PROPERTY DETAILS — the closed set any replacement may draw on.",
      renderFactsBody(facts),
    ].join("\n\n"),
    ["PROBLEMS — fix exactly these and nothing else.", ...problems].join("\n"),
    enveloped("COPY", text),
  ].join(SEPARATOR);
}

/**
 * The variable half of a translation.
 *
 * The property details come along, but for the opposite reason to everywhere
 * else: not so the model can draw on them, but so it can recognise a Turkish
 * term it is rendering — "aidat" against a service charge figure — without
 * reaching for anything that is not already in the source text.
 *
 * The output type is named because the parsed shapes differ: a reel script
 * carries SHOT:/SAY: keys the parser reads, and a translator that helpfully
 * rendered them as "ÇEKİM"/"SÖZ" would produce a file nothing can read.
 */
export function renderTranslationInput(
  facts: PromptFacts,
  outputType: string,
  text: string,
  characterLimit: number,
): string {
  return [
    `OUTPUT TYPE: ${outputType}. Maximum length: ${characterLimit} characters, ` +
      `including spaces.`,
    [
      "PROPERTY DETAILS — context for reading the source. NOT material to add.",
      renderFactsBody(facts),
    ].join("\n\n"),
    enveloped("TURKISH SOURCE — translate exactly this.", text),
  ].join(SEPARATOR);
}

/**
 * The variable half of a review of a translation.
 *
 * The reviewer is given the Turkish source as well, because for a translation
 * the K2 question changes shape. The Turkish text was already verified claim
 * by claim against the listing (section 7.3), so anything the English says
 * that the Turkish also says is verified by that; what has never been checked
 * is whatever the English added. The source is the reference, and it is a
 * tighter one than the listing — it is already a subset of it.
 */
export function renderTranslationReviewInput(
  facts: PromptFacts,
  countryCode: string,
  source: string,
  translation: string,
): string {
  return [
    `COUNTRY CONTEXT: ${countryName(countryCode)} (${countryCode}). The property ` +
      `is in this market; the copy is in English for a buyer who does not read ` +
      `Turkish. This does not change the standard.`,
    [
      "PROPERTY DETAILS — the closed set the copy is allowed to draw on.",
      renderFactsBody(facts),
    ].join("\n\n"),
    enveloped(
      "TURKISH SOURCE — already reviewed and verified. The English must not " +
        "say anything this does not.",
      source,
    ),
    enveloped("COPY TO REVIEW", translation),
  ].join(SEPARATOR);
}

/**
 * The two lines the system owns.
 *
 * K6: a listing whose photos were virtually staged by a third party carries a
 * standard notice. K7: the disclosure block is printed verbatim underneath.
 * Neither is written by a model — a model that rewrites a licence number
 * produces a wrong licence number, and a staging notice a model paraphrased
 * would stop being a standard notice.
 */
export function outputSuffix(
  context: ListingContext,
  language: OutputLanguage = "tr",
): string {
  return systemLines({
    disclosureBlock: context.disclosureBlock,
    anyVirtuallyStaged: context.photos.some((photo) => photo.isVirtuallyStaged),
    language,
  });
}

/**
 * How many characters the description itself may use.
 *
 * The limit a portal enforces applies to the field as published, and the
 * suffix is published in that same field — so the model's budget is the limit
 * minus what the system is going to add. Asking for the full limit and then
 * appending to it produces copy that is over length every single time.
 */
export function bodyCharacterBudget(
  context: ListingContext,
  characterLimit: number,
  language: OutputLanguage = "tr",
): number {
  const suffix = outputSuffix(context, language);
  return characterLimit - suffix.length - SEPARATOR.length;
}

export function assembleListingOutput(
  body: string,
  context: ListingContext,
  language: OutputLanguage = "tr",
): string {
  return withSystemLines(body, outputSuffix(context, language));
}
