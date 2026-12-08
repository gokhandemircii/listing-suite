import { describe, expect, it } from "vitest";

import {
  completenessSuggestions,
  MAX_SUGGESTIONS,
  type CompletenessInput,
} from "./completeness";

/** A listing with nothing missing. Each test takes one thing away. */
function full(overrides: Partial<CompletenessInput> = {}): CompletenessInput {
  return {
    featureCount: 12,
    photoCount: 20,
    hasFrontExterior: true,
    labelledPhotoCount: 14,
    hasArea: true,
    hasPrice: true,
    hasYearBuilt: true,
    hasRoomCounts: true,
    ...overrides,
  };
}

function keys(input: CompletenessInput): string[] {
  return completenessSuggestions(input).map((entry) => entry.key);
}

describe("completenessSuggestions", () => {
  it("says nothing about a listing that is already filled in", () => {
    expect(completenessSuggestions(full())).toEqual([]);
  });

  it("names each missing thing", () => {
    expect(keys(full({ hasRoomCounts: false }))).toContain("rooms");
    expect(keys(full({ hasArea: false }))).toContain("area");
    expect(keys(full({ hasPrice: false }))).toContain("price");
    expect(keys(full({ hasYearBuilt: false }))).toContain("year_built");
    expect(keys(full({ featureCount: 2 }))).toContain("features");
  });

  it("treats a thin feature list as missing, not an empty one only", () => {
    expect(keys(full({ featureCount: 4 }))).toContain("features");
    expect(keys(full({ featureCount: 5 }))).not.toContain("features");
  });

  it("asks for photographs before it asks about one of them", () => {
    const none = keys(full({ photoCount: 0, hasFrontExterior: false }));
    expect(none).toContain("photos");
    expect(none).not.toContain("front_exterior");
  });

  it("asks for the front exterior once there are photographs (K5)", () => {
    expect(keys(full({ hasFrontExterior: false }))).toContain("front_exterior");
  });

  it("asks for room labels only when the rest of the photos are in order", () => {
    expect(keys(full({ labelledPhotoCount: 0 }))).toContain("photo_labels");
    expect(
      keys(full({ labelledPhotoCount: 0, hasFrontExterior: false })),
    ).not.toContain("photo_labels");
  });

  it("never shows more than a list someone would start", () => {
    const empty = completenessSuggestions({
      featureCount: 0,
      photoCount: 0,
      hasFrontExterior: false,
      labelledPhotoCount: 0,
      hasArea: false,
      hasPrice: false,
      hasYearBuilt: false,
      hasRoomCounts: false,
    });
    expect(empty).toHaveLength(MAX_SUGGESTIONS);
  });

  it("puts what the opening sentence needs first", () => {
    // Order is the whole value of the list: an agent reads the first line.
    expect(
      keys({
        featureCount: 0,
        photoCount: 0,
        hasFrontExterior: false,
        labelledPhotoCount: 0,
        hasArea: false,
        hasPrice: false,
        hasYearBuilt: false,
        hasRoomCounts: false,
      }),
    ).toEqual(["rooms", "area", "features"]);
  });

  it("gives every suggestion a reason, not just a name", () => {
    for (const suggestion of completenessSuggestions({
      featureCount: 0,
      photoCount: 0,
      hasFrontExterior: false,
      labelledPhotoCount: 0,
      hasArea: false,
      hasPrice: false,
      hasYearBuilt: false,
      hasRoomCounts: false,
    })) {
      expect(suggestion.why.length, suggestion.key).toBeGreaterThan(20);
    }
  });
});
