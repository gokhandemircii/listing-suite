import { describe, expect, it } from "vitest";

import {
  marketingSet,
  missingFrontExterior,
  needsStagedNotice,
  orderPhotos,
  portalSet,
  type PhotoForSet,
} from "./sets";

function photo(overrides: Partial<PhotoForSet> & { id: string }): PhotoForSet {
  return {
    storagePath: `agent/listing/${overrides.id}.jpg`,
    sortOrder: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    isFrontExterior: false,
    isVirtuallyStaged: false,
    roomLabel: null,
    ...overrides,
  };
}

describe("orderPhotos", () => {
  it("puts the front exterior first, wherever it sits in the order", () => {
    const ordered = orderPhotos([
      photo({ id: "kitchen", sortOrder: 0 }),
      photo({ id: "garden", sortOrder: 1 }),
      photo({ id: "front", sortOrder: 9, isFrontExterior: true }),
    ]);

    expect(ordered.map((p) => p.id)).toEqual(["front", "kitchen", "garden"]);
  });

  it("keeps the agent's order after that", () => {
    const ordered = orderPhotos([
      photo({ id: "c", sortOrder: 3 }),
      photo({ id: "a", sortOrder: 1 }),
      photo({ id: "b", sortOrder: 2 }),
    ]);

    expect(ordered.map((p) => p.id)).toEqual(["a", "b", "c"]);
  });

  it("breaks a tie by upload time rather than at random", () => {
    // sort_order is not unique, so two photos sharing a number is ordinary.
    const ordered = orderPhotos([
      photo({ id: "later", sortOrder: 1, createdAt: "2026-01-02T00:00:00.000Z" }),
      photo({ id: "earlier", sortOrder: 1, createdAt: "2026-01-01T00:00:00.000Z" }),
    ]);

    expect(ordered.map((p) => p.id)).toEqual(["earlier", "later"]);
  });

  it("does not mutate what it was given", () => {
    const input = [photo({ id: "b", sortOrder: 2 }), photo({ id: "a", sortOrder: 1 })];
    orderPhotos(input);
    expect(input.map((p) => p.id)).toEqual(["b", "a"]);
  });
});

describe("portalSet (K5)", () => {
  it("leads with the front exterior", () => {
    const set = portalSet([
      photo({ id: "lounge" }),
      photo({ id: "front", sortOrder: 5, isFrontExterior: true }),
    ]);
    expect(set[0]?.id).toBe("front");
  });

  it("adds nothing to a photo, not even a staging label", () => {
    // K5 allows no overlay of any kind on the portal set. The staging
    // disclosure belongs in the listing copy, which is where a portal reads it.
    const set = portalSet([photo({ id: "staged", isVirtuallyStaged: true })]);
    const entry = set[0];

    expect(entry).toBeDefined();
    expect(Object.keys(entry as object).sort()).toEqual(
      [
        "createdAt",
        "id",
        "isFrontExterior",
        "isVirtuallyStaged",
        "roomLabel",
        "sortOrder",
        "storagePath",
      ].sort(),
    );
    expect("requiresStagedLabel" in (entry as object)).toBe(false);
  });
});

describe("marketingSet (K6)", () => {
  it("labels every staged photo", () => {
    const set = marketingSet([
      photo({ id: "staged", isVirtuallyStaged: true }),
      photo({ id: "plain", sortOrder: 1 }),
    ]);

    expect(set.find((p) => p.id === "staged")?.requiresStagedLabel).toBe(true);
    expect(set.find((p) => p.id === "plain")?.requiresStagedLabel).toBe(false);
  });

  it("derives the label from the photo, so it cannot be switched off", () => {
    // requiresStagedLabel is computed, never read from a preference. This test
    // exists to fail if someone later makes it configurable.
    const staged = photo({ id: "staged", isVirtuallyStaged: true });
    expect(marketingSet([staged])[0]?.requiresStagedLabel).toBe(true);
    expect(marketingSet([{ ...staged, roomLabel: "Lounge" }])[0]?.requiresStagedLabel)
      .toBe(true);
  });
});

describe("notices and readiness", () => {
  it("asks for the staging line when any photo was staged", () => {
    expect(needsStagedNotice([photo({ id: "a" })])).toBe(false);
    expect(
      needsStagedNotice([photo({ id: "a" }), photo({ id: "b", isVirtuallyStaged: true })]),
    ).toBe(true);
  });

  it("reports a set with photos but no front exterior", () => {
    expect(missingFrontExterior([])).toBe(false);
    expect(missingFrontExterior([photo({ id: "a" })])).toBe(true);
    expect(missingFrontExterior([photo({ id: "a", isFrontExterior: true })])).toBe(false);
  });
});
