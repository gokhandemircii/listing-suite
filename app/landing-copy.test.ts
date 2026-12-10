import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { TEXT_OUTPUT_TYPES } from "@/lib/ai/outputs";

/**
 * The shop window has to agree with the product.
 *
 * The landing page states a number of outputs and then lists them, and the
 * two drifted apart twice: once when the count was written for seven, and
 * again when the WhatsApp message was added and the prose said nine while the
 * list on screen showed eight. A visitor counts the list — that is what a
 * list is for — so the mismatch is read as carelessness about the claim, not
 * as a typo.
 *
 * Nothing here checks style. It checks that a number the page asserts is the
 * number the code produces.
 */
const PAGE = readFileSync("app/page.tsx", "utf8");

/** The flyer is an output too; it is a PDF rather than a text. */
const OUTPUT_COUNT = TEXT_OUTPUT_TYPES.length + 1;

const COUNT_WORDS: Readonly<Record<number, string>> = {
  7: "yedi",
  8: "sekiz",
  9: "dokuz",
  10: "on",
};

function outputsList(): string[] {
  const block = PAGE.match(/const OUTPUTS = \[([\s\S]*?)\n\];/);
  if (!block) throw new Error("OUTPUTS list not found in app/page.tsx");
  return [...block[1]!.matchAll(/"([^"]+)"/g)].map((match) => match[1]!);
}

describe("the landing page's claims about the outputs", () => {
  it("lists exactly as many outputs as the product produces", () => {
    expect(outputsList()).toHaveLength(OUTPUT_COUNT);
  });

  it("spells the same number in the prose", () => {
    const word = COUNT_WORDS[OUTPUT_COUNT];
    expect(word, `no Turkish word recorded for ${OUTPUT_COUNT}`).toBeDefined();
    expect(PAGE).toContain(word!);
  });

  it("does not still say an older, smaller number", () => {
    for (const [count, word] of Object.entries(COUNT_WORDS)) {
      if (Number(count) === OUTPUT_COUNT) continue;
      // "sekiz metin çıktısı" is correct and deliberate: the flyer is not a
      // text output. Only a bare claim about the outputs is a leftover.
      expect(PAGE).not.toContain(`${word} çıktı`);
    }
  });
});
