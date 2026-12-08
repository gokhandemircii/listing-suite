import { describe, expect, it } from "vitest";

import { outputIsStale, staleCount } from "./staleness";

const WRITTEN = "2026-12-08T10:00:00.000Z";

describe("outputIsStale", () => {
  it("flags a text written before the listing changed", () => {
    expect(outputIsStale(WRITTEN, "2026-12-08T11:00:00.000Z")).toBe(true);
  });

  it("leaves a text written after the change alone", () => {
    expect(outputIsStale(WRITTEN, "2026-12-08T09:00:00.000Z")).toBe(false);
  });

  it("treats the same instant as current", () => {
    expect(outputIsStale(WRITTEN, WRITTEN)).toBe(false);
  });

  it("says nothing when the listing has no recorded change", () => {
    expect(outputIsStale(WRITTEN, null)).toBe(false);
    expect(outputIsStale(WRITTEN, undefined)).toBe(false);
  });

  it("says nothing rather than guessing from an unreadable timestamp", () => {
    expect(outputIsStale(WRITTEN, "not a date")).toBe(false);
    expect(outputIsStale("not a date", WRITTEN)).toBe(false);
  });

  it("reads the shape the database actually hands back", () => {
    // Verified against the live table: PostgREST writes microseconds and a
    // full offset, "2026-12-08T09:47:35.713806+00:00". A bare "+00" would
    // not parse at all, and this comparison would then answer false for
    // every listing forever without anything failing.
    expect(
      outputIsStale(
        "2026-12-08T09:47:35.713806+00:00",
        "2026-12-08T10:47:35.713806+00:00",
      ),
    ).toBe(true);
  });
});

describe("staleCount", () => {
  it("counts only the outputs older than the change", () => {
    const outputs = [
      { createdAt: "2026-12-08T09:00:00.000Z" },
      { createdAt: "2026-12-08T09:30:00.000Z" },
      { createdAt: "2026-12-08T11:00:00.000Z" },
    ];
    expect(staleCount(outputs, "2026-12-08T10:00:00.000Z")).toBe(2);
  });

  it("is zero when nothing has changed since", () => {
    expect(staleCount([{ createdAt: WRITTEN }], null)).toBe(0);
  });
});
