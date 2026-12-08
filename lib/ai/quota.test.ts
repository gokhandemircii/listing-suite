import { describe, expect, it } from "vitest";

import { TEXT_OUTPUT_TYPES } from "./outputs";
import {
  DAILY_FULL_SETS,
  DAILY_OUTPUT_LIMIT,
  OUTPUTS_PER_FULL_SET,
  checkQuota,
  quotaRemaining,
} from "./quota";

describe("the daily limit", () => {
  it("is ten full sets, whatever a full set has grown to", () => {
    // A16.9 wrote the ceiling as a figure and as "10 full sets". When the
    // WhatsApp message was added the two stopped agreeing; the sets win.
    expect(OUTPUTS_PER_FULL_SET).toBe(TEXT_OUTPUT_TYPES.length);
    expect(DAILY_OUTPUT_LIMIT).toBe(TEXT_OUTPUT_TYPES.length * DAILY_FULL_SETS);
  });

  it("allows a full set while there is room for all of it", () => {
    expect(checkQuota(0, OUTPUTS_PER_FULL_SET).ok).toBe(true);
    expect(checkQuota(DAILY_OUTPUT_LIMIT - OUTPUTS_PER_FULL_SET, OUTPUTS_PER_FULL_SET).ok).toBe(true);
  });

  it("refuses a full set that would go past the limit, and says what is left", () => {
    const decision = checkQuota(DAILY_OUTPUT_LIMIT - 3, OUTPUTS_PER_FULL_SET);
    expect(decision.ok).toBe(false);
    if (!decision.ok) expect(decision.message).toContain("3 çıktı daha yazılabilir");
  });

  it("still allows a single output in the room that is left", () => {
    expect(checkQuota(DAILY_OUTPUT_LIMIT - 1, 1).ok).toBe(true);
  });

  it("refuses everything at the limit", () => {
    const decision = checkQuota(DAILY_OUTPUT_LIMIT, 1);
    expect(decision.ok).toBe(false);
    if (!decision.ok) expect(decision.message).toContain("Günlük sınıra ulaştınız");
  });

  it("never talks about checks or standards (section 6.3)", () => {
    const decision = checkQuota(DAILY_OUTPUT_LIMIT, 1);
    if (!decision.ok)
      expect(decision.message.toLocaleLowerCase("tr")).not.toMatch(
        /review|standard|check|compl|denetim|denetle|uygun/,
      );
  });
});

describe("quotaRemaining", () => {
  it("counts down from the limit", () => {
    expect(quotaRemaining(0)).toBe(DAILY_OUTPUT_LIMIT);
    expect(quotaRemaining(OUTPUTS_PER_FULL_SET)).toBe(
      DAILY_OUTPUT_LIMIT - OUTPUTS_PER_FULL_SET,
    );
  });

  it("never goes below zero, however the count was reached", () => {
    expect(quotaRemaining(DAILY_OUTPUT_LIMIT + 5)).toBe(0);
  });
});
