import { describe, expect, it } from "vitest";

import { isToneSlug, TONES, toneInstruction } from "./tone";

describe("tones", () => {
  it("gives every tone a unique slug and a label", () => {
    const slugs = new Set(TONES.map((tone) => tone.slug));
    expect(slugs.size).toBe(TONES.length);
    for (const tone of TONES) {
      expect(tone.label.length, tone.slug).toBeGreaterThan(0);
    }
  });

  it("adds nothing at all for the ordinary register", () => {
    // The default has to be byte-identical to no tone, or every ordinary
    // generation carries an instruction nobody asked for.
    expect(toneInstruction("default")).toBe("");
  });

  it("gives every other tone something to say", () => {
    for (const tone of TONES.filter((entry) => entry.slug !== "default")) {
      expect(tone.instruction.length, tone.slug).toBeGreaterThan(20);
    }
  });

  it("never invites a tone to describe the occupant (section 6.2)", () => {
    // A register may change how the house is described. It may not start
    // describing who should live in it, and the instruction must not read as
    // permission to.
    const forbidden = ["aile", "kiracı", "öğrenci", "çift", "profesyonel"];
    for (const tone of TONES) {
      const folded = tone.instruction.toLocaleLowerCase("tr");
      for (const word of forbidden) {
        if (!folded.includes(word)) continue;
        // The one permitted mention is a prohibition — "kimin yaşayacağına
        // dair tek kelime etmeden" — so the sentence must also carry the
        // refusal.
        expect(folded, `${tone.slug} mentions ${word}`).toContain("etmeden");
      }
    }
  });

  it("recognises its own slugs and nothing else", () => {
    expect(isToneSlug("warm")).toBe(true);
    expect(isToneSlug("shouty")).toBe(false);
  });
});
