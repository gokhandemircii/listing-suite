import { describe, expect, it } from "vitest";

import type { ListingContext } from "@/lib/ai/context";
import { VIRTUALLY_STAGED_NOTICE } from "@/lib/photos/sets";

import {
  addressLines,
  FEATURE_LIMIT,
  firstSentence,
  flyerContent,
  flyerSpecs,
  visibleFeatures,
} from "./flyer-data";

const DISCLOSURE = "Doe & Co\nLicence 12345";

function context(overrides: Partial<ListingContext> = {}): ListingContext {
  return {
    address: {
      countryCode: "GB",
      locality: "Bath",
      postalCode: "BA1 1AA",
      line: "12 Maple Grove",
    },
    propertyType: "house",
    listingKind: "sale",
    specs: { beds: 4, baths: 2, areaSqm: 160, yearBuilt: 1897 },
    unitPreference: "metric",
    price: { minorUnits: 65_000_000, currencyCode: "GBP" },
    features: [
      { slug: "bay_window", label: "Cumba", category: "interior" },
      {
        slug: "attached_garage",
        label: "Kapalı garaj",
        category: "exterior",
        value: { kind: "number", amount: 2, unit: "car" },
      },
    ],
    photos: [],
    agent: { name: "Alex Doe", phone: "+441225000000" },
    disclosureBlock: DISCLOSURE,
    ...overrides,
  };
}

describe("firstSentence", () => {
  it("stops at the first full stop", () => {
    expect(firstSentence("A handsome house. It has four bedrooms.")).toBe(
      "A handsome house.",
    );
  });

  it("handles a single sentence with no terminator", () => {
    expect(firstSentence("A handsome house")).toBe("A handsome house");
  });

  it("collapses the whitespace it was given", () => {
    expect(firstSentence("  A  handsome\nhouse. More.  ")).toBe("A handsome house.");
  });

  it("is not fooled by a decimal or an abbreviation mid-number", () => {
    expect(firstSentence("Set on 0.25 acres. And more.")).toBe("Set on 0.25 acres.");
  });
});

describe("addressLines", () => {
  it("stacks street, town and region", () => {
    expect(addressLines(context())).toEqual([
      "12 Maple Grove",
      "Bath BA1 1AA",
      "United Kingdom",
    ]);
  });

  it("includes the admin area when there is one", () => {
    expect(
      addressLines(
        context({
          address: {
            countryCode: "US",
            adminArea: "North Carolina",
            locality: "Asheville",
            line: "418 Ridgeway Drive",
          },
        }),
      ),
    ).toEqual(["418 Ridgeway Drive", "Asheville", "North Carolina, United States"]);
  });

  it("drops a level rather than printing a blank line", () => {
    const lines = addressLines(
      context({
        address: { countryCode: "JP", locality: "Fukuoka", line: "3-14-2 Daimyo" },
      }),
    );
    expect(lines).toEqual(["3-14-2 Daimyo", "Fukuoka", "Japan"]);
    expect(lines.every((line) => line.trim() !== "")).toBe(true);
  });
});

describe("flyerSpecs", () => {
  it("prints only what the listing records", () => {
    // "Bedrooms —" on a printed flyer reads as a mistake.
    const specs = flyerSpecs(context({ specs: { beds: 4 } }));
    expect(specs).toEqual([{ label: "Bedrooms", value: "4" }]);
  });

  it("formats area in the agent's own unit", () => {
    const metric = flyerSpecs(context());
    expect(metric.find((s) => s.label === "Interior")?.value).toBe("160 m²");

    const imperial = flyerSpecs(context({ unitPreference: "imperial" }));
    expect(imperial.find((s) => s.label === "Interior")?.value).toContain("ft²");
  });

  it("returns nothing when the listing records nothing", () => {
    expect(flyerSpecs(context({ specs: {} }))).toEqual([]);
  });
});

describe("flyerContent", () => {
  const description =
    "A handsome Victorian house on Maple Grove. It has four bedrooms and a bay window.";

  it("prefers the short description for the headline", () => {
    const content = flyerContent(context(), {
      description,
      shortDescription: "Four-bedroom Victorian with a bay window.",
    });
    expect(content.headline).toBe("Four-bedroom Victorian with a bay window.");
  });

  it("falls back to the first sentence of the long one", () => {
    const content = flyerContent(context(), {
      description,
      shortDescription: null,
    });
    expect(content.headline).toBe("A handsome Victorian house on Maple Grove.");
  });

  it("does not repeat the headline in the body", () => {
    // The same sentence twice on a one-page document reads as an error.
    const content = flyerContent(context(), {
      description,
      shortDescription: null,
    });
    expect(content.body).toBe("It has four bedrooms and a bay window.");
  });

  it("keeps the whole description when the headline came from elsewhere", () => {
    const content = flyerContent(context(), {
      description,
      shortDescription: "A short one.",
    });
    expect(content.body).toBe(description);
  });

  it("still produces a headline with no copy at all", () => {
    const content = flyerContent(context(), {
      description: null,
      shortDescription: null,
    });
    // Dash rather than a locative suffix, on purpose: see flyer-data.ts.
    expect(content.headline).toBe("Müstakil ev — Bath");
    expect(content.body).toBeNull();
  });

  it("carries the disclosure block verbatim (K7)", () => {
    expect(
      flyerContent(context(), { description: null, shortDescription: null })
        .disclosureBlock,
    ).toBe(DISCLOSURE);
  });

  it("adds the staging notice when a photograph was staged (K6)", () => {
    expect(
      flyerContent(context(), { description: null, shortDescription: null })
        .stagedNotice,
    ).toBeNull();

    expect(
      flyerContent(context({ photos: [{ isVirtuallyStaged: true }] }), {
        description: null,
        shortDescription: null,
      }).stagedNotice,
    ).toBe(VIRTUALLY_STAGED_NOTICE);
  });

  it("describes a feature with its recorded value", () => {
    const content = flyerContent(context(), {
      description: null,
      shortDescription: null,
    });
    expect(content.features).toContain("Kapalı garaj (2 araçlık)");
  });
});

describe("visibleFeatures", () => {
  it("shows more on the template with room for them", () => {
    expect(FEATURE_LIMIT.detail).toBeGreaterThan(FEATURE_LIMIT.photo);
  });

  it("stops before the page stops being a flyer", () => {
    const many = context({
      features: Array.from({ length: 30 }, (_, index) => ({
        slug: `feature_${index}`,
        label: `Feature ${index}`,
        category: "interior",
      })),
    });
    const content = flyerContent(many, { description: null, shortDescription: null });

    expect(visibleFeatures(content, "photo")).toHaveLength(FEATURE_LIMIT.photo);
    expect(visibleFeatures(content, "detail")).toHaveLength(FEATURE_LIMIT.detail);
  });
});
