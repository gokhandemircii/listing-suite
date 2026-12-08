import { describe, expect, it } from "vitest";

import {
  VIRTUALLY_STAGED_NOTICE,
  VIRTUALLY_STAGED_NOTICE_EN,
} from "@/lib/photos/sets";

import { bodyCharacterBudget, outputSuffix } from "./assemble";
import type { ListingContext } from "./context";
import { systemLines, withSystemLines } from "./system-lines";

const DISCLOSURE = "Doe & Co Estate Agents\nLicence 12345\nMember of The Property Ombudsman";

function context(staged: boolean): ListingContext {
  return {
    address: { countryCode: "GB", locality: "Bath", line: "12 Maple Grove" },
    propertyType: "house",
    listingKind: "sale",
    specs: {},
    unitPreference: "metric",
    features: [],
    photos: [{ isVirtuallyStaged: staged }],
    agent: { name: "Alex Doe" },
    disclosureBlock: DISCLOSURE,
  };
}

describe("the lines the system adds (K6, K7)", () => {
  it("carries the disclosure block verbatim", () => {
    expect(systemLines({ disclosureBlock: DISCLOSURE, anyVirtuallyStaged: false })).toBe(
      DISCLOSURE,
    );
  });

  it("puts the staging notice first when a photo was staged", () => {
    const lines = systemLines({ disclosureBlock: DISCLOSURE, anyVirtuallyStaged: true });
    expect(lines.startsWith(VIRTUALLY_STAGED_NOTICE)).toBe(true);
    expect(lines.endsWith(DISCLOSURE)).toBe(true);
  });

  it("is the same whether built from a context or from its ingredients", () => {
    // The output screen builds it without a context; generation builds it with
    // one. If they ever differed, what the agent copies would not be what was
    // budgeted for.
    for (const staged of [true, false]) {
      expect(outputSuffix(context(staged))).toBe(
        systemLines({ disclosureBlock: DISCLOSURE, anyVirtuallyStaged: staged }),
      );
    }
  });

  it("keeps a body written to budget inside the portal's limit once published", () => {
    for (const staged of [true, false]) {
      const limit = 1000;
      const budget = bodyCharacterBudget(context(staged), limit);
      const body = "x".repeat(budget);
      expect(withSystemLines(body, outputSuffix(context(staged))).length).toBeLessThanOrEqual(
        limit,
      );
    }
  });

  it("adds nothing when there is nothing to add", () => {
    expect(withSystemLines("  Body.  ", "")).toBe("Body.");
  });

  it("states the staging notice in the language of the copy above it", () => {
    const en = systemLines({
      disclosureBlock: DISCLOSURE,
      anyVirtuallyStaged: true,
      language: "en",
    });

    expect(en.startsWith(VIRTUALLY_STAGED_NOTICE_EN)).toBe(true);
    expect(en).not.toContain(VIRTUALLY_STAGED_NOTICE);
  });

  it("prints the disclosure block verbatim under English copy too", () => {
    // K7: a trade name and a licence number are what the agent entered. A
    // translated licence number is a wrong licence number.
    for (const language of ["tr", "en"] as const) {
      expect(
        systemLines({
          disclosureBlock: DISCLOSURE,
          anyVirtuallyStaged: true,
          language,
        }).endsWith(DISCLOSURE),
      ).toBe(true);
    }
  });

  it("budgets an English body for the English notice", () => {
    const limit = 1000;
    const budget = bodyCharacterBudget(context(true), limit, "en");
    const body = "x".repeat(budget);

    expect(
      withSystemLines(body, outputSuffix(context(true), "en")).length,
    ).toBeLessThanOrEqual(limit);
  });

  it("leaves the Turkish path untouched when no language is given", () => {
    for (const staged of [true, false]) {
      expect(outputSuffix(context(staged))).toBe(
        outputSuffix(context(staged), "tr"),
      );
      expect(bodyCharacterBudget(context(staged), 1000)).toBe(
        bodyCharacterBudget(context(staged), 1000, "tr"),
      );
    }
  });
});
