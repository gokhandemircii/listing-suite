import { describe, expect, it } from "vitest";

import type { ListingContext } from "./context";
import type { Finding } from "./standards-schema";
import {
  ClaimParseError,
  mergeFindings,
  parseAssertedNumber,
  parseClaimResponse,
  verifyClaims,
  yearRangeOf,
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
    qualifier: null,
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
      qualifier: null,
    });
    expect(claims[1]).toEqual({
      text: "a rare find",
      verifiable: false,
      supportedBy: null,
      assertedValue: null,
      qualifier: null,
    });
  });

  it("reads the qualifier kind, and anything unfamiliar as other", () => {
    const claims = parseClaimResponse(
      JSON.stringify({
        claims: [
          { text: "to the rear", verifiable: true, supported_by: "private_garden", qualifier: "position" },
          { text: "enclosed", verifiable: true, supported_by: "private_garden", qualifier: "fencing" },
          { text: "a garden", verifiable: true, supported_by: "private_garden", qualifier: null },
        ],
      }),
    );
    expect(claims.map((c) => c.qualifier)).toEqual(["position", "other", null]);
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

describe("additions to a feature are checked against its qualifiers", () => {
  const GARDEN_COPY =
    "A south-facing garden to the rear, an enclosed patio and hardwood floors throughout.";

  const withQualifiers = context({
    features: [
      {
        slug: "private_garden",
        label: "Private garden / yard",
        category: "exterior",
        qualifiers: { position: "rear", orientation: "south" },
      },
      { slug: "patio", label: "Patio", category: "exterior" },
      { slug: "hardwood_floors", label: "Hardwood floors", category: "interior" },
      {
        slug: "aspect",
        label: "Aspect",
        category: "exterior",
        value: { kind: "enum", option: "south_west" },
      },
    ],
  });

  const addition = (overrides: Partial<ExtractedClaim>) =>
    claim({ supportedBy: "private_garden", assertedValue: null, ...overrides });

  it("accepts a position and orientation the agent recorded", () => {
    const outcome = verifyClaims(
      [
        addition({ text: "to the rear", qualifier: "position", assertedValue: "to the rear" }),
        addition({ text: "south-facing", qualifier: "orientation", assertedValue: "south-facing" }),
      ],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("flags a position that contradicts the recorded one", () => {
    const outcome = verifyClaims(
      [addition({ text: "garden", qualifier: "position", assertedValue: "at the front" })],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.explanation).toContain("at the rear");
  });

  it("flags an addition the agent did not record", () => {
    // The first live run's case: hardwood floors "throughout", never entered.
    const outcome = verifyClaims(
      [
        claim({
          text: "throughout",
          supportedBy: "hardwood_floors",
          assertedValue: "throughout",
          qualifier: "extent",
        }),
      ],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.explanation).toBe(
      "The listing does not record how far it extends for Hardwood floors.",
    );
  });

  it("always flags an addition no qualifier can record", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "an enclosed patio",
          supportedBy: "patio",
          assertedValue: "enclosed",
          qualifier: "other",
        }),
      ],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags an addition to a feature the listing does not have", () => {
    const outcome = verifyClaims(
      [claim({ text: "to the rear", supportedBy: "decking", qualifier: "position" })],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags words that name no option it can check", () => {
    const outcome = verifyClaims(
      [addition({ text: "garden", qualifier: "orientation", assertedValue: "sunny" })],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("compass and wrapped enum options", () => {
  const aspect = context({
    features: [
      {
        slug: "aspect",
        label: "Aspect",
        category: "exterior",
        value: { kind: "enum", option: "south_west" },
      },
      {
        slug: "glazing",
        label: "Glazing",
        category: "systems",
        value: { kind: "enum", option: "double" },
      },
      {
        slug: "heating_type",
        label: "Heating type",
        category: "systems",
        value: { kind: "enum", option: "heat_pump" },
      },
    ],
  });
  const copy = "South-west facing, double-glazed, with an air source heat pump.";

  it("accepts a compass point written as copy writes it", () => {
    for (const assertedValue of ["south-west facing", "southwest", "South-West"]) {
      const outcome = verifyClaims(
        [claim({ text: "South-west facing", supportedBy: "aspect", assertedValue })],
        aspect,
        copy,
      );
      expect(outcome.findings, assertedValue).toHaveLength(0);
    }
  });

  it("never takes a neighbouring point for the recorded one", () => {
    const outcome = verifyClaims(
      [claim({ text: "South-west facing", supportedBy: "aspect", assertedValue: "south" })],
      aspect,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("accepts an option wrapped in filler words", () => {
    const outcome = verifyClaims(
      [claim({ text: "double-glazed", supportedBy: "glazing", assertedValue: "double-glazed" })],
      aspect,
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("flags an option with more in it than was recorded", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "air source heat pump",
          supportedBy: "heating_type",
          assertedValue: "air source heat pump",
        }),
      ],
      aspect,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("a qualifier stated without its kind", () => {
  // The extractor sometimes returns "south-facing" as the asserted value on a
  // garden and leaves the qualifier kind out. The words still decide.
  const placed = context({
    features: [
      {
        slug: "private_garden",
        label: "Private garden / yard",
        category: "exterior",
        qualifiers: { position: "rear", orientation: "south" },
      },
      { slug: "bay_window", label: "Bay window", category: "interior" },
    ],
  });
  const copy = "A south-facing rear garden and a bay window at the front.";

  it("accepts it when it matches what was recorded", () => {
    // The first live run with qualifiers repaired this sentence out of the copy.
    for (const assertedValue of ["south-facing", "south-facing rear", "rear"]) {
      const outcome = verifyClaims(
        [claim({ text: "south-facing rear garden", supportedBy: "private_garden", assertedValue })],
        placed,
        copy,
      );
      expect(outcome.findings, assertedValue).toHaveLength(0);
    }
  });

  it("flags it when it contradicts what was recorded", () => {
    const outcome = verifyClaims(
      [claim({ text: "south-facing rear garden", supportedBy: "private_garden", assertedValue: "north-facing" })],
      placed,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags it on a feature that records none", () => {
    const outcome = verifyClaims(
      [claim({ text: "a bay window at the front", supportedBy: "bay_window", assertedValue: "at the front" })],
      placed,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.explanation).toBe(
      "The listing does not record where it is for Bay window.",
    );
  });
});

describe("a bare qualifier span the extractor did not attach", () => {
  // The second live run with qualifiers: "sits at the rear" and "stands at the
  // side" came back resting on nothing, and the repair removed two true facts.
  const placed = context({
    features: [
      {
        slug: "private_garden",
        label: "Private garden / yard",
        category: "exterior",
        qualifiers: { position: "rear", orientation: "south" },
      },
      {
        slug: "detached_garage",
        label: "Detached garage",
        category: "exterior",
        value: { kind: "number", amount: 2, unit: "car" },
        qualifiers: { position: "side" },
      },
      { slug: "patio", label: "Patio", category: "exterior" },
      { slug: "underfloor_heating", label: "Underfloor heating", category: "interior" },
      {
        slug: "hardwood_floors",
        label: "Hardwood floors",
        category: "interior",
        qualifiers: { extent: "partial" },
      },
    ],
  });

  const bare = (text: string) =>
    claim({ text, supportedBy: null, assertedValue: null, qualifier: null });

  it("is supported when its clause names a feature that records exactly that", () => {
    const copy =
      "Outside, a private garden sits at the rear, and a detached two-car garage " +
      "stands at the side. Hardwood floors feature in some of the rooms.";
    const outcome = verifyClaims(
      [bare("sits at the rear"), bare("stands at the side"), bare("in some of the rooms")],
      placed,
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("stays flagged when its clause names a feature that records something else", () => {
    // The garden is recorded at the rear. Putting it at the side is wrong even
    // though something else on the listing is at the side.
    const copy = "A private garden at the side and a detached garage at the rear.";
    const outcome = verifyClaims([bare("at the side")], placed, copy);
    expect(outcome.findings).toHaveLength(1);
  });

  it("stays flagged when its clause names a feature that records nothing", () => {
    const copy = "A patio at the side, and a detached garage.";
    const outcome = verifyClaims([bare("at the side")], placed, copy);
    expect(outcome.findings).toHaveLength(1);
  });

  it("stays flagged when the span says more than a qualifier", () => {
    const copy = "A detached garage stands at the side with electric doors.";
    const outcome = verifyClaims(
      [bare("stands at the side with electric doors")],
      placed,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("stays flagged when the extent was never recorded", () => {
    // The first live run's miss: heating "runs through the property".
    const copy = "Underfloor heating runs through the property.";
    const outcome = verifyClaims([bare("runs through the property")], placed, copy);
    expect(outcome.findings).toHaveLength(1);
  });

  it("stays flagged when its clause names no feature at all", () => {
    const copy = "It faces south.";
    const outcome = verifyClaims([bare("faces south")], placed, copy);
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("the address is the listing's own", () => {
  const addressed = context({
    address: {
      countryCode: "GB",
      locality: "Bristol",
      postalCode: "BS6 5LP",
      line: "14 Ashgrove Road",
    },
  });
  const copy = "Arrange a viewing at 14 Ashgrove Road, Bristol, BS6 5LP.";

  it("accepts a postcode the extractor left unattached", () => {
    // The second live run with qualifiers repaired the agent's own postcode away.
    const outcome = verifyClaims(
      [claim({ text: "BS6 5LP", supportedBy: null, assertedValue: null })],
      addressed,
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts part of the recorded address", () => {
    const outcome = verifyClaims(
      [claim({ text: "Ashgrove Road", supportedBy: "address_line", assertedValue: "Ashgrove Road" })],
      addressed,
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("flags a different postcode that shares a digit with the right one", () => {
    const outcome = verifyClaims(
      [claim({ text: "BS6 5LP", supportedBy: "postal_code", assertedValue: "BS6 1AA" })],
      addressed,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags a postcode when the listing records none", () => {
    const outcome = verifyClaims(
      [claim({ text: "BS6 5LP", supportedBy: "postal_code", assertedValue: "BS6 5LP" })],
      context(),
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("periods, decades and centuries are years", () => {
  // The final golden run under standard v2 flagged "Victorian" on a house
  // built in 1897, consistently. The word is the build year, said another way.
  const built = (yearBuilt: number) =>
    context({ specs: { beds: 3, baths: 2, areaSqm: 120, yearBuilt } });

  it("reads the ranges", () => {
    expect(yearRangeOf("Victorian")).toEqual([1837, 1901]);
    expect(yearRangeOf("a 1930s house")).toEqual([1930, 1939]);
    expect(yearRangeOf("19th-century")).toEqual([1801, 1900]);
    expect(yearRangeOf("handsome")).toBeNull();
  });

  it("accepts a period that contains the recorded year", () => {
    const outcome = verifyClaims(
      [claim({ text: "Victorian", supportedBy: null, assertedValue: null })],
      built(1897),
      "A four-bedroom Victorian house.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("flags a period that does not", () => {
    const outcome = verifyClaims(
      [claim({ text: "Victorian", supportedBy: null, assertedValue: null })],
      built(1930),
      "A four-bedroom Victorian house.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("accepts a decade that contains the recorded year", () => {
    // Comparing "1930s" as the number 1930 against 1935 called it false.
    const outcome = verifyClaims(
      [claim({ text: "1930s", supportedBy: "year_built", assertedValue: "1930s" })],
      built(1935),
      "A 1930s house.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("still wants the exact year when an exact year is claimed", () => {
    const outcome = verifyClaims(
      [claim({ text: "built in 1934", supportedBy: "year_built", assertedValue: "1934" })],
      built(1935),
      "It was built in 1934.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("does not let a period carry other content through", () => {
    const outcome = verifyClaims(
      [claim({ text: "Victorian cornicing", supportedBy: null, assertedValue: null })],
      built(1897),
      "Original Victorian cornicing.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags a period when no build year is recorded", () => {
    const outcome = verifyClaims(
      [claim({ text: "Victorian", supportedBy: null, assertedValue: null })],
      context({ specs: { beds: 3 } }),
      "A Victorian house.",
    );
    expect(outcome.findings).toHaveLength(1);
  });
});
