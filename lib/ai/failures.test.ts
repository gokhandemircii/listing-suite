import { describe, expect, it } from "vitest";

import { groupFailures, isPermanentFailure } from "./failures";

describe("groupFailures", () => {
  it("prints one shared reason once, not once per output", () => {
    // The whole fan-out fails together when the account runs out of credit.
    const grouped = groupFailures([
      { type: "İlan metni", message: "Bakiye kalmadı." },
      { type: "Kısa açıklama", message: "Bakiye kalmadı." },
      { type: "WhatsApp mesajı", message: "Bakiye kalmadı." },
    ]);

    expect(grouped).toEqual([
      {
        message: "Bakiye kalmadı.",
        types: ["İlan metni", "Kısa açıklama", "WhatsApp mesajı"],
      },
    ]);
  });

  it("keeps distinct reasons apart, in the order they first appeared", () => {
    const grouped = groupFailures([
      { type: "İlan metni", message: "Çok uzun sürdü." },
      { type: "Kısa açıklama", message: "Bakiye kalmadı." },
      { type: "E-posta", message: "Çok uzun sürdü." },
    ]);

    expect(grouped.map((entry) => entry.message)).toEqual([
      "Çok uzun sürdü.",
      "Bakiye kalmadı.",
    ]);
    expect(grouped[0].types).toEqual(["İlan metni", "E-posta"]);
  });

  it("returns nothing when nothing failed", () => {
    expect(groupFailures([])).toEqual([]);
  });
});

describe("isPermanentFailure", () => {
  it("recognises the out-of-credit message, which no retry can fix", () => {
    expect(
      isPermanentFailure(
        "Metin üretimi şu anda kullanılamıyor. Hesapta bakiye kalmadığı için " +
          "yeni metin yazılamıyor; tekrar denemek sonucu değiştirmez.",
      ),
    ).toBe(true);
  });

  it("leaves an ordinary failure retryable", () => {
    expect(isPermanentFailure("Bu işlem çok uzun sürdü. Lütfen tekrar deneyin.")).toBe(
      false,
    );
  });
});
