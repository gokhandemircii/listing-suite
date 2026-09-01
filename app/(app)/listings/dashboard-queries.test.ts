import { describe, expect, it } from "vitest";

import { TEXT_OUTPUT_TYPES } from "@/lib/ai/outputs";

import {
  applyAssets,
  applyPhotos,
  blankProgress,
  type AssetRow,
  type ListingProgress,
} from "./dashboard-queries";

const LISTING = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function board(): Record<string, ListingProgress> {
  return { [LISTING]: blankProgress(), [OTHER]: blankProgress() };
}

function asset(overrides: Partial<AssetRow> = {}): AssetRow {
  return {
    listing_id: LISTING,
    type: "listing_description",
    version: 1,
    needs_attention: false,
    ...overrides,
  };
}

describe("blankProgress", () => {
  it("counts against every text output", () => {
    expect(blankProgress().total).toBe(TEXT_OUTPUT_TYPES.length);
    expect(blankProgress().written).toBe(0);
  });
});

describe("applyAssets", () => {
  it("counts each output type once", () => {
    const progress = board();
    applyAssets(progress, [
      asset({ type: "listing_description" }),
      asset({ type: "short_description" }),
    ]);
    expect(progress[LISTING].written).toBe(2);
  });

  it("counts an output once however many versions it has", () => {
    const progress = board();
    applyAssets(progress, [
      asset({ version: 3 }),
      asset({ version: 2 }),
      asset({ version: 1 }),
    ]);
    expect(progress[LISTING].written).toBe(1);
  });

  it("believes the newest version about attention", () => {
    // A description marked, then edited, is settled. Showing the old mark
    // would send the agent back to something they already dealt with.
    const progress = board();
    applyAssets(progress, [
      asset({ version: 2, needs_attention: false }),
      asset({ version: 1, needs_attention: true }),
    ]);
    expect(progress[LISTING].needsAttention).toEqual([]);
  });

  it("keeps a mark that is still on the newest version", () => {
    const progress = board();
    applyAssets(progress, [
      asset({ version: 2, needs_attention: true }),
      asset({ version: 1, needs_attention: false }),
    ]);
    expect(progress[LISTING].needsAttention).toEqual(["listing_description"]);
  });

  it("keeps listings apart", () => {
    const progress = board();
    applyAssets(progress, [
      asset({ listing_id: LISTING }),
      asset({ listing_id: OTHER, type: "email" }),
    ]);
    expect(progress[LISTING].written).toBe(1);
    expect(progress[OTHER].written).toBe(1);
  });

  it("notices when the property page has copy", () => {
    const progress = board();
    expect(progress[LISTING].hasPageCopy).toBe(false);

    applyAssets(progress, [asset({ type: "landing_page" })]);
    expect(progress[LISTING].hasPageCopy).toBe(true);
  });

  it("ignores a type it does not know", () => {
    // The flyer is rendered, not written, and never appears here.
    const progress = board();
    applyAssets(progress, [asset({ type: "flyer" }), asset({ type: "nonsense" })]);
    expect(progress[LISTING].written).toBe(0);
  });

  it("ignores a row for a listing that is not on the page", () => {
    const progress = board();
    applyAssets(progress, [asset({ listing_id: "not-on-this-page" })]);
    expect(progress[LISTING].written).toBe(0);
  });
});

describe("applyPhotos", () => {
  it("counts photos per listing", () => {
    const progress = board();
    applyPhotos(progress, [
      { listing_id: LISTING, is_front_exterior: false },
      { listing_id: LISTING, is_front_exterior: false },
      { listing_id: OTHER, is_front_exterior: false },
    ]);
    expect(progress[LISTING].photos).toBe(2);
    expect(progress[OTHER].photos).toBe(1);
  });

  it("notices whether a front exterior was marked (K5)", () => {
    const progress = board();
    applyPhotos(progress, [{ listing_id: LISTING, is_front_exterior: false }]);
    expect(progress[LISTING].hasFrontExterior).toBe(false);

    applyPhotos(progress, [{ listing_id: LISTING, is_front_exterior: true }]);
    expect(progress[LISTING].hasFrontExterior).toBe(true);
  });
});
