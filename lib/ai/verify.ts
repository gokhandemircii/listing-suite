import "server-only";

import { renderFactsBody } from "./assemble";
import { AiError, complete, MODELS } from "./client";
import { promptFacts, type ListingContext } from "./context";
import { loadPrompt } from "./prompts";
import {
  ClaimParseError,
  parseClaimResponse,
  verifyClaims,
  type VerificationOutcome,
} from "./verify-schema";

export type VerificationResult =
  | { ok: true; outcome: VerificationOutcome; modelId: string }
  | { ok: false; message: string };

const MAX_ATTEMPTS = 2;

/**
 * K2, section 7.3. This step cannot be skipped and cannot be turned off.
 *
 * Extraction is the only part a model does: it reads the copy and says which
 * detail each claim rests on. Whether that detail exists, and whether the
 * number matches, is decided in /lib/ai/verify-schema.ts with no model
 * involved — which is what makes K2 a constraint rather than an instruction.
 *
 * Runs on the cheap model (section 3): high volume, low complexity, and the
 * judgement that would justify a larger one has been moved out of it.
 */
export async function verifyAgainstListing(
  text: string,
  context: ListingContext,
): Promise<VerificationResult> {
  const cachedPrefix = loadPrompt("claim-extraction.md");

  // The feature list reaches the extractor with its slugs, because a claim has
  // to name the slug it rests on for the comparison to be exact.
  const facts = promptFacts(context);
  const slugs = context.features
    .map((feature) => `- ${feature.slug} — ${feature.label}`)
    .join("\n");

  const baseInput = [
    "PROPERTY DETAILS",
    renderFactsBody(facts),
    slugs.length > 0
      ? ["FEATURE SLUGS — use these exact strings in supported_by.", slugs].join("\n")
      : "FEATURE SLUGS\nNone. Every feature claim rests on nothing.",
    ["COPY", "---", text, "---"].join("\n"),
  ].join("\n\n");

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const input =
      attempt === 1
        ? baseInput
        : `${baseInput}\n\nYour previous reply could not be read as JSON. Return the JSON object only, with no other text.`;

    let raw: string;
    try {
      const response = await complete({
        model: MODELS.extraction,
        promptId: "claim-extraction",
        cachedPrefix,
        input,
        // Extraction is mechanical. Thinking buys nothing here and the volume
        // is the highest of any call in the pipeline.
        thinking: false,
        effort: "low",
      });
      raw = response.text;
    } catch (error) {
      const aiError =
        error instanceof AiError
          ? error
          : new AiError("Unexpected claim extraction failure", {
              userMessage: "Bu çıktı denetlenirken bir şeyler ters gitti.",
              retryable: false,
              cause: error,
            });

      console.error(`[ai] claim extraction failed: ${aiError.message}`);
      return { ok: false, message: aiError.userMessage };
    }

    try {
      const claims = parseClaimResponse(raw);
      const outcome = verifyClaims(claims, context, text);

      if (outcome.discarded > 0) {
        console.warn(
          `[ai] claim extraction returned ${outcome.discarded} span(s) not present ` +
            `in the copy; they cannot be repaired against and were dropped.`,
        );
      }

      return { ok: true, outcome, modelId: MODELS.extraction };
    } catch (error) {
      if (!(error instanceof ClaimParseError) || attempt === MAX_ATTEMPTS) {
        console.error(
          `[ai] claim extraction returned unreadable output: ${
            error instanceof Error ? error.message : "unknown"
          }`,
        );
        return { ok: false, message: "Bu çıktı denetlenirken bir şeyler ters gitti." };
      }
    }
  }

  return { ok: false, message: "Bu çıktı denetlenirken bir şeyler ters gitti." };
}
