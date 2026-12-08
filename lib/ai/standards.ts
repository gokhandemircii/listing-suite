import "server-only";

import type { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";

import {
  renderReviewInput,
  renderTranslationReviewInput,
} from "./assemble";
import { AiError, complete, MODELS } from "./client";
import { promptFacts, type ListingContext } from "./context";
import { loadPrompt } from "./prompts";
import {
  STANDARD_PROMPT_PATH,
  STANDARD_VERSION,
  TRANSLATION_REVIEW_PROMPT_PATH,
} from "./standard-version";
import {
  parseReviewResponse,
  ReviewParseError,
  type AssetType,
  type ReviewOutcome,
} from "./standards-schema";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export type StandardsReviewResult =
  | {
      ok: true;
      outcome: ReviewOutcome;
      modelId: string;
      standardVersion: string;
    }
  | { ok: false; message: string };

/**
 * A reply that is not JSON is worth one more try — models occasionally narrate
 * despite being told not to, and a second attempt costs less than losing the
 * review. Beyond that it is a prompt problem, not luck.
 */
const MAX_ATTEMPTS = 2;

/**
 * Runs the writing standard over a piece of copy (section 6.2).
 *
 * This is a separate pass, never folded into the generation call. Section 6.1
 * is explicit about why: a review embedded in the generation prompt leaves no
 * record and cannot be measured, and the whole point of this layer is that
 * every round leaves a row.
 *
 * Quality critical — MODELS.review, not the cheap model (section 3).
 */
export async function reviewAgainstStandard(
  text: string,
  context: ListingContext,
  /**
   * The Turkish original, when `text` is an English rendering of it.
   *
   * Passing it switches the reviewer to the translation addendum: same
   * standard, same categories, same severities, but `unverified_claim` is
   * measured against the source rather than against the listing — the source
   * having already been measured against the listing. Left out, nothing about
   * the Turkish path changes.
   */
  translatedFrom?: string,
): Promise<StandardsReviewResult> {
  // Appended ABOVE the cache breakpoint, as a fixed suffix of a fixed prefix
  // (section 3). Two stable prefixes, one per path, each cached in its own
  // right; nothing variable is added here.
  const cachedPrefix =
    translatedFrom === undefined
      ? loadPrompt(STANDARD_PROMPT_PATH)
      : `${loadPrompt(STANDARD_PROMPT_PATH)}\n\n${loadPrompt(TRANSLATION_REVIEW_PROMPT_PATH)}`;

  const facts = promptFacts(context);
  const baseInput =
    translatedFrom === undefined
      ? renderReviewInput(facts, context.address.countryCode, text)
      : renderTranslationReviewInput(
          facts,
          context.address.countryCode,
          translatedFrom,
          text,
        );

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // The nudge is variable, so it goes below the cache breakpoint with the
    // rest of the request (section 3).
    const input =
      attempt === 1
        ? baseInput
        : `${baseInput}\n\nYour previous reply could not be read as JSON. Return the JSON object only, with no other text.`;

    let raw: string;
    try {
      const response = await complete({
        model: MODELS.review,
        promptId: "standard",
        cachedPrefix,
        input,
      });
      raw = response.text;
    } catch (error) {
      const aiError =
        error instanceof AiError
          ? error
          : new AiError("Unexpected review failure", {
              userMessage: "Bu çıktı denetlenirken bir şeyler ters gitti.",
              retryable: false,
              cause: error,
            });

      console.error(`[ai] standards review failed: ${aiError.message}`);
      return { ok: false, message: aiError.userMessage };
    }

    try {
      const outcome = parseReviewResponse(raw, text);

      if (outcome.discarded > 0) {
        // Not fatal — the findings that survived are still worth acting on —
        // but a climbing number here means the standard is producing findings
        // that cannot be matched back to the text.
        console.warn(
          `[ai] standards review discarded ${outcome.discarded} finding(s): ` +
            `unknown category or an excerpt not present in the reviewed text.`,
        );
      }

      return {
        ok: true,
        outcome,
        modelId: MODELS.review,
        standardVersion: STANDARD_VERSION,
      };
    } catch (error) {
      if (!(error instanceof ReviewParseError) || attempt === MAX_ATTEMPTS) {
        console.error(
          `[ai] standards review returned unreadable output: ${
            error instanceof Error ? error.message : "unknown"
          }`,
        );
        return { ok: false, message: "Bu çıktı denetlenirken bir şeyler ters gitti." };
      }
    }
  }

  return { ok: false, message: "Bu çıktı denetlenirken bir şeyler ters gitti." };
}

export type RecordedReview = {
  listingId: string;
  assetType: AssetType;
  /** 0 is the first generation, 1 and 2 are repair rounds (section 6.1). */
  round: number;
  inputText: string;
  outcome: ReviewOutcome;
  countryCode: string;
  modelId: string;
  standardVersion: string;
  /**
   * The language of the reviewed text. Null is not a default so much as a
   * record of absence: rows written before the column existed never knew,
   * and writing 'tr' into them would be a guess stored as evidence (K4).
   */
  language: "tr" | "en" | null;
};

/**
 * Writes the review and its findings, and returns the review id — which is
 * what an `assets` row needs to exist at all (K11).
 *
 * One round trip on purpose: the database function writes both or neither.
 * Two separate inserts could leave a review recorded as clean with its
 * findings missing, and on an append-only table there is no UPDATE to correct
 * that with (K4).
 */
export async function recordReview(
  supabase: ServerClient,
  review: RecordedReview,
): Promise<string | null> {
  const findings: Json = review.outcome.findings.map((finding) => ({
    category: finding.category,
    severity: finding.severity,
    excerpt: finding.excerpt,
    explanation: finding.explanation,
    suggestion: finding.suggestion,
  }));

  const { data, error } = await supabase.rpc("record_standards_review", {
    p_listing_id: review.listingId,
    p_asset_type: review.assetType,
    p_round: review.round,
    p_input_text: review.inputText,
    p_status: review.outcome.status,
    p_country_code: review.countryCode,
    p_standard_version: review.standardVersion,
    p_model_id: review.modelId,
    p_findings: findings,
    // Omitted rather than sent as null: the generated signature makes a
    // defaulted argument optional, and the default is null anyway.
    p_language: review.language ?? undefined,
  });

  if (error) {
    console.error(`[ai] could not record standards review: ${error.message}`);
    return null;
  }

  return data;
}
