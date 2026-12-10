import { describe, expect, it } from "vitest";

import { stripEnvelope } from "./assemble";

describe("stripEnvelope", () => {
  it("drops the frame the model was handed and echoed back", () => {
    // Exactly what a live repair returned: the label and the old hyphen
    // fences, printed as if they were part of the listing.
    const answer = ["COPY", "---", "Kadıköy'de 3+1 bir daire.", "---"].join("\n");

    expect(stripEnvelope(answer)).toBe("Kadıköy'de 3+1 bir daire.");
  });

  it("drops the current markers wherever the answer starts", () => {
    const answer = [
      "=== BEGIN COPY ===",
      "Alsancak'ta 1+1 bir daire.",
      "=== END COPY ===",
    ].join("\n");

    expect(stripEnvelope(answer)).toBe("Alsancak'ta 1+1 bir daire.");
  });

  it("keeps the separators a caption set puts between its variants", () => {
    // The reason the frame could not stay a line of hyphens: this one is
    // content, and the parser splits on it.
    const captions = ["Birinci metin.", "---", "İkinci metin.", "---", "Üçüncü."].join(
      "\n",
    );

    expect(stripEnvelope(captions)).toBe(captions);
  });

  it("strips the frame without touching the separators inside it", () => {
    const answer = ["COPY", "---", "Birinci.", "---", "İkinci.", "---"].join("\n");

    expect(stripEnvelope(answer)).toBe("Birinci.\n---\nİkinci.");
  });

  it("leaves an ordinary answer alone", () => {
    const text = "SUBJECT: Yeni ilan\nBODY:\nMerhaba.";

    expect(stripEnvelope(text)).toBe(text);
  });
});
