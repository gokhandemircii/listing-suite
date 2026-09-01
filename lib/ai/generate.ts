import "server-only";

import { bodyCharacterBudget, renderFacts } from "./assemble";
import { AiError, complete, MODELS } from "./client";
import { promptFacts, type ListingContext } from "./context";
import { OUTPUT_SPECS, type TextOutputType } from "./outputs";
import { loadPrompt } from "./prompts";

/**
 * Rules every output shares, in one file rather than copied into six.
 *
 * It sits at the top of the cached prefix, with the type's own instructions
 * underneath. Both halves are frozen, so the whole prefix is (section 3); each
 * type gets its own cache entry, which is what caching is for.
 */
const HOUSE_STYLE = "generation/house-style.md";

/**
 * An output with no room to say anything is not worth generating. Below this,
 * the disclosure block is eating the field and the agent needs to know that
 * rather than receive one sentence.
 */
const MINIMUM_BODY_BUDGET = 120;

/** Section 7.2: over-length output is regenerated, never trimmed. */
const MAX_ATTEMPTS = 3;

export type GenerationResult =
  | { ok: true; body: string; attempts: number; modelId: string }
  | { ok: false; reason: "no_room" | "too_long" | "failed"; message: string };

/**
 * Round 0 for any text output.
 *
 * The budget is the published limit minus what the system appends underneath —
 * the disclosure block and, where photographs were staged, the notice (K6, K7).
 * Asking for the full limit and then appending to it is over length every time.
 */
export async function generateOutputBody(
  type: TextOutputType,
  context: ListingContext,
  characterLimit: number,
): Promise<GenerationResult> {
  const budget = bodyCharacterBudget(context, characterLimit);

  if (budget < MINIMUM_BODY_BUDGET) {
    return {
      ok: false,
      reason: "no_room",
      message:
        `Your disclosure block leaves only ${Math.max(budget, 0)} characters for ` +
        `the ${OUTPUT_SPECS[type].label.toLowerCase()}. Raise the length limit, or ` +
        `shorten the block.`,
    };
  }

  const facts = promptFacts(context);
  const cachedPrefix = `${loadPrompt(HOUSE_STYLE)}\n\n${loadPrompt(
    OUTPUT_SPECS[type].promptFile,
  )}`;

  let lastLength = 0;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // The retry note is variable, so it belongs below the cache breakpoint
    // with the rest of the listing data — never appended to the prefix.
    const input =
      attempt === 1
        ? renderFacts(facts, budget)
        : `${renderFacts(facts, budget)}\n\nYour previous attempt was ${lastLength} characters, ` +
          `which is over the limit of ${budget}. Write a shorter one that says less, ` +
          `rather than the same one with the ends clipped.`;

    let text: string;
    try {
      const response = await complete({
        model: MODELS.generation,
        promptId: `generation/${type}`,
        cachedPrefix,
        input,
      });
      text = response.text.trim();
    } catch (error) {
      const aiError =
        error instanceof AiError
          ? error
          : new AiError("Unexpected generation failure", {
              userMessage: "Something went wrong generating this output.",
              retryable: false,
              cause: error,
            });

      console.error(`[ai] ${type} failed: ${aiError.message}`);
      return { ok: false, reason: "failed", message: aiError.userMessage };
    }

    if (text.length <= budget) {
      return { ok: true, body: text, attempts: attempt, modelId: MODELS.generation };
    }

    lastLength = text.length;
  }

  // Trimming here would produce a sentence that stops mid-word and a claim that
  // lost its qualifier. Better to say so.
  return {
    ok: false,
    reason: "too_long",
    message:
      `We could not get the ${OUTPUT_SPECS[type].label.toLowerCase()} under ` +
      `${characterLimit} characters after ${MAX_ATTEMPTS} tries. Raise the limit ` +
      `and generate again.`,
  };
}
