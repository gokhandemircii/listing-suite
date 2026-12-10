import { describe, expect, it } from "vitest";

import Anthropic from "@anthropic-ai/sdk";

import {
  AiError,
  MODELS,
  isBillingFailure,
  requestShape,
  toAiError,
} from "./client";

describe("requestShape", () => {
  it("sends effort and adaptive thinking to Sonnet 5", () => {
    expect(requestShape(MODELS.generation, "high", true)).toEqual({
      output_config: { effort: "high" },
      thinking: { type: "adaptive" },
    });
  });

  it("keeps effort when thinking is off on a model that takes it", () => {
    expect(requestShape(MODELS.review, "low", false)).toEqual({
      output_config: { effort: "low" },
    });
  });

  it("sends neither to the extraction model, which rejects both with a 400", () => {
    // The first live run failed every claim extraction on exactly this.
    expect(requestShape(MODELS.extraction, "low", false)).toEqual({});
  });

  it("refuses thinking on the extraction model rather than dropping it silently", () => {
    expect(() => requestShape(MODELS.extraction, "high", true)).toThrow(AiError);
  });
});

describe("toAiError", () => {
  const body = {
    type: "error",
    error: {
      type: "invalid_request_error",
      message:
        "Your credit balance is too low to access the Anthropic API. " +
        "Please go to Plans & Billing to upgrade or purchase credits.",
    },
  };

  // The SDK builds `message` from the body, so the body is what the classifier
  // actually reads.
  function badRequest(errorBody: object) {
    return new Anthropic.BadRequestError(
      400,
      errorBody,
      `400 ${JSON.stringify(errorBody)}`,
      new Headers(),
    );
  }

  it("tells the agent the account is out of credit, not that it should retry", () => {
    // Anthropic bills through a 400, so this arrived as a malformed request and
    // the agent was asked to retry something that could never succeed.
    const mapped = toAiError(badRequest(body));

    expect(mapped.retryable).toBe(false);
    expect(mapped.userMessage).toContain("bakiye");
    expect(mapped.userMessage).not.toContain("tekrar deneyin");
  });

  it("still treats a genuinely malformed request as one", () => {
    const mapped = toAiError(
      badRequest({
        type: "error",
        error: { type: "invalid_request_error", message: "messages.0.content: field required" },
      }),
    );

    expect(mapped.userMessage).toContain("tekrar deneyin");
  });
});

describe("isBillingFailure", () => {
  it("matches the sentence Anthropic actually returns", () => {
    expect(
      isBillingFailure("Your credit balance is too low to access the Anthropic API."),
    ).toBe(true);
  });

  it("does not match an ordinary request error", () => {
    expect(isBillingFailure("messages.0.content: field required")).toBe(false);
  });
});
