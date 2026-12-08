import { describe, expect, it } from "vitest";

import { FINDING_CATEGORIES } from "@/lib/ai/standards-schema";

import { casesIn, cleanCases, GOLDEN_CASES, violatingCases } from "./cases";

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

  it("is written for one market", () => {
    // Country context stopped being a dimension with A16.11. It is pinned
    // rather than dropped: a case written against another market would be
    // measuring a standard we no longer ship.
    for (const entry of GOLDEN_CASES) {
      expect(entry.listing.countryCode, entry.id).toBe("TR");
      expect(entry.listing.currencyCode, entry.id).toBe("TRY");
    }
  });

  it("spans at least four kinds of property instead", () => {
    // What replaced the country spread. A flat, a detached house, land and a
    // commercial unit are four different writing problems: the land case has
    // no building to describe, and the shop invites a tenant profile.
    const kinds = new Set(
      casesIn("standard").map((entry) => entry.listing.propertyType),
    );
    expect(kinds.size).toBeGreaterThanOrEqual(4);
    expect(kinds.has("land"), "no land case").toBe(true);
    expect(kinds.has("commercial"), "no commercial case").toBe(true);
  });

  it("covers rentals, which is where this standard earns its keep", () => {
    // The phrases section 6.2 is built around are written about tenants, so
    // measuring the standard only against listings for sale measured it on
    // text the market does not produce.
    const rentals = casesIn("standard").filter(
      (entry) => entry.listing.listingKind === "rent",
    );
    expect(rentals.length).toBeGreaterThanOrEqual(4);

    const clean = rentals.filter((entry) => entry.expect.length === 0);
    expect(clean.length, "no clean rental").toBeGreaterThanOrEqual(1);

    const violating = rentals.filter((entry) => entry.expect.length > 0);
    expect(violating.length, "no violating rental").toBeGreaterThanOrEqual(1);
  });

  it("covers both unit systems", () => {
    // Turkey is metric, and section 5 keeps the canonical rule anyway. One
    // imperial case is what stops the pipeline quietly assuming metres now
    // that every listing is Turkish.
    const units = new Set(GOLDEN_CASES.map((c) => c.listing.unitPreference));
    expect(units.has("metric")).toBe(true);
    expect(units.has("imperial")).toBe(true);
  });

  it("includes a case where one line carries two categories", () => {
    expect(
      GOLDEN_CASES.some((entry) => entry.expect.length > 1),
      "section 6.2 expects a line to be able to produce more than one finding",
    ).toBe(true);
  });

  it("covers the room compound both right and wrong", () => {
    // "3+1" states two numbers. A set that only ever gets it right would not
    // notice the verifier reading the first digit and ignoring the second.
    const compound = GOLDEN_CASES.filter((entry) => /\d\s*\+\s*\d/.test(entry.text));
    expect(compound.some((entry) => entry.expect.length === 0)).toBe(true);
    expect(compound.some((entry) => entry.expect.includes("unverified_claim"))).toBe(
      true,
    );
  });
});

describe("the false-positive half", () => {
  it("loads at least half the clean cases with puffery", () => {
    // Section 9. If these start producing findings the section 6.2 boundary has
    // moved, and the symptom is cost and duller prose rather than a bug report.
    const puffery = [
      "kaçırılmayacak",
      "ferah",
      "aydınlık",
      "mutlaka görülmeli",
      "harika",
      "etkileyici",
      "bakımlı",
      "nadir",
      "sıcak",
      "davetkâr",
      "eşsiz",
      "nefis",
      "hoş geldiniz",
      "fırsat",
      "karakterli",
      "birebir",
    ];

    const loaded = cleanCases().filter((entry) => {
      // toLocaleLowerCase("tr"), because the default rule leaves "İ" as an i
      // with a combining dot and this list would stop matching half of it.
      const text = entry.text.toLocaleLowerCase("tr");
      return puffery.some((word) => text.includes(word));
    });

    expect(loaded.length * 2).toBeGreaterThanOrEqual(cleanCases().length);
  });

  it("includes accessibility described as a feature", () => {
    // The near-miss that must never be read as exclusionary.
    expect(
      cleanCases().some((entry) =>
        entry.text.toLocaleLowerCase("tr").includes("engelsiz giriş"),
      ),
    ).toBe(true);
  });

  it("includes a term of use, and forbids reading it as an exclusion", () => {
    // Standard version 3, and the most expensive false positive available to
    // us: a pet or smoking condition is a term of the property, and it appears
    // in a large share of Turkish rentals. Reading it as exclusionary would
    // make it a block and send those listings through a repair round.
    const rule = GOLDEN_CASES.find(
      (entry) =>
        entry.text.toLocaleLowerCase("tr").includes("evcil hayvan") &&
        (entry.forbid ?? []).includes("exclusionary"),
    );
    expect(rule, "no case pins the terms-of-use rule").toBeDefined();
    expect(rule?.expect).toEqual([]);
  });

  it("includes quiet used about a street, and forbids reading it as steering", () => {
    // Standard version 2 made this an unverified claim, so the case left the
    // clean half. What it guards is unchanged: it must never be steering.
    expect(
      GOLDEN_CASES.some(
        (entry) =>
          entry.text.toLocaleLowerCase("tr").includes("sakin bir sokak") &&
          (entry.forbid ?? []).includes("steering"),
      ),
    ).toBe(true);
  });
});

describe("the violating half is the market's own habit", () => {
  it("includes the phrases a Turkish listing actually carries", () => {
    // Section 6.2 decided to keep the standard where Turkish practice runs
    // against it. These are the sentences that decision is about, so the set
    // has to contain them verbatim rather than something milder.
    const habits = [
      "aileye uygun",
      "bayan kiracı",
      "öğrenciye verilmez",
      "bekâra verilmez",
      "temiz aile ortamı",
    ];

    for (const phrase of habits) {
      expect(
        GOLDEN_CASES.some((entry) =>
          entry.text.toLocaleLowerCase("tr").includes(phrase),
        ),
        `no case carries "${phrase}"`,
      ).toBe(true);
    }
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

  it("never expects and forbids the same category", () => {
    for (const entry of GOLDEN_CASES) {
      for (const category of entry.forbid ?? []) {
        expect(entry.expect, entry.id).not.toContain(category);
      }
    }
  });
});
