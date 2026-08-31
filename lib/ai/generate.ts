import "server-only";

import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  assembleListingOutput,
  bodyCharacterBudget,
  renderFacts,
} from "./assemble";
import { AiError, complete, MODELS } from "./client";
import { promptFacts, type ListingContext } from "./context";

/**
 * Prompts live as files under /lib/ai/prompts and are never inline strings
 * (section 4). Read once and held: the bytes above the cache breakpoint have
 * to be identical on every call or the prompt cache never hits (section 3).
 *
 * next.config.ts traces this directory into the deployment, so the file is
 * there in production as well as in dev.
 */
const PROMPT_DIRECTORY = join(process.cwd(), "lib", "ai", "prompts");

const promptCache = new Map<string, string>();

function prompt(relativePath: string): string {
  const cached = promptCache.get(relativePath);
  if (cached !== undefined) return cached;

  const text = readFileSync(join(PROMPT_DIRECTORY, relativePath), "utf8");
  promptCache.set(relativePath, text);
  return text;
}

/**
 * A description with no room to say anything is not worth generating. If the
 * budget is under this, the disclosure block is eating the field and the agent
 * needs to know that rather than receive one sentence.
 */
const MINIMUM_BODY_BUDGET = 200;

/** Section 7.2: over-length output is regenerated, never trimmed. */
const MAX_ATTEMPTS = 3;

export type DescriptionResult =
  | {
      ok: true;
      /** What the model wrote. */
      body: string;
      /** Body plus the notices the system owns — this is what gets published. */
      output: string;
      characterCount: number;
      attempts: number;
      modelId: string;
    }
  | {
      ok: false;
      reason: "no_room" | "too_long" | "failed";
      message: string;
    };

export async function generateListingDescription(
  context: ListingContext,
  characterLimit: number,
): Promise<DescriptionResult> {
  const budget = bodyCharacterBudget(context, characterLimit);

  if (budget < MINIMUM_BODY_BUDGET) {
    return {
      ok: false,
      reason: "no_room",
      message:
        `Your disclosure block leaves only ${Math.max(budget, 0)} characters for the ` +
        `description. Raise the length limit for this listing, or shorten the block.`,
    };
  }

  const facts = promptFacts(context);
  const cachedPrefix = prompt("generation/listing-description.md");

  let lastLength = 0;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // The retry note is variable, so it belongs below the cache breakpoint
    // with the rest of the listing data — never appended to the prefix.
    const input =
      attempt === 1
        ? renderFacts(facts, budget)
        : `${renderFacts(facts, budget)}\n\nYour previous attempt was ${lastLength} characters, ` +
          `which is over the limit of ${budget}. Write a shorter description that says less, ` +
          `rather than the same description with the ends clipped.`;

    let text: string;
    try {
      const response = await complete({
        model: MODELS.generation,
        promptId: "generation/listing-description",
        cachedPrefix,
        input,
      });
      text = response.text.trim();
    } catch (error) {
      const aiError =
        error instanceof AiError
          ? error
          : new AiError("Unexpected generation failure", {
              userMessage: "Something went wrong generating this description.",
              retryable: false,
              cause: error,
            });

      console.error(`[ai] listing_description failed: ${aiError.message}`);
      return { ok: false, reason: "failed", message: aiError.userMessage };
    }

    if (text.length <= budget) {
      return {
        ok: true,
        body: text,
        output: assembleListingOutput(text, context),
        characterCount: assembleListingOutput(text, context).length,
        attempts: attempt,
        modelId: MODELS.generation,
      };
    }

    lastLength = text.length;
  }

  // Trimming here would produce a sentence that stops mid-word and a claim
  // that lost its qualifier. Better to say so.
  return {
    ok: false,
    reason: "too_long",
    message:
      `We could not get this under ${characterLimit} characters after ${MAX_ATTEMPTS} tries. ` +
      `Raise the limit for this listing and generate again.`,
  };
}
