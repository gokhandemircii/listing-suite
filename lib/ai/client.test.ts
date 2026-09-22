import { describe, expect, it } from "vitest";

import { AiError, MODELS, requestShape } from "./client";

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
