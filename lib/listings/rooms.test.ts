import { describe, expect, it } from "vitest";

import { formatRoomPattern, parseRoomPattern } from "./rooms";

describe("parseRoomPattern", () => {
  it("reads the pattern the way the verifier does", () => {
    expect(parseRoomPattern("3+1")).toEqual({ beds: "3", rooms: "4" });
    expect(parseRoomPattern("1+1")).toEqual({ beds: "1", rooms: "2" });
    expect(parseRoomPattern("4+2")).toEqual({ beds: "4", rooms: "6" });
  });

  it("tolerates the spaces an agent types", () => {
    expect(parseRoomPattern(" 3 + 1 ")).toEqual({ beds: "3", rooms: "4" });
  });

  it("refuses a bare number rather than guessing which box it is", () => {
    expect(parseRoomPattern("3")).toBeNull();
  });

  it("refuses anything that is not only the pattern", () => {
    expect(parseRoomPattern("3+1 daire")).toBeNull();
    expect(parseRoomPattern("stüdyo")).toBeNull();
    expect(parseRoomPattern("")).toBeNull();
    expect(parseRoomPattern("0+1")).toBeNull();
  });
});

describe("formatRoomPattern", () => {
  it("writes the recorded pair back as a pattern", () => {
    expect(formatRoomPattern({ beds: "3", rooms: "4" })).toBe("3+1");
    expect(formatRoomPattern({ beds: "2", rooms: "3" })).toBe("2+1");
    expect(formatRoomPattern({ beds: "4", rooms: "6" })).toBe("4+2");
  });

  it("is empty when the pair is not a room pattern", () => {
    // A studio, a listing with only a total, land with neither.
    expect(formatRoomPattern({ beds: "", rooms: "1" })).toBe("");
    expect(formatRoomPattern({ beds: "3", rooms: "" })).toBe("");
    expect(formatRoomPattern({ beds: "", rooms: "" })).toBe("");
    // Fewer rooms in total than bedrooms: entered, but not sayable as "n+m".
    expect(formatRoomPattern({ beds: "3", rooms: "3" })).toBe("");
    expect(formatRoomPattern({ beds: "3", rooms: "2" })).toBe("");
  });

  it("is empty for a fractional count rather than rounding one", () => {
    expect(formatRoomPattern({ beds: "2,5", rooms: "4" })).toBe("");
  });

  it("round-trips every pattern it writes", () => {
    for (const beds of [1, 2, 3, 4, 5]) {
      for (const extra of [1, 2]) {
        const pattern = `${beds}+${extra}`;
        const fields = parseRoomPattern(pattern);
        expect(fields).not.toBeNull();
        if (fields) expect(formatRoomPattern(fields)).toBe(pattern);
      }
    }
  });
});
