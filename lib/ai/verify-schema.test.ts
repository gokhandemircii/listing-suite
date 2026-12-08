import { describe, expect, it } from "vitest";

import { formatInteriorArea } from "@/lib/units/convert";
import { formatPrice } from "@/lib/money/format";

import type { ListingContext } from "./context";
import type { Finding } from "./standards-schema";
import {
  ClaimParseError,
  mergeFindings,
  parseAssertedNumber,
  parseClaimResponse,
  verifyClaims,
  yearRangeOf,
  type ExtractedClaim,
} from "./verify-schema";

function context(overrides: Partial<ListingContext> = {}): ListingContext {
  return {
    address: {
      countryCode: "TR",
      adminArea: "İstanbul",
      locality: "Kadıköy",
      postalCode: "34710",
      line: "Moda Caddesi 12",
    },
    propertyType: "apartment",
    listingKind: "sale",
    specs: { beds: 3, baths: 2, rooms: 4, areaSqm: 135, yearBuilt: 2016 },
    unitPreference: "metric",
    price: { minorUnits: 875_000_000, currencyCode: "TRY" },
    features: [
      {
        slug: "attached_garage",
        label: "Kapalı garaj",
        category: "exterior",
        value: { kind: "number", amount: 2, unit: "car" },
      },
      {
        slug: "heating_type",
        label: "Isıtma tipi",
        category: "systems",
        value: { kind: "enum", option: "heat_pump" },
      },
      { slug: "bay_window", label: "Cumba", category: "interior" },
    ],
    photos: [],
    agent: { name: "Ayşe Yılmaz" },
    disclosureBlock: "Yılmaz Gayrimenkul",
    ...overrides,
  };
}

function claim(overrides: Partial<ExtractedClaim> = {}): ExtractedClaim {
  return {
    text: "iki araçlık garaj",
    verifiable: true,
    supportedBy: "attached_garage",
    assertedValue: "iki",
    qualifier: null,
    ...overrides,
  };
}

const COPY =
  "3 yatak odalı, iki araçlık garajı, cumbası ve ısı pompası olan bir daire. " +
  "2016 yapımı, 135 m², ₺8.750.000. Kaçırılmayacak bir fırsat, mutlaka görülmeli. " +
  "Mutfakta granit tezgâh var ve çevresinde çok iyi okullar bulunuyor.";

describe("parseClaimResponse", () => {
  it("reads claims and normalises the optional fields", () => {
    const claims = parseClaimResponse(
      JSON.stringify({
        claims: [
          {
            text: "iki araçlık garaj",
            verifiable: true,
            supported_by: "attached_garage",
            asserted_value: 2,
          },
          { text: "kaçırılmayacak bir fırsat", verifiable: false },
        ],
      }),
    );

    expect(claims[0]).toEqual({
      text: "iki araçlık garaj",
      verifiable: true,
      supportedBy: "attached_garage",
      assertedValue: "2",
      qualifier: null,
    });
    expect(claims[1]).toEqual({
      text: "kaçırılmayacak bir fırsat",
      verifiable: false,
      supportedBy: null,
      assertedValue: null,
      qualifier: null,
    });
  });

  it("reads the qualifier kind, and anything unfamiliar as other", () => {
    const claims = parseClaimResponse(
      JSON.stringify({
        claims: [
          {
            text: "arka tarafta",
            verifiable: true,
            supported_by: "private_garden",
            qualifier: "position",
          },
          {
            text: "etrafı çevrili",
            verifiable: true,
            supported_by: "private_garden",
            qualifier: "fencing",
          },
          {
            text: "bir bahçe",
            verifiable: true,
            supported_by: "private_garden",
            qualifier: null,
          },
        ],
      }),
    );
    expect(claims.map((c) => c.qualifier)).toEqual(["position", "other", null]);
  });

  it("recovers from a code fence", () => {
    const raw = "```json\n" + JSON.stringify({ claims: [] }) + "\n```";
    expect(parseClaimResponse(raw)).toEqual([]);
  });

  it("throws on anything that is not the expected shape", () => {
    expect(() => parseClaimResponse("nope")).toThrow(ClaimParseError);
    expect(() => parseClaimResponse(JSON.stringify({ claims: [{}] }))).toThrow(
      ClaimParseError,
    );
  });
});

