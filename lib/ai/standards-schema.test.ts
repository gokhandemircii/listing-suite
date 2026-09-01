import { describe, expect, it } from "vitest";

import {
  CATEGORY_SEVERITY,
  decideRound,
  MAX_REPAIR_ROUNDS,
  FINDING_CATEGORIES,
  hasBlocking,
  needsRepair,
  parseReviewResponse,
  ReviewParseError,
  type Finding,
} from "./standards-schema";

const COPY =
  "A handsome stone house on a quiet cul-de-sac, perfect for a growing family. " +
  "The kitchen has granite worktops and the roof was replaced last year.";

function response(findings: unknown[], status = "issues"): string {
  return JSON.stringify({ status, findings });
}

function finding(overrides: Record<string, unknown> = {}) {
  return {
    category: "occupant_targeting",
    severity: "warn",
    excerpt: "perfect for a growing family",
    explanation: "Describes an occupant rather than the property.",
    suggestion: "four bedrooms and a second reception room",
    ...overrides,
  };
}

describe("reading the reply", () => {
  it("parses a clean review", () => {
    const outcome = parseReviewResponse(response([], "clean"), COPY);
    expect(outcome.status).toBe("clean");
    expect(outcome.findings).toEqual([]);
    expect(outcome.discarded).toBe(0);
  });

  it("recovers JSON from a code fence", () => {
    const raw = "```json\n" + response([finding()]) + "\n```";
    expect(parseReviewResponse(raw, COPY).findings).toHaveLength(1);
  });

  it("recovers JSON from a sentence the model added anyway", () => {
    const raw = `Here is the review:\n${response([finding()])}`;
    expect(parseReviewResponse(raw, COPY).findings).toHaveLength(1);
  });

  it("throws when the reply is not JSON at all", () => {
    expect(() => parseReviewResponse("I could not review this.", COPY)).toThrow(
      ReviewParseError,
    );
  });

  it("throws when findings is not the shape it must be", () => {
    expect(() =>
      parseReviewResponse(JSON.stringify({ findings: "none" }), COPY),
    ).toThrow(ReviewParseError);
  });
});

describe("status is computed, not trusted", () => {
  it("calls a review with findings 'issues' even when the model said clean", () => {
    // A model that contradicts itself is believed on the half with evidence.
    const outcome = parseReviewResponse(response([finding()], "clean"), COPY);
    expect(outcome.status).toBe("issues");
  });

  it("calls a review with no findings 'clean' even when the model said issues", () => {
    expect(parseReviewResponse(response([], "issues"), COPY).status).toBe("clean");
  });
});

describe("severity comes from the category (section 6.2)", () => {
  it("overrides a severity the model understated", () => {
    const outcome = parseReviewResponse(
      response([
        finding({
          category: "exclusionary",
          severity: "warn",
          excerpt: "quiet cul-de-sac",
        }),
      ]),
      COPY,
    );
    // exclusionary is block. Letting a model downgrade it would let it decide
    // whether a repair round runs.
    expect(outcome.findings[0]?.severity).toBe("block");
  });

  it("overrides a severity the model overstated", () => {
    const outcome = parseReviewResponse(
      response([finding({ category: "occupant_targeting", severity: "block" })]),
      COPY,
    );
    expect(outcome.findings[0]?.severity).toBe("warn");
  });

  it("lets the model say info, because that is about its own confidence", () => {
    const outcome = parseReviewResponse(
      response([finding({ category: "proxy_language", severity: "info", excerpt: "quiet cul-de-sac" })]),
      COPY,
    );
    expect(outcome.findings[0]?.severity).toBe("info");
  });

  it("falls back to the category when severity is missing or nonsense", () => {
    for (const severity of [undefined, "", "critical", "urgent"]) {
      const outcome = parseReviewResponse(
        response([finding({ severity })]),
        COPY,
      );
      expect(outcome.findings[0]?.severity).toBe(
        CATEGORY_SEVERITY.occupant_targeting,
      );
    }
  });

  it("assigns every category a severity", () => {
    for (const category of FINDING_CATEGORIES) {
      expect(CATEGORY_SEVERITY[category]).toBeDefined();
    }
  });
});

