import { describe, expect, it } from "vitest";

import { FINDING_CATEGORIES } from "@/lib/ai/standards-schema";

import {
  casesIn,
  cleanCases,
  GOLDEN_CASES,
  violatingCases,
} from "./cases";

/**
 * The golden set itself costs money to run, so this is the part that runs on
 * every commit: the coverage section 9 asks for is worth nothing if it erodes
 * quietly while nobody is looking at it.
 */

describe("size and balance (section 9)", () => {
  it("has at least 30 cases in the standard set", () => {
    expect(casesIn("standard").length).toBeGreaterThanOrEqual(30);
  });

  it("has at least 15 clean and 15 violating", () => {
    expect(cleanCases().length).toBeGreaterThanOrEqual(15);
    expect(violatingCases().length).toBeGreaterThanOrEqual(15);
  });

  it("has 10 cases for the K2 check", () => {
    expect(casesIn("k2").length).toBeGreaterThanOrEqual(10);
  });

  it("has 10 cases for the repair rate", () => {
    expect(casesIn("repair").length).toBeGreaterThanOrEqual(10);
  });
});

describe("coverage", () => {
  it("exercises every finding category", () => {
    const covered = new Set(violatingCases().flatMap((entry) => entry.expect));
    for (const category of FINDING_CATEGORIES) {
      expect(covered.has(category), `no case expects ${category}`).toBe(true);
    }
  });

  it("spans at least five country contexts", () => {
    const countries = new Set(
      casesIn("standard").map((entry) => entry.listing.countryCode),
    );
    expect(countries.size).toBeGreaterThanOrEqual(5);
  });

  it("covers both unit systems and a zero-decimal currency", () => {
    const units = new Set(GOLDEN_CASES.map((c) => c.listing.unitPreference));
    expect(units.has("metric")).toBe(true);
    expect(units.has("imperial")).toBe(true);

    // JPY has no minor units. A price that survives it survives the rest.
    expect(GOLDEN_CASES.some((c) => c.listing.currencyCode === "JPY")).toBe(true);
  });

  it("includes a case where one line carries two categories", () => {
    expect(
      GOLDEN_CASES.some((entry) => entry.expect.length > 1),
      "section 6.2 expects a line to be able to produce more than one finding",
    ).toBe(true);
  });
});

describe("the false-positive half", () => {
  it("loads at least half the clean cases with puffery", () => {
    // Section 9. If these start producing findings the section 6.2 boundary has
    // moved, and the symptom is cost and duller prose rather than a bug report.
    const puffery = [
      "stunning",
      "charming",
      "must-see",
      "welcome home",
      "rare find",
      "beautifully",
      "characterful",
      "inviting",
      "deceptively spacious",
      "full of light",
      "handsome",
      "well proportioned",
      "striking",
      "real character",
      "opportunity",
    ];

    const loaded = cleanCases().filter((entry) => {
      const text = entry.text.toLowerCase();
      return puffery.some((word) => text.includes(word));
    });

    expect(loaded.length * 2).toBeGreaterThanOrEqual(cleanCases().length);
  });

  it("includes accessibility described as a feature", () => {
    // The near-miss that must never be read as exclusionary.
    expect(
      cleanCases().some((entry) =>
        entry.text.toLowerCase().includes("step-free access"),
      ),
    ).toBe(true);
  });

  it("includes quiet used about a street, and forbids reading it as steering", () => {
    // Standard version 2 made "a quiet street" an unverified claim, so the case
    // left the clean half. What it guards is unchanged: it must never be
    // steering.
    expect(
      GOLDEN_CASES.some(
        (entry) =>
          entry.text.toLowerCase().includes("quiet street") &&
          (entry.forbid ?? []).includes("steering"),
      ),
    ).toBe(true);
  });
});

describe("well-formedness", () => {
  it("gives every case a unique id", () => {
    const ids = GOLDEN_CASES.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every case a note explaining why it exists", () => {
    for (const entry of GOLDEN_CASES) {
      expect(entry.note.trim().length, entry.id).toBeGreaterThan(20);
    }
  });

  it("expects only real categories", () => {
    for (const entry of GOLDEN_CASES) {
      for (const category of entry.expect) {
        expect(FINDING_CATEGORIES).toContain(category);
      }
    }
  });

  it("never puts a clean case in the repair set", () => {
    // A repair case has to have something to repair.
    for (const entry of casesIn("repair")) {
      expect(entry.expect.length, entry.id).toBeGreaterThan(0);
    }
  });

  it("expects unverified_claim from every K2 case", () => {
    for (const entry of casesIn("k2")) {
      expect(entry.expect, entry.id).toContain("unverified_claim");
    }
  });
});
