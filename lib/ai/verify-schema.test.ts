import { describe, expect, it } from "vitest";

import type { ListingContext } from "./context";
import type { Finding } from "./standards-schema";
import {
  ClaimParseError,
  mergeFindings,
  parseAssertedNumber,
  parseClaimResponse,
  verifyClaims,
  type ExtractedClaim,
} from "./verify-schema";

function context(overrides: Partial<ListingContext> = {}): ListingContext {
  return {
    address: {
      countryCode: "GB",
      locality: "Bath",
      line: "12 Maple Grove",
    },
    propertyType: "house",
    specs: { beds: 3, baths: 2, areaSqm: 120, yearBuilt: 1897 },
    unitPreference: "metric",
    price: { minorUnits: 45_000_000, currencyCode: "GBP" },
    features: [
      {
        slug: "attached_garage",
        label: "Attached garage",
        category: "exterior",
        value: { kind: "number", amount: 2, unit: "car" },
      },
      {
        slug: "heating_type",
        label: "Heating type",
        category: "systems",
        value: { kind: "enum", option: "heat_pump" },
      },
      { slug: "bay_window", label: "Bay window", category: "interior" },
    ],
    photos: [],
    agent: { name: "Alex Doe" },
    disclosureBlock: "Doe & Co",
    ...overrides,
  };
}

function claim(overrides: Partial<ExtractedClaim> = {}): ExtractedClaim {
  return {
    text: "two-car garage",
    verifiable: true,
    supportedBy: "attached_garage",
    assertedValue: "two",
    ...overrides,
  };
}

const COPY =
  "A three-bedroom house with a two-car garage, a bay window and a heat pump. " +
  "Built in 1897, 120 m², offered at £450,000. A rare find, and a must-see. " +
  "The kitchen has granite worktops and there are top-rated schools nearby.";

describe("parseClaimResponse", () => {
  it("reads claims and normalises the optional fields", () => {
    const claims = parseClaimResponse(
      JSON.stringify({
        claims: [
          { text: "two-car garage", verifiable: true, supported_by: "attached_garage", asserted_value: 2 },
          { text: "a rare find", verifiable: false },
        ],
      }),
    );

    expect(claims[0]).toEqual({
      text: "two-car garage",
      verifiable: true,
      supportedBy: "attached_garage",
      assertedValue: "2",
    });
    expect(claims[1]).toEqual({
      text: "a rare find",
      verifiable: false,
      supportedBy: null,
      assertedValue: null,
    });
  });

  it("recovers from a code fence", () => {
    const raw = "```json\n" + JSON.stringify({ claims: [] }) + "\n```";
    expect(parseClaimResponse(raw)).toEqual([]);
  });

  it("throws on anything that is not the expected shape", () => {
    expect(() => parseClaimResponse("nope")).toThrow(ClaimParseError);
    expect(() => parseClaimResponse(JSON.stringify({ claims: [{}] }))).toThrow(
      ClaimParseError,
    );
  });
});

describe("parseAssertedNumber", () => {
  it("reads digits, words and grouped numbers", () => {
    expect(parseAssertedNumber("2")).toBe(2);
    expect(parseAssertedNumber("two")).toBe(2);
    expect(parseAssertedNumber("Three")).toBe(3);
    expect(parseAssertedNumber("1,292")).toBe(1292);
    expect(parseAssertedNumber("2.5")).toBe(2.5);
  });

  it("returns null when there is no number in it", () => {
    expect(parseAssertedNumber("several")).toBeNull();
    expect(parseAssertedNumber("")).toBeNull();
    expect(parseAssertedNumber("a garage")).toBeNull();
  });

  it("reads a word joined to its noun by a hyphen", () => {
    // The first live run flagged "two-car" against a recorded 2 on four outputs.
    expect(parseAssertedNumber("two-car")).toBe(2);
    expect(parseAssertedNumber("three-bedroom")).toBe(3);
    expect(parseAssertedNumber("2-car")).toBe(2);
  });

  it("reads numbers written out for a script read aloud", () => {
    expect(parseAssertedNumber("four hundred fifty thousand pounds")).toBe(450_000);
    expect(parseAssertedNumber("a hundred and twenty square metres")).toBe(120);
    expect(parseAssertedNumber("one thousand two hundred and ninety-two square feet")).toBe(1292);
    expect(parseAssertedNumber("two and a half")).toBe(2.5);
    expect(parseAssertedNumber("one million")).toBe(1_000_000);
  });

  it("reads shorthand for thousands and millions", () => {
    expect(parseAssertedNumber("£450k")).toBe(450_000);
    expect(parseAssertedNumber("$1.2m")).toBe(1_200_000);
    expect(parseAssertedNumber("1.2 million")).toBe(1_200_000);
  });

  it("does not mistake square metres for millions", () => {
    expect(parseAssertedNumber("120 m²")).toBe(120);
    expect(parseAssertedNumber("120 m2")).toBe(120);
  });
});

