import { describe, expect, it } from "vitest";

import { VIRTUALLY_STAGED_NOTICE } from "@/lib/photos/sets";

import {
  assembleListingOutput,
  bodyCharacterBudget,
  outputSuffix,
  renderFacts,
  renderRepairInput,
  renderReviewInput,
} from "./assemble";
import type { ListingContext, PromptFacts } from "./context";
import type { Finding } from "./standards-schema";

const DISCLOSURE = "Doe & Co\nLicence 12345\nEqual Housing Opportunity";

function context(overrides: Partial<ListingContext> = {}): ListingContext {
  return {
    address: { countryCode: "GB", locality: "Bath", line: "12 Maple Grove" },
    propertyType: "house",
    listingKind: "sale",
    specs: {},
    unitPreference: "metric",
    features: [],
    photos: [],
    agent: { name: "Alex Doe" },
    disclosureBlock: DISCLOSURE,
    ...overrides,
  };
}

function facts(overrides: Partial<PromptFacts> = {}): PromptFacts {
  return {
    address: { countryCode: "GB", locality: "Bath", line: "12 Maple Grove" },
    propertyType: "house",
    listingKind: "sale",
    specs: {},
    features: [],
    photoRooms: [],
    hasVirtuallyStagedPhotos: false,
    agent: { name: "Alex Doe" },
    ...overrides,
  };
}

describe("renderFacts", () => {
  it("states the limit and the address", () => {
    const rendered = renderFacts(facts(), 1000);
    expect(rendered).toContain("Maximum length: 1000 characters");
    expect(rendered).toContain("Address: 12 Maple Grove");
    expect(rendered).toContain("City or town: Bath");
  });

  it("names the country rather than passing a code through", () => {
    expect(renderFacts(facts(), 1000)).toContain("Country: United Kingdom");
  });

  it("leaves absent fields out instead of writing empty labels", () => {
    const rendered = renderFacts(facts(), 1000);
    expect(rendered).not.toContain("Region:");
    expect(rendered).not.toContain("Postal code:");
    expect(rendered).not.toContain("Bedrooms:");
  });

  it("says which kind of listing it is, and labels the figure to match", () => {
    const sale = renderFacts(facts({ price: "8.750.000 TL" }), 1000);
    expect(sale).toContain("Listing kind: For sale (satılık)");
    expect(sale).toContain("Price: 8.750.000 TL");

    const rent = renderFacts(
      facts({ listingKind: "rent", price: "45.000 TL", deposit: "90.000 TL" }),
      1000,
    );
    expect(rent).toContain("Listing kind: To let (kiralık)");
    expect(rent).toContain("Monthly rent: 45.000 TL");
    expect(rent).toContain("Deposit: 90.000 TL");
    expect(rent).not.toContain("Price:");
  });

  it("leaves an unrecorded deposit out, so the copy cannot deny one (K2)", () => {
    expect(
      renderFacts(facts({ listingKind: "rent", price: "45.000 TL" }), 1000),
    ).not.toContain("Deposit:");
  });

  it("frames features as a closed set", () => {
    // K2 depends on the model treating this list as everything that exists.
    const rendered = renderFacts(
      facts({ features: ["Bay window", "Attached garage (2 car)"] }),
      1000,
    );
    expect(rendered).toContain("this is the complete list");
    expect(rendered).toContain("- Bay window");
    expect(rendered).toContain("- Attached garage (2 car)");
  });

  it("says so plainly when there are no features", () => {
    expect(renderFacts(facts(), 1000)).toContain("None recorded.");
  });

  it("passes formatted measurements through untouched", () => {
    const rendered = renderFacts(
      facts({
        specs: { beds: 3, interiorArea: "1,292 sq ft", yearBuilt: 1897 },
        price: "£450,000",
      }),
      1000,
    );
    expect(rendered).toContain("Interior area: 1,292 sq ft");
    expect(rendered).toContain("Price: £450,000");
    expect(rendered).not.toContain("m²");
  });
});

describe("outputSuffix", () => {
  it("is the disclosure block when no photo was staged (K7)", () => {
    expect(outputSuffix(context())).toBe(DISCLOSURE);
  });

  it("adds the standard staging notice when one was (K6)", () => {
    const suffix = outputSuffix(
      context({
        photos: [
          { isVirtuallyStaged: false },
          { roomLabel: "Lounge", isVirtuallyStaged: true },
        ],
      }),
    );

    expect(suffix).toContain(VIRTUALLY_STAGED_NOTICE);
    expect(suffix).toContain(DISCLOSURE);
    // The notice comes before the disclosure, not buried under it.
    expect(suffix.indexOf(VIRTUALLY_STAGED_NOTICE)).toBeLessThan(
      suffix.indexOf(DISCLOSURE),
    );
  });

  it("adds the notice once, however many photos were staged", () => {
    const suffix = outputSuffix(
      context({
        photos: [
          { isVirtuallyStaged: true },
          { isVirtuallyStaged: true },
          { isVirtuallyStaged: true },
        ],
      }),
    );
    expect(suffix.split(VIRTUALLY_STAGED_NOTICE).length - 1).toBe(1);
  });
});

