import { describe, expect, it } from "vitest";

import { bundleFileName, buildOutputBundle } from "./bundle";

describe("buildOutputBundle", () => {
  it("labels every section", () => {
    const text = buildOutputBundle(
      [
        { label: "İlan metni", body: "Ferah bir daire." },
        { label: "WhatsApp mesajı", body: "Merhaba, bu daireyi gördünüz mü?" },
      ],
      "",
    );

    expect(text).toContain("İlan metni");
    expect(text).toContain("WhatsApp mesajı");
    expect(text.indexOf("İlan metni")).toBeLessThan(
      text.indexOf("WhatsApp mesajı"),
    );
  });

  it("carries the system lines under every body (K6, K7)", () => {
    const text = buildOutputBundle(
      [
        { label: "Bir", body: "Birinci metin." },
        { label: "İki", body: "İkinci metin." },
      ],
      "Örnek Emlak · Yetki belgesi no 1234",
    );

    expect(text.match(/Yetki belgesi no 1234/g)).toHaveLength(2);
  });

  it("is empty for a listing with nothing written yet", () => {
    expect(buildOutputBundle([], "blok")).toBe("");
  });

  it("separates the sections so a paste stays readable", () => {
    const text = buildOutputBundle(
      [
        { label: "Bir", body: "a" },
        { label: "İki", body: "b" },
      ],
      "",
    );
    expect(text).toContain("\n\n\n");
  });
});

describe("bundleFileName", () => {
  it("uses the slug", () => {
    expect(bundleFileName("moda-cad-12-kadikoy", "tr")).toBe(
      "moda-cad-12-kadikoy-metinler.txt",
    );
  });

  it("names the language when it is not Turkish", () => {
    expect(bundleFileName("moda-cad-12", "en")).toBe("moda-cad-12-texts-en.txt");
  });

  it("drops anything a file system would refuse", () => {
    expect(bundleFileName("moda/cad: 12", "tr")).toBe("modacad12-metinler.txt");
  });

  it("falls back rather than producing a nameless file", () => {
    expect(bundleFileName("ş/ç", "tr")).toBe("ilan-metinler.txt");
  });
});
