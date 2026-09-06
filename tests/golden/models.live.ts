import { beforeAll, describe, expect, it } from "vitest";

import { MODELS } from "@/lib/ai/client";

/**
 * Do the model IDs in section 3 actually exist? (A16.6)
 *
 * Runs under `npm run test:golden`, and sorts before the golden set so a wrong
 * ID fails in a second rather than after thirty generation calls. Listing
 * models is not a generation call, so this costs effectively nothing — worth
 * running on its own whenever the model table changes:
 *
 *   npx vitest run --config vitest.golden.config.mts tests/golden/models.live.ts
 *
 * A16.6 is open because `claude-haiku-4-5-20251001` was written from the docs
 * and never confirmed against the API. A dated snapshot and an undated alias
 * can both be real, so the only way to settle it is to ask.
 */

const KEY = () => process.env.ANTHROPIC_API_KEY;

beforeAll(() => {
  if (!KEY()) {
    throw new Error(
      "Set ANTHROPIC_API_KEY in .env.local. This check asks the API which " +
        "models exist; it makes no generation call.",
    );
  }
});

async function listModelIds(): Promise<string[]> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ apiKey: KEY() });

  const ids: string[] = [];
  for await (const model of client.models.list({ limit: 100 })) {
    ids.push(model.id);
  }
  return ids;
}

describe("the model table in section 3", () => {
  it("names models that exist", async () => {
    const available = await listModelIds();

    // Printed either way: when one is wrong, the right name is usually sitting
    // in this list and the fix is a one-line edit to MODELS.
    console.warn(`[models] available:\n  ${available.join("\n  ")}`);

    const missing = Object.entries(MODELS).filter(
      ([, id]) => !available.includes(id),
    );

    expect(
      missing,
      missing.length === 0
        ? ""
        : `These are in MODELS but not in the account's model list: ${missing
            .map(([job, id]) => `${job} = ${id}`)
            .join(", ")}. Fix lib/ai/client.ts and section 3, then close A16.6.`,
    ).toEqual([]);
  }, 60_000);

  it("uses the review model for review, not the cheap one", () => {
    // Section 3 says quality critical, do not downgrade to save money. Worth a
    // test because it is exactly the line someone edits on a bad billing day.
    expect(MODELS.review).toBe(MODELS.generation);
    expect(MODELS.review).not.toBe(MODELS.extraction);
  });
});
