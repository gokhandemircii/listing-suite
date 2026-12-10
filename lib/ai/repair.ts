import "server-only";

import { renderRepairInput, stripEnvelope } from "./assemble";
import { AiError, complete, MODELS } from "./client";
import { promptFacts, type ListingContext } from "./context";
import { loadPrompt } from "./prompts";
import type { Finding } from "./standards-schema";

export type RepairResult =
  | { ok: true; text: string; modelId: string }
  | { ok: false; reason: "too_long" | "failed"; message: string };

/**
 * One repair round.
 *
 * Runs on the generation model, not the review one — this is writing, and the
 * reviewer's job was finished when it produced the findings.
 *
 * The prompt is aggressively narrow on purpose. A model handed copy and a list
 * of problems will happily rewrite the lot, and every sentence it touches
 * unnecessarily has to be reviewed again; a repair that turns into a rewrite
 * makes the next round's findings unrelated to this one's.
 */
export async function repairText(
  text: string,
  findings: readonly Finding[],
  context: ListingContext,
  characterLimit: number,
  language: "tr" | "en" = "tr",
): Promise<RepairResult> {
  if (findings.length === 0) {
    // Nothing to fix. Returning the text unchanged keeps the caller simple and
    // costs nothing, rather than making an API call to confirm it.
    return { ok: true, text, modelId: MODELS.generation };
  }

  const cachedPrefix = loadPrompt("repair.md");
  const input = renderRepairInput(
    promptFacts(context),
    findings,
    text,
    characterLimit,
    language,
  );

  let repaired: string;
  try {
    const response = await complete({
      model: MODELS.generation,
      promptId: "repair",
      cachedPrefix,
      input,
    });
    // The copy was handed over inside a frame, and repair.md asks for the
    // shape it was given back — which once meant the frame as well.
    repaired = stripEnvelope(response.text);
  } catch (error) {
    const aiError =
      error instanceof AiError
        ? error
        : new AiError("Unexpected repair failure", {
            userMessage: "Bu çıktı düzeltilirken bir şeyler ters gitti.",
            retryable: false,
            cause: error,
          });

    console.error(`[ai] repair failed: ${aiError.message}`);
    return { ok: false, reason: "failed", message: aiError.userMessage };
  }

  if (repaired.length === 0) {
    return {
      ok: false,
      reason: "failed",
      message: "Bu çıktı düzeltilirken bir şeyler ters gitti.",
    };
  }

  // A repair that grew past the limit is not usable, and trimming it here
  // would cut a sentence in half (section 7.2). The caller decides whether to
  // spend another round or stop.
  if (repaired.length > characterLimit) {
    return {
      ok: false,
      reason: "too_long",
      message:
        `Düzeltilmiş metin ${repaired.length} karakter geldi; sınır ${characterLimit}.`,
    };
  }

  return { ok: true, text: repaired, modelId: MODELS.generation };
}
