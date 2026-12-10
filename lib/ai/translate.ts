import "server-only";

import { numberDrift } from "@/lib/text/numbers";

import { renderTranslationInput, stripEnvelope } from "./assemble";
import { AiError, complete, MODELS } from "./client";
import { promptFacts, type ListingContext } from "./context";
import { loadPrompt } from "./prompts";
import type { Finding } from "./standards-schema";

export type TranslationResult =
  | { ok: true; text: string; modelId: string; findings: readonly Finding[] }
  | { ok: false; reason: "too_long" | "failed"; message: string };

/**
 * Render an output that has already passed the standard in Turkish, in
 * English, for a buyer or tenant in Turkey who does not read Turkish.
 *
 * Translating rather than generating again is the whole design. The Turkish
 * text has been verified claim by claim against the listing and reviewed
 * against the standard; an English text that says the same things inherits
 * both. Generating from the listing a second time would inherit nothing and
 * would need its own verifier, its own extractor and its own golden set —
 * which is the cost section 10 was describing when it put multilingual output
 * out of scope.
 *
 * So the one thing that can go wrong is the translation saying something the
 * source did not, and that is what is checked: by the reviewer, which reads
 * both texts, and by the numbers below, which need no model at all.
 */
export async function translateText(
  text: string,
  context: ListingContext,
  outputType: string,
  characterLimit: number,
): Promise<TranslationResult> {
  const cachedPrefix = loadPrompt("translate.md");
  const input = renderTranslationInput(
    promptFacts(context),
    outputType,
    text,
    characterLimit,
  );

  let translated: string;
  try {
    const response = await complete({
      model: MODELS.generation,
      promptId: "translate",
      cachedPrefix,
      input,
    });
    translated = stripEnvelope(response.text);
  } catch (error) {
    const aiError =
      error instanceof AiError
        ? error
        : new AiError("Unexpected translation failure", {
            userMessage: "Bu çıktı İngilizceye çevrilirken bir şeyler ters gitti.",
            retryable: false,
            cause: error,
          });

    console.error(`[ai] translation failed: ${aiError.message}`);
    return { ok: false, reason: "failed", message: aiError.userMessage };
  }

  if (translated.length === 0) {
    return {
      ok: false,
      reason: "failed",
      message: "Bu çıktı İngilizceye çevrilirken bir şeyler ters gitti.",
    };
  }

  if (translated.length > characterLimit) {
    return {
      ok: false,
      reason: "too_long",
      message:
        `İngilizce metin ${translated.length} karakter geldi; sınır ${characterLimit}.`,
    };
  }

  return {
    ok: true,
    text: translated,
    modelId: MODELS.generation,
    findings: translationNumberFindings(text, translated),
  };
}

/**
 * Figures the translation states that the source does not.
 *
 * Deterministic and modelless, for the same reason section 7.3 gives: telling
 * a model to keep the figures is not the same as checking that it did, and a
 * wrong figure is the one error in a translation that reads perfectly — "a
 * living room of 45 m²" is good English prose and nobody wrote the 45.
 *
 * A figure the translation dropped is recorded too, at `info`: an omission
 * does not mislead a buyer the way an invention does, and `info` does not
 * trigger a repair round (section 6.1).
 */
export function translationNumberFindings(
  source: string,
  translation: string,
): Finding[] {
  const drift = numberDrift(source, translation, {
    sourceLanguage: "tr",
    translationLanguage: "en",
  });

  const findings: Finding[] = [];

  for (const value of drift.added) {
    findings.push({
      category: "unverified_claim",
      severity: "block",
      excerpt: String(value),
      explanation:
        `İngilizce metin ${value} sayısını söylüyor; Türkçe kaynakta bu sayı ` +
        `yok. Çeviri sayı ekleyemez.`,
      suggestion: null,
    });
  }

  for (const value of drift.dropped) {
    findings.push({
      category: "unverified_claim",
      severity: "info",
      excerpt: String(value),
      explanation:
        `Türkçe kaynaktaki ${value} sayısı İngilizce metinde yok. ` +
        `Yanıltıcı değil ama eksik.`,
      suggestion: null,
    });
  }

  return findings;
}
