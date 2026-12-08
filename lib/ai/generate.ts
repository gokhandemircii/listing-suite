import "server-only";

import { bodyCharacterBudget, renderFacts } from "./assemble";
import { AiError, complete, MODELS } from "./client";
import { promptFacts, type ListingContext } from "./context";
import { OUTPUT_SPECS, type TextOutputType } from "./outputs";
import { loadPrompt } from "./prompts";
import { toneInstruction, type ToneSlug } from "./tone";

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
  /**
   * A register for a second attempt. It joins the input block, never the
   * cached prefix: a variable line above the breakpoint misses the cache on
   * every call (section 3). It adds no facts and relaxes no rule — the
   * verifier and the standard run on the result exactly as before.
   */
  tone: ToneSlug = "default",
): Promise<GenerationResult> {
  const budget = bodyCharacterBudget(context, characterLimit);

  if (budget < MINIMUM_BODY_BUDGET) {
    return {
      ok: false,
      reason: "no_room",
      // No suffix on the label (section 8): "İlan metni için" works for every
      // output name, "İlan metnine" would need the code to know how each one
      // is inflected.
      message:
        `Zorunlu bilgi bloğunuz, ${OUTPUT_SPECS[type].label} için yalnızca ` +
        `${Math.max(budget, 0)} karakter bırakıyor. Uzunluk sınırını yükseltin ya da ` +
        `bloğu kısaltın.`,
    };
  }

  const facts = promptFacts(context);
  const cachedPrefix = `${loadPrompt(HOUSE_STYLE)}\n\n${loadPrompt(
    OUTPUT_SPECS[type].promptFile,
  )}`;

  const toneLine = toneInstruction(tone);
  const withTone = (text: string) =>
    toneLine === "" ? text : text + "\n\n" + toneLine;

  let lastLength = 0;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // The retry note is variable, so it belongs below the cache breakpoint
    // with the rest of the listing data — never appended to the prefix.
    const input =
      attempt === 1
        ? withTone(renderFacts(facts, budget))
        : `${withTone(renderFacts(facts, budget))}\n\nYour previous attempt was ${lastLength} characters, ` +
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
              userMessage: "Bu çıktı üretilirken bir şeyler ters gitti.",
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
      `${OUTPUT_SPECS[type].label} ${MAX_ATTEMPTS} denemede ${characterLimit} ` +
      `karakterin altına indirilemedi. Sınırı yükseltip tekrar üretin.`,
  };
}
