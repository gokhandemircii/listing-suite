import { describe, expect, it } from "vitest";

import {
  MAX_DESCRIPTION_LIMIT,
  MIN_DESCRIPTION_LIMIT,
  parseDescriptionLimit,
  PORTAL_PROFILES,
  profileForLimit,
} from "./portals";

describe("portal profiles", () => {
  it("gives every profile a unique slug", () => {
    const slugs = new Set(PORTAL_PROFILES.map((profile) => profile.slug));
    expect(slugs.size).toBe(PORTAL_PROFILES.length);
  });

  it("keeps every limit inside the range a typed one may take", () => {
    // A preset the form would reject if it were typed is a preset that
    // cannot be saved, and the agent would never learn why.
    for (const profile of PORTAL_PROFILES) {
      expect(profile.descriptionLimit, profile.slug).toBeGreaterThanOrEqual(
        MIN_DESCRIPTION_LIMIT,
      );
      expect(profile.descriptionLimit, profile.slug).toBeLessThanOrEqual(
        MAX_DESCRIPTION_LIMIT,
      );
    }
  });

  it("gives no two profiles the same limit, so a stored number is unambiguous", () => {
    const limits = new Set(
      PORTAL_PROFILES.map((profile) => profile.descriptionLimit),
    );
    expect(limits.size).toBe(PORTAL_PROFILES.length);
  });
});

describe("profileForLimit", () => {
  it("names the profile a stored limit came from", () => {
    expect(profileForLimit(1000)?.slug).toBe("sahibinden");
  });

  it("returns null for a number the agent typed themselves", () => {
    expect(profileForLimit(1234)).toBeNull();
  });
});

describe("parseDescriptionLimit", () => {
  it("accepts a plain number", () => {
    expect(parseDescriptionLimit("1200")).toEqual({ ok: true, limit: 1200 });
  });

  it("accepts the ends of the range", () => {
    expect(parseDescriptionLimit(String(MIN_DESCRIPTION_LIMIT)).ok).toBe(true);
    expect(parseDescriptionLimit(String(MAX_DESCRIPTION_LIMIT)).ok).toBe(true);
  });

  it("refuses a number outside it", () => {
    expect(parseDescriptionLimit("100").ok).toBe(false);
    expect(parseDescriptionLimit("9000").ok).toBe(false);
  });

  it("refuses something that is not a number", () => {
    expect(parseDescriptionLimit("bin").ok).toBe(false);
    expect(parseDescriptionLimit("1.000").ok).toBe(false);
    expect(parseDescriptionLimit("").ok).toBe(false);
  });
});