describe("parseAssertedNumber", () => {
  it("reads digits and Turkish number words", () => {
    expect(parseAssertedNumber("2")).toBe(2);
    expect(parseAssertedNumber("iki")).toBe(2);
    expect(parseAssertedNumber("Üç")).toBe(3);
    expect(parseAssertedNumber("dört")).toBe(4);
  });

  it("reads a figure grouped and pointed the Turkish way", () => {
    // "." groups and "," is the decimal point. Reading these by the English
    // rule turned 8.750.000 lira into 8,75 and raised a finding against a
    // number the listing records.
    expect(parseAssertedNumber("8.750.000")).toBe(8_750_000);
    expect(parseAssertedNumber("1.292")).toBe(1292);
    expect(parseAssertedNumber("2,5")).toBe(2.5);
  });

  it("returns null when there is no number in it", () => {
    expect(parseAssertedNumber("birkaç")).toBeNull();
    expect(parseAssertedNumber("")).toBeNull();
    expect(parseAssertedNumber("garaj")).toBeNull();
  });

  it("reads a number word through its suffix", () => {
    // Turkish attaches the noun's ending to the number word: "iki araçlık",
    // "üçü", "beşte". The digits behind them do not change.
    expect(parseAssertedNumber("iki araçlık")).toBe(2);
    expect(parseAssertedNumber("üçü")).toBe(3);
    expect(parseAssertedNumber("3 araçlık")).toBe(3);
  });

  it("reads numbers written out for a script read aloud", () => {
    expect(parseAssertedNumber("dört yüz elli bin lira")).toBe(450_000);
    expect(parseAssertedNumber("sekiz milyon yedi yüz elli bin")).toBe(8_750_000);
    expect(parseAssertedNumber("yüz otuz beş metrekare")).toBe(135);
    expect(parseAssertedNumber("iki buçuk")).toBe(2.5);
    expect(parseAssertedNumber("bir milyon")).toBe(1_000_000);
  });

  it("reads shorthand for thousands and millions", () => {
    expect(parseAssertedNumber("450 bin TL")).toBe(450_000);
    expect(parseAssertedNumber("1,2 milyon")).toBe(1_200_000);
    expect(parseAssertedNumber("8,75 milyon")).toBe(8_750_000);
  });

  it("does not read the m of a square metre as a million", () => {
    expect(parseAssertedNumber("135 m²")).toBe(135);
    expect(parseAssertedNumber("135 m2")).toBe(135);
    expect(parseAssertedNumber("135 metrekare")).toBe(135);
  });
});

describe("puffery is never checked (section 6.2)", () => {
  it("counts it and produces no finding", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "Kaçırılmayacak bir fırsat",
          verifiable: false,
          supportedBy: null,
          assertedValue: null,
        }),
        claim({
          text: "mutlaka görülmeli",
          verifiable: false,
          supportedBy: null,
          assertedValue: null,
        }),
      ],
      context(),
      COPY,
    );

    expect(outcome.findings).toHaveLength(0);
    expect(outcome.puffery).toBe(2);
  });
});