describe("bodyCharacterBudget", () => {
  it("leaves room for what the system appends", () => {
    // The portal counts the published field, and the suffix is published in
    // it. Asking for the whole limit and then appending is over length every
    // time.
    const limit = 1000;
    const budget = bodyCharacterBudget(context(), limit);

    expect(budget).toBeLessThan(limit);
    expect(budget).toBe(limit - DISCLOSURE.length - 2);
  });

  it("shrinks further when a staging notice is due", () => {
    const plain = bodyCharacterBudget(context(), 1000);
    const staged = bodyCharacterBudget(
      context({ photos: [{ isVirtuallyStaged: true }] }),
      1000,
    );
    expect(staged).toBeLessThan(plain);
  });

  it("goes negative when the suffix alone will not fit", () => {
    // A caller has to notice this rather than ask a model for -40 characters.
    expect(bodyCharacterBudget(context(), 20)).toBeLessThan(0);
  });
});

describe("assembleListingOutput", () => {
  it("puts the disclosure under the description, verbatim", () => {
    const assembled = assembleListingOutput("A handsome stone house.", context());
    expect(assembled).toBe(`A handsome stone house.\n\n${DISCLOSURE}`);
  });

  it("trims the model's own whitespace without touching the block", () => {
    const assembled = assembleListingOutput(
      "\n\n  A handsome stone house.  \n\n",
      context(),
    );
    expect(assembled.startsWith("A handsome stone house.")).toBe(true);
    expect(assembled.endsWith(DISCLOSURE)).toBe(true);
  });

  it("keeps the whole thing inside the limit when the budget was respected", () => {
    const limit = 200;
    const budget = bodyCharacterBudget(context(), limit);
    const body = "x".repeat(budget);

    expect(assembleListingOutput(body, context()).length).toBe(limit);
  });
});

describe("renderReviewInput", () => {
  const copy = "A handsome stone house, perfect for a growing family.";

  it("gives the country as context and says it does not change the standard", () => {
    const input = renderReviewInput(facts(), "GB", copy);
    expect(input).toContain("United Kingdom");
    expect(input).toContain("(GB)");
    expect(input).toContain("does not change the standard");
  });

  it("includes the copy being judged", () => {
    expect(renderReviewInput(facts(), "GB", copy)).toContain(copy);
  });

  it("includes the property details, so an invented claim can be spotted", () => {
    // unverified_claim is only checkable against the closed set.
    const input = renderReviewInput(
      facts({ features: ["Bay window"], specs: { beds: 3 } }),
      "GB",
      copy,
    );
    expect(input).toContain("this is the complete list");
    expect(input).toContain("- Bay window");
    expect(input).toContain("Bedrooms: 3");
  });

  it("carries no length limit, because it is not asking for copy", () => {
    expect(renderReviewInput(facts(), "GB", copy)).not.toContain("Maximum length");
  });

  it("never carries the disclosure block", () => {
    // It reads from PromptFacts, which does not have one (K7). This test
    // fails if someone later passes the whole context in here.
    const input = renderReviewInput(facts(), "GB", copy);
    expect(input).not.toContain("Licence");
    expect(input).not.toContain("Doe & Co");
  });
});

describe("renderRepairInput", () => {
  const copy = "A handsome house, perfect for a growing family. New roof last year.";

  function problem(overrides: Partial<Finding> = {}): Finding {
    return {
      category: "occupant_targeting",
      severity: "warn",
      excerpt: "perfect for a growing family",
      explanation: "Describes an occupant rather than the property.",
      suggestion: "three bedrooms",
      ...overrides,
    };
  }

  it("numbers the problems and quotes each span exactly", () => {
    const input = renderRepairInput(
      facts(),
      [problem(), problem({ excerpt: "New roof", suggestion: null })],
      copy,
      1000,
    );

    expect(input).toContain("1. \"perfect for a growing family\"");
    expect(input).toContain("2. \"New roof\"");
  });

  it("passes a suggestion through and omits the line when there is none", () => {
    expect(renderRepairInput(facts(), [problem()], copy, 1000)).toContain(
      "Suggested replacement: three bedrooms",
    );
    expect(
      renderRepairInput(facts(), [problem({ suggestion: null })], copy, 1000),
    ).not.toContain("Suggested replacement");
  });

  it("says fix exactly these and nothing else", () => {
    // The narrowness is the whole point: a repair that rewrites the copy
    // makes the next round s findings unrelated to this one s.
    expect(renderRepairInput(facts(), [problem()], copy, 1000)).toContain(
      "fix exactly these and nothing else",
    );
  });

  it("carries the details, so a fix can swap in a fact rather than invent one", () => {
    const input = renderRepairInput(
      facts({ features: ["Bay window"], specs: { beds: 3 } }),
      [problem()],
      copy,
      1000,
    );
    expect(input).toContain("- Bay window");
    expect(input).toContain("Bedrooms: 3");
    expect(input).toContain("the closed set");
  });

  it("states the limit and includes the copy", () => {
    const input = renderRepairInput(facts(), [problem()], copy, 750);
    expect(input).toContain("Maximum length: 750 characters");
    expect(input).toContain(copy);
  });

  it("never carries the disclosure block", () => {
    const input = renderRepairInput(facts(), [problem()], copy, 1000);
    expect(input).not.toContain("Licence");
  });
});