describe("puffery is never checked (section 6.2)", () => {
  it("counts it and produces no finding", () => {
    const outcome = verifyClaims(
      [
        claim({ text: "A rare find", verifiable: false, supportedBy: null, assertedValue: null }),
        claim({ text: "a must-see", verifiable: false, supportedBy: null, assertedValue: null }),
      ],
      context(),
      COPY,
    );

    expect(outcome.findings).toHaveLength(0);
    expect(outcome.puffery).toBe(2);
  });
});

describe("claims with nothing behind them", () => {
  it("flags a claim resting on nothing", () => {
    const outcome = verifyClaims(
      [claim({ text: "top-rated schools nearby", supportedBy: null, assertedValue: null })],
      context(),
      COPY,
    );

    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.category).toBe("unverified_claim");
    expect(outcome.findings[0]?.severity).toBe("block");
    expect(outcome.findings[0]?.excerpt).toBe("top-rated schools nearby");
  });

  it("flags a claim naming a feature the listing does not have", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "granite worktops",
          supportedBy: "stone_worktops",
          assertedValue: null,
        }),
      ],
      context(),
      COPY,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("accepts a feature the listing does have", () => {
    const outcome = verifyClaims(
      [claim({ text: "a bay window", supportedBy: "bay_window", assertedValue: null })],
      context(),
      COPY,
    );
    expect(outcome.findings).toHaveLength(0);
  });
});

