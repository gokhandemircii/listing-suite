import { describe, expect, it } from "vitest";

import { DAILY_OUTPUT_LIMIT, OUTPUTS_PER_FULL_SET, checkQuota } from "./quota";

describe("the daily limit", () => {
  it("is ten full sets", () => {
    expect(DAILY_OUTPUT_LIMIT).toBe(70);
  });

  it("allows a full set while there is room for all of it", () => {
    expect(checkQuota(0, OUTPUTS_PER_FULL_SET).ok).toBe(true);
    expect(checkQuota(DAILY_OUTPUT_LIMIT - OUTPUTS_PER_FULL_SET, OUTPUTS_PER_FULL_SET).ok).toBe(true);
  });

  it("refuses a full set that would go past the limit, and says what is left", () => {
    const decision = checkQuota(DAILY_OUTPUT_LIMIT - 3, OUTPUTS_PER_FULL_SET);
    expect(decision.ok).toBe(false);
    if (!decision.ok) expect(decision.message).toContain("3 outputs can still be written");
  });

  it("still allows a single output in the room that is left", () => {
    expect(checkQuota(DAILY_OUTPUT_LIMIT - 1, 1).ok).toBe(true);
  });

  it("refuses everything at the limit", () => {
    const decision = checkQuota(DAILY_OUTPUT_LIMIT, 1);
    expect(decision.ok).toBe(false);
    if (!decision.ok) expect(decision.message).toContain("reached today's limit");
  });

  it("never talks about checks or standards (section 6.3)", () => {
    const decision = checkQuota(DAILY_OUTPUT_LIMIT, 1);
    if (!decision.ok) expect(decision.message.toLowerCase()).not.toMatch(/review|standard|check|compl/);
  });
});
