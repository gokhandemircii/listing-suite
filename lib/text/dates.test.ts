import { describe, expect, it } from "vitest";

import { formatDateTimeTr, formatDateTr } from "./dates";

describe("formatDateTr", () => {
  it("writes the month in Turkish", () => {
    expect(formatDateTr("2026-12-08T18:14:00Z")).toBe("8 Aralık 2026");
  });

  it("reads the stamp in Istanbul, not in the machine's zone", () => {
    // 23:30 UTC is already the next day in Istanbul (UTC+3).
    expect(formatDateTr("2026-12-08T23:30:00Z")).toBe("9 Aralık 2026");
  });

  it("returns nothing for a value that is not a date", () => {
    expect(formatDateTr("bir ara")).toBe("");
  });
});

describe("formatDateTimeTr", () => {
  it("carries the clock time", () => {
    expect(formatDateTimeTr("2026-12-08T18:14:00Z")).toBe(
      "8 Aralık 2026 21:14",
    );
  });

  it("returns nothing for a value that is not a date", () => {
    expect(formatDateTimeTr("")).toBe("");
  });
});