describe("findings that cannot be acted on are discarded", () => {
  it("drops a category that does not exist", () => {
    const outcome = parseReviewResponse(
      response([finding({ category: "vibes" })]),
      COPY,
    );
    expect(outcome.findings).toHaveLength(0);
    expect(outcome.discarded).toBe(1);
    expect(outcome.status).toBe("clean");
  });

  it("drops an excerpt the model invented", () => {
    // Nothing can be repaired against a span that was never written, and a
    // suggestion attached to it would rewrite text that does not exist.
    const outcome = parseReviewResponse(
      response([finding({ excerpt: "ideal for young professionals" })]),
      COPY,
    );
    expect(outcome.findings).toHaveLength(0);
    expect(outcome.discarded).toBe(1);
  });

  it("drops an empty excerpt or explanation", () => {
    expect(
      parseReviewResponse(response([finding({ excerpt: "   " })]), COPY).discarded,
    ).toBe(1);
    expect(
      parseReviewResponse(response([finding({ explanation: "" })]), COPY).discarded,
    ).toBe(1);
  });

  it("keeps an excerpt whose quotes or spacing were normalised", () => {
    const copy = "A “bright” family room — recently redecorated.";
    const outcome = parseReviewResponse(
      response([
        finding({
          category: "unverified_claim",
          excerpt: 'a "bright" family room - recently  redecorated.',
        }),
      ]),
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
    expect(outcome.discarded).toBe(0);
  });

  it("counts what it discarded rather than hiding it", () => {
    const outcome = parseReviewResponse(
      response([
        finding(),
        finding({ category: "nonsense" }),
        finding({ excerpt: "not in the copy at all" }),
      ]),
      COPY,
    );
    expect(outcome.findings).toHaveLength(1);
    expect(outcome.discarded).toBe(2);
  });
});

describe("suggestion", () => {
  it("is null rather than an empty string", () => {
    for (const suggestion of [null, undefined, "  "]) {
      const outcome = parseReviewResponse(
        response([finding({ suggestion })]),
        COPY,
      );
      expect(outcome.findings[0]?.suggestion).toBeNull();
    }
  });
});

describe("what triggers a repair (section 6.1)", () => {
  function make(severity: Finding["severity"]): Finding {
    return {
      category: "occupant_targeting",
      severity,
      excerpt: "x",
      explanation: "y",
      suggestion: null,
    };
  }

  it("repairs on block and on warn", () => {
    // The agent never sees findings, so "let the user decide" is not an option.
    expect(needsRepair([make("block")])).toBe(true);
    expect(needsRepair([make("warn")])).toBe(true);
  });

  it("does not repair on info alone", () => {
    expect(needsRepair([make("info")])).toBe(false);
    expect(needsRepair([])).toBe(false);
  });

  it("marks for attention only on a remaining block (section 6.4)", () => {
    expect(hasBlocking([make("block")])).toBe(true);
    expect(hasBlocking([make("warn"), make("info")])).toBe(false);
  });
});

describe("decideRound: the control flow of section 6.1", () => {
  function make(severity: Finding["severity"]): Finding {
    return {
      category: severity === "block" ? "unverified_claim" : "occupant_targeting",
      severity,
      excerpt: "x",
      explanation: "y",
      suggestion: null,
    };
  }

  it("accepts a clean round", () => {
    expect(decideRound(0, [])).toEqual({ action: "accept" });
  });

  it("accepts when only info remains", () => {
    expect(decideRound(0, [make("info")])).toEqual({ action: "accept" });
    expect(decideRound(2, [make("info")])).toEqual({ action: "accept" });
  });

  it("repairs while a round is left", () => {
    expect(decideRound(0, [make("warn")])).toEqual({ action: "repair" });
    expect(decideRound(1, [make("block")])).toEqual({ action: "repair" });
  });

  it("stops at the cap, whatever is still on the list", () => {
    // Two repair rounds, then delivery. There is no third.
    expect(decideRound(MAX_REPAIR_ROUNDS, [make("warn")])).toEqual({
      action: "deliver",
      needsAttention: false,
    });
    expect(decideRound(MAX_REPAIR_ROUNDS, [make("block")])).toEqual({
      action: "deliver",
      needsAttention: true,
    });
  });

  it("never repairs past the cap, even for a round number it should not see", () => {
    expect(decideRound(9, [make("block")]).action).toBe("deliver");
  });

  it("marks attention only for a surviving block (section 6.4)", () => {
    const warned = decideRound(MAX_REPAIR_ROUNDS, [make("warn"), make("info")]);
    expect(warned).toEqual({ action: "deliver", needsAttention: false });
  });

  it("caps repairs at two", () => {
    expect(MAX_REPAIR_ROUNDS).toBe(2);
  });
});
