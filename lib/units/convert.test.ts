import { describe, expect, it } from "vitest";

import {
  formatInteriorArea,
  formatLotArea,
  fromSqm,
  interiorUnit,
  lotUnit,
  parseArea,
  toSqm,
} from "./convert";

describe("conversion", () => {
  it("uses the exact definition of a foot", () => {
    // 1 ft = 0.3048 m exactly, so 1 sq ft = 0.09290304 m².
    expect(toSqm(1, "sqft")).toBe(0.09290304);
    expect(toSqm(1, "acre")).toBe(4046.8564224);
    expect(toSqm(1, "hectare")).toBe(10000);
    expect(toSqm(1, "sqm")).toBe(1);
  });

  it("round-trips a typical listing size without drift", () => {
    // What an imperial agent types has to come back as what they typed.
    for (const sqft of [650, 1450, 2200, 3875, 12000]) {
      expect(Math.round(fromSqm(toSqm(sqft, "sqft"), "sqft")), `${sqft}`).toBe(
        sqft,
      );
    }
  });
});

describe("unit choice", () => {
  it("picks the unit the agent thinks in", () => {
    expect(interiorUnit("metric")).toBe("sqm");
    expect(interiorUnit("imperial")).toBe("sqft");
  });

  it("switches lots to acres and hectares once they get big", () => {
    expect(lotUnit(400, "imperial")).toBe("sqft");
    expect(lotUnit(2000, "imperial")).toBe("acre");
    expect(lotUnit(400, "metric")).toBe("sqm");
    expect(lotUnit(25000, "metric")).toBe("hectare");
  });

  it("switches exactly at a quarter acre and one hectare", () => {
    const quarterAcre = 4046.8564224 / 4;
    expect(lotUnit(quarterAcre - 1, "imperial")).toBe("sqft");
    expect(lotUnit(quarterAcre, "imperial")).toBe("acre");
    expect(lotUnit(9999, "metric")).toBe("sqm");
    expect(lotUnit(10000, "metric")).toBe("hectare");
  });
});

describe("formatting", () => {
  it("shows interior area in the agent's own unit", () => {
    const sqm = toSqm(1450, "sqft");
    expect(formatInteriorArea(sqm, "imperial")).toBe("1.450 ft²");
    expect(formatInteriorArea(135, "metric")).toBe("135 m²");
  });

  it("shows lot size in the unit that reads well at that size", () => {
    expect(formatLotArea(toSqm(0.34, "acre"), "imperial")).toBe("0,34 acre");
    expect(formatLotArea(toSqm(3000, "sqft"), "imperial")).toBe("3.000 ft²");
    expect(formatLotArea(1375, "metric")).toBe("1.375 m²");
    expect(formatLotArea(24000, "metric")).toBe("2,4 ha");
  });
});

describe("parseArea", () => {
  it("accepts what people type", () => {
    expect(parseArea("1450", "sqft")).toEqual({ ok: true, sqm: toSqm(1450, "sqft") });
    expect(parseArea("1.450", "sqft")).toEqual({ ok: true, sqm: toSqm(1450, "sqft") });
    expect(parseArea("135,5", "sqm")).toEqual({ ok: true, sqm: 135.5 });
  });

  it("reads the comma as the decimal separator, not as grouping", () => {
    // The hint beside the lot field asks for "0,25". Under the English rule
    // that became 25 hectares.
    expect(parseArea("0,25", "hectare")).toEqual({ ok: true, sqm: 2500 });
    expect(parseArea("0.25", "hectare").ok).toBe(false);
  });

  it("rejects junk and impossible sizes", () => {
    expect(parseArea("", "sqm").ok).toBe(false);
    expect(parseArea("big", "sqm").ok).toBe(false);
    expect(parseArea("-10", "sqm").ok).toBe(false);
    expect(parseArea("0", "sqm")).toEqual({ ok: false, reason: "out_of_range" });
    // A stray extra digit on a house, not a real property.
    expect(parseArea("999999999", "sqm")).toEqual({
      ok: false,
      reason: "out_of_range",
    });
  });
});

describe("lot areas without padding", () => {
  it("drops trailing zeros that copy would otherwise reproduce", () => {
    // "a 5.00-acre parcel" came out of the first live land listing.
    expect(formatLotArea(toSqm(5, "acre"), "imperial")).toBe("5 acre");
    expect(formatLotArea(10_000, "metric")).toBe("1 ha");
    expect(formatLotArea(toSqm(0.25, "acre"), "imperial")).toBe("0,25 acre");
  });
});
