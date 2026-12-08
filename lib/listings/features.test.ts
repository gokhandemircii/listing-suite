import { describe, expect, it } from "vitest";

import { featureMatchesQuery, type CatalogFeature } from "./features";

function feature(overrides: Partial<CatalogFeature> = {}): CatalogFeature {
  return {
    id: "1",
    slug: "attached_garage",
    label: "Kapalı garaj",
    category: "exterior",
    valueType: "number",
    valueUnit: "car",
    valueOptions: null,
    qualifiers: ["position"],
    ...overrides,
  };
}

describe("featureMatchesQuery", () => {
  it("matches everything when nothing was typed", () => {
    expect(featureMatchesQuery(feature(), "")).toBe(true);
    expect(featureMatchesQuery(feature(), "   ")).toBe(true);
  });

  it("matches the Turkish label without its diacritics", () => {
    expect(featureMatchesQuery(feature({ label: "Asansör" }), "asansor")).toBe(
      true,
    );
    expect(featureMatchesQuery(feature({ label: "Asansör" }), "ASANSÖR")).toBe(
      true,
    );
  });

  it("matches the slug, which is what every migration calls it", () => {
    expect(featureMatchesQuery(feature(), "garage")).toBe(true);
    expect(featureMatchesQuery(feature({ slug: "heat_pump" }), "heat pump")).toBe(
      true,
    );
  });

  it("requires every word, in any order", () => {
    expect(featureMatchesQuery(feature(), "kapalı garaj")).toBe(true);
    expect(featureMatchesQuery(feature(), "garaj kapalı")).toBe(true);
    expect(featureMatchesQuery(feature(), "kapalı balkon")).toBe(false);
  });

  it("does not match an unrelated feature", () => {
    expect(featureMatchesQuery(feature(), "aidat")).toBe(false);
  });
});
