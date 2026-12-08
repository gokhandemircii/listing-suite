import { describe, expect, it } from "vitest";

import { TEXT_OUTPUT_TYPES, OUTPUT_SPECS, type TextOutputType } from "./outputs";
import { writeFromTemplate } from "./template-writer";
import type { PromptFacts } from "./context";

function facts(overrides: Partial<PromptFacts> = {}): PromptFacts {
  return {
    address: {
      countryCode: "TR",
      adminArea: "İstanbul",
      locality: "Kadıköy",
      postalCode: "34710",
      line: "Caferağa Mah., Moda Cad. No: 148, Daire 7",
    },
    propertyType: "apartment",
    listingKind: "sale",
    specs: {
      beds: 3,
      baths: 2,
      rooms: 4,
      interiorArea: "135 m²",
      yearBuilt: 2016,
    },
    price: "₺8.750.000",
    features: ["Asansör", "Balkon (2 adet; güney)", "Ebeveyn banyosu"],
    photoRooms: ["Salon", "Mutfak"],
    hasVirtuallyStagedPhotos: false,
    agent: { name: "Elif Yılmaz" },
    ...overrides,
  };
}

const ROOMY = 100_000;

describe("every output type has a template", () => {
  it("writes something for each of them", () => {
    for (const type of TEXT_OUTPUT_TYPES) {
      const body = writeFromTemplate(type, facts(), ROOMY);
      expect(body.length, type).toBeGreaterThan(20);
    }
  });

  it("produces text the real parser can read", () => {
    // The point of matching the model's shape: one parser, two writers.
    for (const type of TEXT_OUTPUT_TYPES) {
      const body = writeFromTemplate(type, facts(), ROOMY);
      expect(() => OUTPUT_SPECS[type].parse(body), type).not.toThrow();
      expect(OUTPUT_SPECS[type].parse(body), type).not.toBeNull();
    }
  });
});

describe("it only says what the listing says", () => {
  /** Everything this writer is allowed to have said, lowercased. */
  function vocabulary(f: PromptFacts): string {
    return [
      f.address.locality,
      f.address.adminArea ?? "",
      ...f.features,
      f.price ?? "",
      f.specs.interiorArea ?? "",
    ]
      .join(" ")
      .toLocaleLowerCase("tr");
  }

  it("names no place, feature or price it was not given", () => {
    const f = facts();
    const vocab = vocabulary(f);
    for (const type of TEXT_OUTPUT_TYPES) {
      const body = writeFromTemplate(type, f, ROOMY).toLocaleLowerCase("tr");
      // The two things copy invents most often, and the two the verifier
      // spends the most effort catching in generated text.
      expect(body, type).not.toContain("metro");
      expect(body, type).not.toContain("okul");
      // A feature that was never listed must not appear.
      expect(vocab).not.toContain("havuz");
      expect(body, type).not.toContain("havuz");
    }
  });

  it("leaves out a spec the listing does not record", () => {
    const thin = facts({
      specs: { beds: 2 },
      price: undefined,
      features: [],
      photoRooms: [],
    });
    for (const type of TEXT_OUTPUT_TYPES) {
      const body = writeFromTemplate(type, thin, ROOMY);
      expect(body, type).not.toContain("undefined");
      expect(body, type).not.toContain("m²");
      // No stranded separator where a missing value used to be.
      expect(body, type).not.toMatch(/·\s*·/);
      expect(body, type).not.toMatch(/,\s*,/);
      expect(body, type).not.toMatch(/:\s*\./);
    }
  });
});

describe("it describes the property, not the reader", () => {
  it("never reaches for an occupant or the neighbours", () => {
    const body = TEXT_OUTPUT_TYPES.map((t) => writeFromTemplate(t, facts(), ROOMY))
      .join("\n")
      .toLocaleLowerCase("tr");

    // Satisfied by construction — there is no sentence in this file that
    // could produce one — and asserted anyway, because the day someone adds
    // a warmer template is the day it stops being true.
    for (const phrase of [
      "aileye uygun",
      "aile için",
      "yeni evli",
      "öğrenci",
      "bekâr",
      "profesyonel",
      "komşu",
      "güvenli mahalle",
      "seçkin",
      "nezih",
      "prestijli",
    ]) {
      expect(body, phrase).not.toContain(phrase);
    }
  });
});

describe("Turkish suffixes are left to the model", () => {
  it("never inflects a place name", () => {
    // Section 8: the ending depends on the vowels and final consonant of the
    // word before it, and on pronunciation for a foreign name. Code cannot
    // know it, so every value sits after a colon or a comma instead.
    const f = facts({
      address: {
        countryCode: "TR",
        adminArea: "İstanbul",
        locality: "Bath",
        line: "12 Maple Grove",
      },
    });
    for (const type of TEXT_OUTPUT_TYPES) {
      const body = writeFromTemplate(type, f, ROOMY);
      expect(body, type).toContain("Bath");
      expect(body, type).not.toMatch(/Bath['’]/);
      expect(body, type).not.toMatch(/İstanbul['’]/);
    }
  });
});

describe("the character budget is a budget", () => {
  it("comes in under a tight limit, cut at a sentence end", () => {
    for (const type of TEXT_OUTPUT_TYPES) {
      const body = writeFromTemplate(type, facts(), 80);
      expect(body.length, type).toBeLessThanOrEqual(80);
      expect(body, type).not.toMatch(/\s$/);
    }
  });

  it("is not trimmed when it already fits", () => {
    const type: TextOutputType = "short_description";
    const whole = writeFromTemplate(type, facts(), ROOMY);
    expect(writeFromTemplate(type, facts(), whole.length)).toBe(whole);
  });
});