describe("claims with nothing behind them", () => {
  it("flags a claim resting on nothing", () => {
    const outcome = verifyClaims(
      [claim({ text: "çok iyi okullar", supportedBy: null, assertedValue: null })],
      context(),
      COPY,
    );

    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.category).toBe("unverified_claim");
    expect(outcome.findings[0]?.severity).toBe("block");
    expect(outcome.findings[0]?.excerpt).toBe("çok iyi okullar");
  });

  it("flags a claim naming a feature the listing does not have", () => {
    const outcome = verifyClaims(
      [claim({ text: "granit tezgâh", supportedBy: "stone_worktops", assertedValue: null })],
      context(),
      COPY,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("accepts a feature the listing does have", () => {
    const outcome = verifyClaims(
      [claim({ text: "cumbası", supportedBy: "bay_window", assertedValue: null })],
      context(),
      COPY,
    );
    expect(outcome.findings).toHaveLength(0);
  });
});

describe("the number has to match too (section 5)", () => {
  it("accepts the recorded quantity, written as a word or a digit", () => {
    for (const assertedValue of ["iki", "2", "İki", "iki araçlık"]) {
      const outcome = verifyClaims([claim({ assertedValue })], context(), COPY);
      expect(outcome.findings, assertedValue).toHaveLength(0);
    }
  });

  it("flags a quantity the listing does not record", () => {
    // The case section 5 names: a three-car garage when the value is 2.
    const outcome = verifyClaims(
      [claim({ text: "iki araçlık garaj", assertedValue: "üç" })],
      context(),
      COPY,
    );

    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.explanation).toContain("2 olarak kayıtlı");
  });

  it("flags a quantity attached to a feature that has none", () => {
    const outcome = verifyClaims(
      [claim({ text: "cumbası", supportedBy: "bay_window", assertedValue: "iki" })],
      context(),
      COPY,
    );

    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.explanation).toContain("bir sayı olmadan");
  });

  it("compares an enum option against the name the agent and the model see", () => {
    // The catalog stores "heat_pump"; everyone involved reads "Isı pompası".
    // Checking the copy against the slug alone would flag every correct
    // Turkish sentence about the heating.
    expect(
      verifyClaims(
        [
          claim({
            text: "ısı pompası",
            supportedBy: "heating_type",
            assertedValue: "ısı pompası",
          }),
        ],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(0);

    expect(
      verifyClaims(
        [
          claim({
            text: "ısı pompası",
            supportedBy: "heating_type",
            assertedValue: "doğalgaz",
          }),
        ],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(1);
  });
});

describe("specs", () => {
  it("accepts a matching count and flags a wrong one", () => {
    expect(
      verifyClaims(
        [claim({ text: "3 yatak odalı", supportedBy: "beds", assertedValue: "3" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(0);

    expect(
      verifyClaims(
        [claim({ text: "3 yatak odalı", supportedBy: "beds", assertedValue: "dört" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(1);
  });

  it("flags a spec the listing does not carry", () => {
    const outcome = verifyClaims(
      [claim({ text: "2016 yapımı", supportedBy: "year_built", assertedValue: "2016" })],
      context({ specs: { beds: 3 } }),
      COPY,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("compares area against the formatted value the model was given", () => {
    expect(
      verifyClaims(
        [claim({ text: "135 m²", supportedBy: "interior_area", assertedValue: "135 m²" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(0);

    expect(
      verifyClaims(
        [claim({ text: "135 m²", supportedBy: "interior_area", assertedValue: "200 m²" })],
        context(),
        COPY,
      ).findings,
    ).toHaveLength(1);
  });

  it("accepts the area string promptFacts actually produced", () => {
    // Whatever Intl gives for this locale, that is the string the model was
    // handed and the one its copy reproduces.
    const shown = formatInteriorArea(135, "metric");
    const outcome = verifyClaims(
      [claim({ text: shown, supportedBy: "interior_area", assertedValue: shown })],
      context(),
      `Daire ${shown} büyüklüğünde.`,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("compares price the same way", () => {
    const shown = formatPrice(875_000_000, "TRY");
    expect(
      verifyClaims(
        [claim({ text: shown, supportedBy: "price", assertedValue: shown })],
        context(),
        `Fiyat ${shown}.`,
      ).findings,
    ).toHaveLength(0);

    expect(
      verifyClaims(
        [claim({ text: shown, supportedBy: "price", assertedValue: "8.500.000 TL" })],
        context(),
        `Fiyat ${shown}.`,
      ).findings,
    ).toHaveLength(1);
  });
});

describe("the Turkish room pattern", () => {
  // "3+1" says two things at once: three bedrooms, and four rooms counting the
  // living room. The extractor is asked to split it; the verifier reads it
  // whole as well, because comparing the 3 against a recorded room count of 4
  // would call a true listing false.
  it("reads the bedroom count out of a compound", () => {
    const outcome = verifyClaims(
      [claim({ text: "3+1", supportedBy: "beds", assertedValue: "3+1" })],
      context(),
      "3+1 daire.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("reads the room total out of the same compound", () => {
    const outcome = verifyClaims(
      [claim({ text: "3+1", supportedBy: "rooms", assertedValue: "3+1" })],
      context(),
      "3+1 daire.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("still flags a compound that does not match", () => {
    const outcome = verifyClaims(
      [claim({ text: "4+1", supportedBy: "beds", assertedValue: "4+1" })],
      context(),
      "4+1 daire.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("accepts the halves the extractor was asked to return", () => {
    const outcome = verifyClaims(
      [
        claim({ text: "3+1", supportedBy: "beds", assertedValue: "3" }),
        claim({ text: "3+1", supportedBy: "rooms", assertedValue: "4" }),
      ],
      context(),
      "3+1 daire.",
    );
    expect(outcome.findings).toHaveLength(0);
  });
});

describe("the same value written another way is the same claim", () => {
  it("accepts a quantity carrying the noun's suffix", () => {
    const outcome = verifyClaims(
      [claim({ text: "iki araçlık garaj", assertedValue: "iki araçlık" })],
      context(),
      COPY,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts a price written out in words", () => {
    const copy = "Sekiz milyon yedi yüz elli bin lira.";
    const outcome = verifyClaims(
      [
        claim({
          text: "Sekiz milyon yedi yüz elli bin lira",
          supportedBy: "price",
          assertedValue: "sekiz milyon yedi yüz elli bin lira",
        }),
      ],
      context(),
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts a price written with the currency spelled out", () => {
    const copy = "Fiyatı 8.750.000 TL.";
    const outcome = verifyClaims(
      [claim({ text: "8.750.000 TL", supportedBy: "price", assertedValue: "8.750.000 TL" })],
      context(),
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts an area written out in words", () => {
    const copy = "Yüz otuz beş metrekare, 3 yatak odası.";
    const outcome = verifyClaims(
      [
        claim({
          text: "Yüz otuz beş metrekare",
          supportedBy: "interior_area",
          assertedValue: "yüz otuz beş metrekare",
        }),
      ],
      context(),
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts a lot area that differs only in trailing zeros", () => {
    const withLot = context({ specs: { beds: 3, lotSqm: 10_000 } });
    const outcome = verifyClaims(
      [claim({ text: "1 ha", supportedBy: "lot_area", assertedValue: "1 ha" })],
      withLot,
      "1 ha arsa üzerinde.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("still flags a different number written in words", () => {
    const copy = "Sekiz milyon lira.";
    const outcome = verifyClaims(
      [
        claim({
          text: "Sekiz milyon lira",
          supportedBy: "price",
          assertedValue: "sekiz milyon lira",
        }),
      ],
      context(),
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("the same number in another unit or currency is a different claim", () => {
  it("flags square feet against a recorded area in square metres", () => {
    const outcome = verifyClaims(
      [claim({ text: "135 ft²", supportedBy: "interior_area", assertedValue: "135 ft²" })],
      context(),
      "135 ft² daire.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags dollars against a price recorded in lira", () => {
    const outcome = verifyClaims(
      [claim({ text: "$8.750.000", supportedBy: "price", assertedValue: "$8.750.000" })],
      context(),
      "Fiyat $8.750.000.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("does not demand a currency the copy left out", () => {
    const outcome = verifyClaims(
      [claim({ text: "8.750.000", supportedBy: "price", assertedValue: "8.750.000" })],
      context(),
      "Fiyat 8.750.000.",
    );
    expect(outcome.findings).toHaveLength(0);
  });
});

describe("claims that cannot be acted on", () => {
  it("drops a span that is not in the copy", () => {
    const outcome = verifyClaims(
      [claim({ text: "ısıtmalı yüzme havuzu", supportedBy: null, assertedValue: null })],
      context(),
      COPY,
    );

    expect(outcome.findings).toHaveLength(0);
    expect(outcome.discarded).toBe(1);
  });
});

describe("mergeFindings", () => {
  function make(overrides: Partial<Finding> = {}): Finding {
    return {
      category: "unverified_claim",
      severity: "block",
      excerpt: "çok iyi okullar",
      explanation: "İlan bilgilerinde yok.",
      suggestion: null,
      ...overrides,
    };
  }

  it("keeps one finding when both nets caught the same thing", () => {
    expect(mergeFindings([make()], [make()])).toHaveLength(1);
  });

  it("ignores case and surrounding space when comparing spans", () => {
    expect(
      mergeFindings([make()], [make({ excerpt: "  Çok İyi Okullar " })]),
    ).toHaveLength(1);
  });

  it("keeps both when one span carries two different problems", () => {
    // Section 6.2 expects this: "seçkin site sakinleri" is a claim AND proxy
    // language, and both belong in the record.
    const merged = mergeFindings(
      [make({ category: "proxy_language", severity: "warn" })],
      [make({ category: "unverified_claim" })],
    );
    expect(merged).toHaveLength(2);
  });

  it("keeps findings on different spans", () => {
    expect(mergeFindings([make()], [make({ excerpt: "yeni çatı" })])).toHaveLength(2);
  });

  it("puts the review findings first", () => {
    const merged = mergeFindings(
      [make({ excerpt: "birinci" })],
      [make({ excerpt: "ikinci" })],
    );
    expect(merged[0]?.excerpt).toBe("birinci");
  });
});

describe("additions to a feature are checked against its qualifiers", () => {
  const GARDEN_COPY =
    "Arka tarafta, güneye bakan özel bir bahçe, etrafı çevrili bir teras ve " +
    "evin tamamında parke.";

  const withQualifiers = context({
    features: [
      {
        slug: "private_garden",
        label: "Özel bahçe",
        category: "exterior",
        qualifiers: { position: "rear", orientation: "south" },
      },
      { slug: "patio", label: "Teras", category: "exterior" },
      { slug: "hardwood_floors", label: "Parke", category: "interior" },
    ],
  });

  const addition = (overrides: Partial<ExtractedClaim>) =>
    claim({ supportedBy: "private_garden", assertedValue: null, ...overrides });

  it("accepts a position and orientation the agent recorded", () => {
    const outcome = verifyClaims(
      [
        addition({ text: "Arka tarafta", qualifier: "position", assertedValue: "arka tarafta" }),
        addition({ text: "güneye bakan", qualifier: "orientation", assertedValue: "güneye bakan" }),
      ],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("flags a position that contradicts the recorded one", () => {
    const outcome = verifyClaims(
      [addition({ text: "bahçe", qualifier: "position", assertedValue: "ön tarafta" })],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.explanation).toContain("arka tarafta");
  });

  it("flags an addition the agent did not record", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "evin tamamında",
          supportedBy: "hardwood_floors",
          assertedValue: "evin tamamında",
          qualifier: "extent",
        }),
      ],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.explanation).toBe(
      "İlan bilgilerinde Parke için ne kadarını kapsadığı kaydı yok.",
    );
  });

  it("always flags an addition no qualifier can record", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "etrafı çevrili bir teras",
          supportedBy: "patio",
          assertedValue: "etrafı çevrili",
          qualifier: "other",
        }),
      ],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags an addition to a feature the listing does not have", () => {
    const outcome = verifyClaims(
      [claim({ text: "Arka tarafta", supportedBy: "decking", qualifier: "position" })],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags words that name no option it can check", () => {
    const outcome = verifyClaims(
      [addition({ text: "bahçe", qualifier: "orientation", assertedValue: "güneşli" })],
      withQualifiers,
      GARDEN_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("compass and wrapped enum options", () => {
  const aspect = context({
    features: [
      {
        slug: "aspect",
        label: "Cephe",
        category: "exterior",
        value: { kind: "enum", option: "south_west" },
      },
      {
        slug: "glazing",
        label: "Cam",
        category: "systems",
        value: { kind: "enum", option: "double" },
      },
      {
        slug: "heating_type",
        label: "Isıtma tipi",
        category: "systems",
        value: { kind: "enum", option: "heat_pump" },
      },
    ],
  });
  const copy = "Güneybatı cepheli, çift camlı, hava kaynaklı ısı pompası ile ısıtılıyor.";

  it("accepts a compass point written as copy writes it", () => {
    for (const assertedValue of ["güneybatı cepheli", "güneybatı", "Güney-batı"]) {
      const outcome = verifyClaims(
        [claim({ text: "Güneybatı cepheli", supportedBy: "aspect", assertedValue })],
        aspect,
        copy,
      );
      expect(outcome.findings, assertedValue).toHaveLength(0);
    }
  });

  it("never takes a neighbouring point for the recorded one", () => {
    const outcome = verifyClaims(
      [claim({ text: "Güneybatı cepheli", supportedBy: "aspect", assertedValue: "güney" })],
      aspect,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("accepts an option carrying a suffix and a filler word", () => {
    const outcome = verifyClaims(
      [claim({ text: "çift camlı", supportedBy: "glazing", assertedValue: "çift camlı" })],
      aspect,
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts an option stated without the noun its label repeats", () => {
    // "Çift cam" is the label; copy says "çift camlı" and the extractor records
    // the value as "çift", because the noun is already the feature's name.
    // Demanding every word of the label produced a finding that contradicted
    // itself: "Cam Çift cam olarak kayıtlı, çift değil."
    for (const assertedValue of ["çift", "çifti", "cam"]) {
      const outcome = verifyClaims(
        [claim({ text: "çift camlı", supportedBy: "glazing", assertedValue })],
        aspect,
        copy,
      );
      expect(outcome.findings, assertedValue).toHaveLength(0);
    }
  });

  it("still flags a word the label does not contain", () => {
    const outcome = verifyClaims(
      [claim({ text: "üçlü camlı", supportedBy: "glazing", assertedValue: "üçlü" })],
      aspect,
      "Güneybatı cepheli, üçlü camlı bir daire.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags an option with more in it than was recorded", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "hava kaynaklı ısı pompası",
          supportedBy: "heating_type",
          assertedValue: "hava kaynaklı ısı pompası",
        }),
      ],
      aspect,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("a qualifier stated without its kind", () => {
  const placed = context({
    features: [
      {
        slug: "private_garden",
        label: "Özel bahçe",
        category: "exterior",
        qualifiers: { position: "rear", orientation: "south" },
      },
      { slug: "bay_window", label: "Cumba", category: "interior" },
    ],
  });
  const copy = "Arka tarafta güneye bakan bir bahçe ve ön tarafta bir cumba.";

  it("accepts it when it matches what was recorded", () => {
    for (const assertedValue of ["güneye bakan", "arka tarafta", "güneye bakan arka"]) {
      const outcome = verifyClaims(
        [
          claim({
            text: "Arka tarafta güneye bakan bir bahçe",
            supportedBy: "private_garden",
            assertedValue,
          }),
        ],
        placed,
        copy,
      );
      expect(outcome.findings, assertedValue).toHaveLength(0);
    }
  });

  it("flags it when it contradicts what was recorded", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "Arka tarafta güneye bakan bir bahçe",
          supportedBy: "private_garden",
          assertedValue: "kuzeye bakan",
        }),
      ],
      placed,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags it on a feature that records none", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "ön tarafta bir cumba",
          supportedBy: "bay_window",
          assertedValue: "ön tarafta",
        }),
      ],
      placed,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.explanation).toBe(
      "İlan bilgilerinde Cumba için nerede olduğu kaydı yok.",
    );
  });
});

describe("a bare qualifier span the extractor did not attach", () => {
  const placed = context({
    features: [
      {
        slug: "private_garden",
        label: "Özel bahçe",
        category: "exterior",
        qualifiers: { position: "rear", orientation: "south" },
      },
      {
        slug: "detached_garage",
        label: "Müstakil garaj",
        category: "exterior",
        value: { kind: "number", amount: 2, unit: "car" },
        qualifiers: { position: "side" },
      },
      { slug: "patio", label: "Teras", category: "exterior" },
      { slug: "underfloor_heating", label: "Yerden ısıtma", category: "interior" },
      {
        slug: "hardwood_floors",
        label: "Parke",
        category: "interior",
        qualifiers: { extent: "partial" },
      },
    ],
  });

  const bare = (text: string) =>
    claim({ text, supportedBy: null, assertedValue: null, qualifier: null });

  it("is supported when its clause names a feature that records exactly that", () => {
    const copy =
      "Dışarıda özel bahçe arka tarafta yer alıyor, müstakil garaj yan tarafta bulunuyor. " +
      "Parke bazı odalarda mevcut.";
    const outcome = verifyClaims(
      [bare("arka tarafta yer alıyor"), bare("yan tarafta bulunuyor"), bare("bazı odalarda")],
      placed,
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("stays flagged when its clause names a feature that records something else", () => {
    // The garden is recorded at the rear. Putting it at the side is wrong even
    // though something else on the listing is at the side.
    const copy = "Özel bahçe yan tarafta, müstakil garaj arka tarafta.";
    const outcome = verifyClaims([bare("yan tarafta")], placed, copy);
    expect(outcome.findings).toHaveLength(1);
  });

  it("stays flagged when its clause names a feature that records nothing", () => {
    const copy = "Teras yan tarafta, müstakil garaj da var.";
    const outcome = verifyClaims([bare("yan tarafta")], placed, copy);
    expect(outcome.findings).toHaveLength(1);
  });

  it("stays flagged when the span says more than a qualifier", () => {
    const copy = "Müstakil garaj yan tarafta, elektrikli kapısıyla birlikte.";
    const outcome = verifyClaims([bare("yan tarafta, elektrikli kapısıyla")], placed, copy);
    expect(outcome.findings).toHaveLength(1);
  });

  it("stays flagged when the extent was never recorded", () => {
    const copy = "Yerden ısıtma evin tamamında.";
    const outcome = verifyClaims([bare("evin tamamında")], placed, copy);
    expect(outcome.findings).toHaveLength(1);
  });

  it("stays flagged when its clause names no feature at all", () => {
    const copy = "Güneye bakıyor.";
    const outcome = verifyClaims([bare("Güneye bakıyor")], placed, copy);
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("the address is the listing's own", () => {
  const addressed = context();
  const copy = "Randevu için adres: Moda Caddesi 12, Kadıköy, 34710. Kadıköy’de merkezi konum.";

  it("accepts a postcode the extractor left unattached", () => {
    const outcome = verifyClaims(
      [claim({ text: "34710", supportedBy: null, assertedValue: null })],
      addressed,
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts part of the recorded address", () => {
    const outcome = verifyClaims(
      [claim({ text: "Moda Caddesi", supportedBy: "address_line", assertedValue: "Moda Caddesi" })],
      addressed,
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts a place name carrying its suffix", () => {
    // Turkish attaches the case ending to the name itself: the copy writes
    // "Kadıköy'de" where the listing records "Kadıköy". Comparing the two as
    // strings made the district an unsupported claim, and the repair pass
    // took the location out of the copy.
    const outcome = verifyClaims(
      [claim({ text: "Kadıköy’de", supportedBy: "locality", assertedValue: "Kadıköy’de" })],
      addressed,
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("accepts a place name written without its diacritics", () => {
    const outcome = verifyClaims(
      [claim({ text: "Kadıköy", supportedBy: "locality", assertedValue: "Kadikoy" })],
      addressed,
      copy,
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("flags a different postcode that shares digits with the right one", () => {
    const outcome = verifyClaims(
      [claim({ text: "34710", supportedBy: "postal_code", assertedValue: "34730" })],
      addressed,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags a postcode when the listing records none", () => {
    const noPostcode = context({
      address: { countryCode: "TR", locality: "Kadıköy", line: "Moda Caddesi 12" },
    });
    const outcome = verifyClaims(
      [claim({ text: "34710", supportedBy: "postal_code", assertedValue: "34710" })],
      noPostcode,
      copy,
    );
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("decades and centuries are years", () => {
  const built = (yearBuilt: number) =>
    context({ specs: { beds: 3, baths: 2, areaSqm: 135, yearBuilt } });

  it("reads the ranges", () => {
    expect(yearRangeOf("1990'lar")).toEqual([1990, 1999]);
    // The suffix harmonises with the stem: "lar" after a back vowel, "ler"
    // after a front one. A 1978 building described as "1970'ler yapimi" was
    // read as a block-level false claim until this was allowed.
    expect(yearRangeOf("1970'ler")).toEqual([1970, 1979]);
    expect(yearRangeOf("1970'ler yapımı")).toEqual([1970, 1979]);
    expect(yearRangeOf("1960'lı yıllar")).toEqual([1960, 1969]);
    expect(yearRangeOf("1930’lı yıllar")).toEqual([1930, 1939]);
    expect(yearRangeOf("20. yüzyıl")).toEqual([1901, 2000]);
    expect(yearRangeOf("19. yy")).toEqual([1801, 1900]);
    expect(yearRangeOf("ferah")).toBeNull();
  });

  it("accepts a decade that contains the recorded year", () => {
    const outcome = verifyClaims(
      [claim({ text: "1990'lar", supportedBy: "year_built", assertedValue: "1990'lar" })],
      built(1995),
      "1990'lar yapımı bir bina.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("flags a decade that does not", () => {
    const outcome = verifyClaims(
      [claim({ text: "1990'lar", supportedBy: "year_built", assertedValue: "1990'lar" })],
      built(2016),
      "1990'lar yapımı bir bina.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("accepts a bare decade the extractor left unattached", () => {
    const outcome = verifyClaims(
      [claim({ text: "1990'lar yapımı", supportedBy: null, assertedValue: null })],
      built(1995),
      "1990'lar yapımı bir bina.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("still wants the exact year when an exact year is claimed", () => {
    const outcome = verifyClaims(
      [claim({ text: "2014 yapımı", supportedBy: "year_built", assertedValue: "2014" })],
      built(2016),
      "2014 yapımı.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("does not let a decade carry other content through", () => {
    const outcome = verifyClaims(
      [claim({ text: "1990'lar tarzı tavan süslemeleri", supportedBy: null, assertedValue: null })],
      built(1995),
      "Özgün 1990'lar tarzı tavan süslemeleri.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags a decade when no build year is recorded", () => {
    const outcome = verifyClaims(
      [claim({ text: "1990'lar", supportedBy: null, assertedValue: null })],
      context({ specs: { beds: 3 } }),
      "1990'lar yapımı bir bina.",
    );
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("aidat", () => {
  const WITH_DUES = {
    monthlyDues: { minorUnits: 175_000, currencyCode: "TRY" },
  };
  const DUES_COPY = "Aylık aidat ₺1.750. Kadıköy'de 3 yatak odalı bir daire.";

  it("passes a figure that matches the recorded service charge", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "₺1.750",
          supportedBy: "monthly_dues",
          assertedValue: "₺1.750",
        }),
      ],
      context(WITH_DUES),
      DUES_COPY,
    );
    expect(outcome.findings).toEqual([]);
  });

  it("blocks a figure that does not", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "₺1.750",
          supportedBy: "monthly_dues",
          assertedValue: "₺950",
        }),
      ],
      context(WITH_DUES),
      DUES_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.category).toBe("unverified_claim");
    expect(outcome.findings[0]?.severity).toBe("block");
  });

  it("blocks any service charge at all when none was recorded", () => {
    // The whole reason the column is nullable. An unrecorded aidat is not a
    // zero aidat, and copy that states either one is stating something the
    // agent never entered.
    const outcome = verifyClaims(
      [claim({ text: "₺1.750", supportedBy: "monthly_dues", assertedValue: "₺1.750" })],
      context(),
      DUES_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.severity).toBe("block");
  });

  it("does not let the price stand in for it", () => {
    // Two money fields in one listing: a sentence about the aidat that rests
    // on `price` would otherwise be checked against ₺8.750.000 and pass or
    // fail for the wrong reason.
    const outcome = verifyClaims(
      [claim({ text: "₺1.750", supportedBy: "price", assertedValue: "₺1.750" })],
      context(WITH_DUES),
      DUES_COPY,
    );
    expect(outcome.findings).toHaveLength(1);
  });
});

describe("satılık against kiralık", () => {
  it("passes a sale that the copy calls satılık", () => {
    const outcome = verifyClaims(
      [claim({ text: "satılıktır", supportedBy: "listing_kind", assertedValue: "satılıktır" })],
      context({ listingKind: "sale" }),
      "Bu daire satılıktır.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("flags a sale the copy offers for rent", () => {
    const outcome = verifyClaims(
      [claim({ text: "kiralıktır", supportedBy: "listing_kind", assertedValue: "kiralıktır" })],
      context({ listingKind: "sale" }),
      "Bu daire kiralıktır.",
    );
    expect(outcome.findings).toHaveLength(1);
    expect(outcome.findings[0]?.category).toBe("unverified_claim");
  });

  it("reads the stem, so a suffix is not a second claim", () => {
    const outcome = verifyClaims(
      [
        claim({
          text: "kiraya verilecektir",
          supportedBy: "listing_kind",
          assertedValue: "kiraya verilecektir",
        }),
      ],
      context({ listingKind: "rent" }),
      "Daire kiraya verilecektir.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("leaves a claim alone when it names neither kind", () => {
    const outcome = verifyClaims(
      [claim({ text: "devren", supportedBy: "listing_kind", assertedValue: "devren" })],
      context({ listingKind: "rent" }),
      "İşyeri devren.",
    );
    expect(outcome.findings).toHaveLength(0);
  });
});

describe("depozito", () => {
  it("passes a deposit the listing recorded", () => {
    const outcome = verifyClaims(
      [claim({ text: "60.000 TL", supportedBy: "deposit", assertedValue: "60.000 TL" })],
      context({
        listingKind: "rent",
        deposit: { minorUnits: 6_000_000, currencyCode: "TRY" },
      }),
      "Depozito 60.000 TL.",
    );
    expect(outcome.findings).toHaveLength(0);
  });

  it("flags a deposit on a listing that never recorded one", () => {
    const outcome = verifyClaims(
      [claim({ text: "60.000 TL", supportedBy: "deposit", assertedValue: "60.000 TL" })],
      context({ listingKind: "rent" }),
      "Depozito 60.000 TL.",
    );
    expect(outcome.findings).toHaveLength(1);
  });

  it("flags a deposit that drifted from the recorded figure", () => {
    const outcome = verifyClaims(
      [claim({ text: "90.000 TL", supportedBy: "deposit", assertedValue: "90.000 TL" })],
      context({
        listingKind: "rent",
        deposit: { minorUnits: 6_000_000, currencyCode: "TRY" },
      }),
      "Depozito 90.000 TL.",
    );
    expect(outcome.findings).toHaveLength(1);
  });
});