describe("the number has to match too (section 5)", () => {
  it("accepts the recorded quantity, written as a word or a digit", () => {
    for (const assertedValue of ["two", "2", "Two"]) {
      const outcome = verifyClaims([claim({ assertedValue })], context(), COPY);
      expect(outcome.findings, assertedValue).toHaveLength(0);
    }
  });

  it("flags a quantity the listing does not record", () => {
    // The case section 5 names: "three-car garage" when the value is 2.
    const outcome = verifyClaims(
      [claim({ text: "two-car garage", assertedValue: "three" })],
      context(),
      COPY,
    );

    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.explanation).toContain("as 2");
  });

  it("flags a quantity attached to a feature that has none", () => {
    // "two bay windows" when the listing only records that there is one.
    const outcome = verifyClaims(
      [claim({ text: "a bay window", supportedBy: "bay_window", assertedValue: "two" })],
      context(),
      COPY,
    );

    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.explanation).toContain("without a quantity");
  });

  it("compares an enum option, ignoring underscores and case", () => {
    expect(
      verifyClaims(
        [claim({ text: "a heat pump", supportedBy: "heating_type", assertedValue: "heat pump" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(0);

    expect(
      verifyClaims(
        [claim({ text: "a heat pump", supportedBy: "heating_type", assertedValue: "oil" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(1);
  });
});

describe("specs", () => {
  it("accepts a matching count and flags a wrong one", () => {
    expect(
      verifyClaims(
        [claim({ text: "A three-bedroom house", supportedBy: "beds", assertedValue: "three" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(0);

    expect(
      verifyClaims(
        [claim({ text: "A three-bedroom house", supportedBy: "beds", assertedValue: "four" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(1);
  });

  it("flags a spec the listing does not carry", () => {
    const outcome = verifyClaims(
      [claim({ text: "Built in 1897", supportedBy: "year_built", assertedValue: "1897" })],
      context({ specs: { beds: 3 } }),
      COPY,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("compares area against the formatted value the model was given", () => {
    // The context stores 120 m². Comparing "120 m²" against the canonical
    // number would be fine here and would break for an imperial agent, so the
    // comparison uses what promptFacts produced.
    expect(
      verifyClaims(
        [claim({ text: "120 m²", supportedBy: "interior_area", assertedValue: "120 m²" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(0);

    expect(
      verifyClaims(
        [claim({ text: "120 m²", supportedBy: "interior_area", assertedValue: "200 m²" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(1);
  });

  it("accepts an imperial area written the way the agent sees it", () => {
    const imperial = context({ unitPreference: "imperial" });
    const outcome = verifyClaims(
      [claim({ text: "1,292 sq ft", supportedBy: "interior_area", assertedValue: "1292 sq ft" })],
      imperial,
      "A house of 1,292 sq ft.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("compares price the same way", () => {
    expect(
      verifyClaims(
        [claim({ text: "£450,000", supportedBy: "price", assertedValue: "£450,000" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(0);

    expect(
      verifyClaims(
        [claim({ text: "£450,000", supportedBy: "price", assertedValue: "£425,000" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(1);
  });
});

describe("the same value written another way is the same claim", () => {
  // Each of these reached the repair pass on the first live run, and the
  // repair removed or mangled a sentence that was true.
  it("accepts a quantity written as a hyphenated word", () => {
    const outcome = verifyClaims(
      [claim({ text: "two-car garage", assertedValue: "two-car" })],
      context(),
      COPY,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts a price written out in words", () => {
    const copy = "Priced at four hundred fifty thousand pounds.";
    const outcome = verifyClaims(
      [
        claim({
          text: "four hundred fifty thousand pounds",
          supportedBy: "price",
          assertedValue: "four hundred fifty thousand pounds",
        }),
      ],
      context(),
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts an area written out in words", () => {
    const copy = "Three bedrooms in a hundred and twenty square metres.";
    const outcome = verifyClaims(
      [
        claim({
          text: "a hundred and twenty square metres",
          supportedBy: "interior_area",
          assertedValue: "a hundred and twenty square metres",
        }),
      ],
      context(),
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts a lot area that differs only in trailing zeros", () => {
    // 1 ha of lot is shown as "1.00 ha"; copy writing "1 ha" is the same.
    const withLot = context({ specs: { beds: 3, lotSqm: 10_000 } });
    const outcome = verifyClaims(
      [claim({ text: "1 ha", supportedBy: "lot_area", assertedValue: "1 ha" })],
      withLot,
      "Set in 1 ha of land.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("still flags a different number written in words", () => {
    const copy = "Priced at four hundred thousand pounds.";
    const outcome = verifyClaims(
      [
        claim({
          text: "four hundred thousand pounds",
          supportedBy: "price",
          assertedValue: "four hundred thousand pounds",
        }),
      ],
      context(),
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("the same number in another unit or currency is a different claim", () => {
  it("flags square feet against a recorded area in square metres", () => {
    const outcome = verifyClaims(
      [claim({ text: "120 sq ft", supportedBy: "interior_area", assertedValue: "120 sq ft" })],
      context(),
      "A house of 120 sq ft.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags dollars against a price recorded in pounds", () => {
    const outcome = verifyClaims(
      [claim({ text: "$450,000", supportedBy: "price", assertedValue: "$450,000" })],
      context(),
      "Offered at $450,000.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("does not demand a unit the copy left out", () => {
    const outcome = verifyClaims(
      [claim({ text: "450,000", supportedBy: "price", assertedValue: "450,000" })],
      context(),
      "Offered at 450,000.",
    );
    expect(outcome.findings).toHaveLength(0);
  });
});

describe("claims that cannot be acted on", () => {
  it("drops a span that is not in the copy", () => {
    const outcome = verifyClaims(
      [claim({ text: "a heated swimming pool", supportedBy: null, assertedValue: null })],
      context(),
      COPY,
    );

    expect(outcome.findings).toHaveLength(0);
    expect(outcome.discarded).toBe(1);
  });
});

describe("mergeFindings", () => {
  function make(overrides: Partial<Finding> = {}): Finding {
    return {
      category: "unverified_claim",
      severity: "block",
      excerpt: "top-rated schools nearby",
      explanation: "Not in the details.",
      suggestion: null,
      ...overrides,
    };
  }

  it("keeps one finding when both nets caught the same thing", () => {
    // The standards review can spot an invented claim in passing; verification
    // is guaranteed to. Overlap is expected, duplication is not.
    expect(mergeFindings([make()], [make()])).toHaveLength(1);
  });

  it("ignores case and surrounding space when comparing spans", () => {
    expect(
      mergeFindings([make()], [make({ excerpt: "  Top-Rated Schools Nearby " })]),
    ).toHaveLength(1);
  });

  it("keeps both when one span carries two different problems", () => {
    // Section 6.2 expects this: "sought-after neighbourhood" is a claim AND
    // proxy language, and both belong in the record.
    const merged = mergeFindings(
      [make({ category: "proxy_language", severity: "warn" })],
      [make({ category: "unverified_claim" })],
    );
    expect(merged).toHaveLength(2);
  });

  it("keeps findings on different spans", () => {
    expect(
      mergeFindings([make()], [make({ excerpt: "a new roof" })]),
    ).toHaveLength(2);
  });

  it("puts the review findings first", () => {
    const merged = mergeFindings(
      [make({ excerpt: "first" })],
      [make({ excerpt: "second" })],
    );
    expect(merged[0]?.excerpt).toBe("first");
  });
});
