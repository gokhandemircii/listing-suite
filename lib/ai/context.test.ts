import { describe, expect, it } from "vitest";

import {
  buildListingContext,
  describeFeature,
  promptFacts,
  type ContextSources,
  type ListingContext,
} from "./context";

function sources(overrides: Partial<ContextSources> = {}): ContextSources {
  return {
    listing: {
      country_code: "GB",
      admin_area: null,
      locality: "Bath",
      postal_code: "BA1 1AA",
      address_line: "12 Maple Grove",
      property_type: "house",
      beds: 3,
      baths: 2,
      rooms: null,
      area_sqm: 120,
      lot_sqm: null,
      year_built: 1897,
      price_minor_units: 45_000_000,
      currency_code: "GBP",
      ...overrides.listing,
    },
    features: overrides.features ?? [],
    photos: overrides.photos ?? [],
    agent: {
      full_name: "Alex Doe",
      phone: "+441225000000",
      unit_preference: "metric",
      ...overrides.agent,
    },
    disclosureBlock:
      overrides.disclosureBlock === undefined ? "Doe & Co\nLicence 12345" : overrides.disclosureBlock,
    brand: overrides.brand ?? null,
  };
}

function built(input: ContextSources): ListingContext {
  const result = buildListingContext(input);
  if (!result.ok) throw new Error(`expected a context, got ${result.reason}`);
  return result.context;
}

function feature(
  overrides: Partial<ContextSources["features"][number]> = {},
): ContextSources["features"][number] {
  return {
    slug: "bay_window",
    label: "Bay window",
    category: "interior",
    value_type: "none",
    value_unit: null,
    value_numeric: null,
    value_option: null,
    extent: null,
    position: null,
    orientation: null,
    ...overrides,
  };
}

describe("K7: no disclosure block, no generation", () => {
  it("refuses when the block is missing", () => {
    expect(buildListingContext(sources({ disclosureBlock: null }))).toEqual({
      ok: false,
      reason: "missing_disclosure",
    });
  });

  it("refuses when the block is only whitespace", () => {
    // An agent who saved a form full of spaces has not written a block.
    expect(buildListingContext(sources({ disclosureBlock: "   \n  " }))).toEqual({
      ok: false,
      reason: "missing_disclosure",
    });
  });

  it("carries the block through when there is one", () => {
    expect(built(sources()).disclosureBlock).toBe("Doe & Co\nLicence 12345");
  });
});

describe("features carry only the value their catalog entry defines", () => {
  it("keeps a counted value with its unit", () => {
    const context = built(
      sources({
        features: [
          feature({
            slug: "attached_garage",
            label: "Attached garage",
            category: "exterior",
            value_type: "number",
            value_unit: "car",
            value_numeric: 2,
          }),
        ],
      }),
    );

    expect(context.features[0]?.value).toEqual({
      kind: "number",
      amount: 2,
      unit: "car",
    });
  });

  it("keeps a counted value with no unit", () => {
    const context = built(
      sources({
        features: [
          feature({
            slug: "fireplace",
            label: "Fireplace",
            value_type: "number",
            value_numeric: 1,
          }),
        ],
      }),
    );

    expect(context.features[0]?.value).toEqual({ kind: "number", amount: 1 });
  });

  it("keeps a chosen option", () => {
    const context = built(
      sources({
        features: [
          feature({
            slug: "heating_type",
            label: "Heating type",
            category: "systems",
            value_type: "enum",
            value_option: "heat_pump",
          }),
        ],
      }),
    );

    expect(context.features[0]?.value).toEqual({
      kind: "enum",
      option: "heat_pump",
    });
  });

  it("carries no value for a plain feature", () => {
    const context = built(sources({ features: [feature()] }));
    expect(context.features[0]?.value).toBeUndefined();
  });

  it("drops a value that does not match its declared type", () => {
    // The trigger in migration 0005 prevents this reaching the database. If it
    // ever does, a value K2 cannot verify against is worse than no value.
    const context = built(
      sources({
        features: [feature({ value_type: "none", value_numeric: 3 })],
      }),
    );
    expect(context.features[0]?.value).toBeUndefined();
  });
});

describe("optional fields", () => {
  it("turns nulls and blank strings into absent, not empty", () => {
    const context = built(
      sources({
        listing: {
          ...sources().listing,
          admin_area: "   ",
          postal_code: null,
          beds: null,
          price_minor_units: null,
        },
        agent: { full_name: "Alex Doe", phone: null, unit_preference: "metric" },
      }),
    );

    expect(context.address.adminArea).toBeUndefined();
    expect(context.address.postalCode).toBeUndefined();
    expect(context.specs.beds).toBeUndefined();
    expect(context.price).toBeUndefined();
    expect(context.agent.phone).toBeUndefined();
  });

  it("includes brand only when both colours are set", () => {
    expect(
      built(sources({ brand: { primary_color: "#1f4ed8", secondary_color: null, logo_url: null } }))
        .brand,
    ).toBeUndefined();

    expect(
      built(
        sources({
          brand: {
            primary_color: "#1f4ed8",
            secondary_color: "#0f172a",
            logo_url: null,
          },
        }),
      ).brand,
    ).toEqual({ primaryColor: "#1f4ed8", secondaryColor: "#0f172a", logoUrl: undefined });
  });

  it("records staging per photo", () => {
    const context = built(
      sources({
        photos: [
          { room_label: "Lounge", third_party_virtually_staged: true },
          { room_label: null, third_party_virtually_staged: false },
        ],
      }),
    );

    expect(context.photos).toEqual([
      { roomLabel: "Lounge", isVirtuallyStaged: true },
      { roomLabel: undefined, isVirtuallyStaged: false },
    ]);
  });
});

describe("describeFeature", () => {
  it("reads a count with its unit", () => {
    expect(
      describeFeature({
        slug: "attached_garage",
        label: "Attached garage",
        category: "exterior",
        value: { kind: "number", amount: 2, unit: "car" },
      }),
    ).toBe("Attached garage (2 car)");
  });

  it("reads an option without its underscores", () => {
    expect(
      describeFeature({
        slug: "heating_type",
        label: "Heating type",
        category: "systems",
        value: { kind: "enum", option: "heat_pump" },
      }),
    ).toBe("Heating type: heat pump");
  });

  it("adds recorded qualifiers after the value", () => {
    expect(
      describeFeature({
        slug: "private_garden",
        label: "Private garden / yard",
        category: "exterior",
        qualifiers: { position: "rear", orientation: "south" },
      }),
    ).toBe("Private garden / yard (at the rear, facing south)");

    expect(
      describeFeature({
        slug: "detached_garage",
        label: "Detached garage",
        category: "exterior",
        value: { kind: "number", amount: 2, unit: "car" },
        qualifiers: { position: "side" },
      }),
    ).toBe("Detached garage (2 car; at the side)");

    expect(
      describeFeature({
        slug: "glazing",
        label: "Glazing",
        category: "systems",
        value: { kind: "enum", option: "double" },
        qualifiers: { extent: "throughout" },
      }),
    ).toBe("Glazing: double (throughout)");
  });
});

describe("qualifiers in the context", () => {
  it("carries what the agent recorded", () => {
    const context = built(
      sources({
        features: [
          feature({
            slug: "private_garden",
            label: "Private garden / yard",
            category: "exterior",
            position: "rear",
            orientation: "south_west",
          }),
        ],
      }),
    );
    expect(context.features[0]?.qualifiers).toEqual({
      position: "rear",
      orientation: "south_west",
    });
  });

  it("carries nothing when nothing was recorded — not an empty object", () => {
    // An empty qualifiers object would read as "recorded, and blank".
    const context = built(sources({ features: [feature()] }));
    expect(context.features[0] && "qualifiers" in context.features[0]).toBe(false);
  });

  it("drops a value outside the vocabulary rather than passing it on", () => {
    const context = built(
      sources({ features: [feature({ slug: "patio", position: "upstairs" })] }),
    );
    expect(context.features[0]?.qualifiers).toBeUndefined();
  });

  it("never phrases an unrecorded qualifier as unknown", () => {
    // "position unknown" in a prompt reads as an invitation to guess.
    const facts = promptFacts(
      built(
        sources({
          features: [
            feature({ slug: "patio", label: "Patio", category: "exterior" }),
          ],
        }),
      ),
    );
    expect(facts.features).toEqual(["Patio"]);
  });
});

describe("promptFacts: what a model is given", () => {
  it("does not include the disclosure block", () => {
    // K7. The block is appended in code after generation; a model that
    // rewrites a licence number produces a wrong licence number.
    const facts = promptFacts(built(sources()));
    expect("disclosureBlock" in facts).toBe(false);
    expect(JSON.stringify(facts)).not.toContain("Licence 12345");
  });

  it("does not include brand material", () => {
    const facts = promptFacts(
      built(
        sources({
          brand: {
            primary_color: "#1f4ed8",
            secondary_color: "#0f172a",
            logo_url: "https://example.test/logo.png",
          },
        }),
      ),
    );

    expect("brand" in facts).toBe(false);
    expect(JSON.stringify(facts)).not.toContain("1f4ed8");
  });

  it("formats area in the agent's own unit", () => {
    const metric = promptFacts(built(sources()));
    expect(metric.specs.interiorArea).toBe("120 m²");

    const imperial = promptFacts(
      built(
        sources({
          agent: { full_name: "Alex Doe", phone: null, unit_preference: "imperial" },
        }),
      ),
    );
    // 120 m² is about 1,292 sq ft. The model is never asked to convert.
    expect(imperial.specs.interiorArea).toContain("sq ft");
    expect(imperial.specs.interiorArea).not.toContain("m²");
  });

  it("formats price without a cents assumption", () => {
    expect(promptFacts(built(sources())).price).toBe("£450,000");

    const yen = promptFacts(
      built(
        sources({
          listing: {
            ...sources().listing,
            price_minor_units: 45_000_000,
            currency_code: "JPY",
          },
        }),
      ),
    );
    expect(yen.price).toBe("¥45,000,000");
  });

  it("passes features through as readable lines", () => {
    const facts = promptFacts(
      built(
        sources({
          features: [
            feature({
              slug: "attached_garage",
              label: "Attached garage",
              value_type: "number",
              value_unit: "car",
              value_numeric: 2,
            }),
            feature(),
          ],
        }),
      ),
    );

    expect(facts.features).toEqual(["Attached garage (2 car)", "Bay window"]);
  });

  it("reports staged photos without naming which", () => {
    expect(promptFacts(built(sources())).hasVirtuallyStagedPhotos).toBe(false);
    expect(
      promptFacts(
        built(
          sources({
            photos: [{ room_label: null, third_party_virtually_staged: true }],
          }),
        ),
      ).hasVirtuallyStagedPhotos,
    ).toBe(true);
  });
});
