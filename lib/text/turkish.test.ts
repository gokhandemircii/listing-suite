import { describe, expect, it } from "vitest";

import {
  canonicalNumerals,
  compactTr,
  foldTr,
  hasStem,
  lowerTr,
  parseTurkishNumberWords,
  readRoomPattern,
  sameWord,
  wordsTr,
} from "./turkish";

describe("lowerTr", () => {
  it("lowercases by Turkish rules", () => {
    // The whole reason this function exists. toLowerCase() turns "I" into "i"
    // where Turkish needs "ı", and leaves "İ" as an i with a combining dot —
    // so a word list folded the default way stops matching half of what it
    // was written for, with every test still green (section 8).
    expect(lowerTr("İLAN")).toBe("ilan");
    expect(lowerTr("ISITMA")).toBe("ısıtma");
    expect(lowerTr("Kadıköy")).toBe("kadıköy");
  });

  it("does not leave a combining dot behind", () => {
    expect(lowerTr("İyi").normalize("NFC")).toBe("iyi");
    expect(lowerTr("İyi")).toHaveLength(3);
  });

  it("flattens the typographic marks and the spacing", () => {
    expect(lowerTr("Kadıköy’de")).toBe("kadıköy'de");
    expect(lowerTr("  iki   araçlık  ")).toBe("iki araçlık");
  });
});

describe("foldTr", () => {
  it("drops the diacritics for matching", () => {
    expect(foldTr("Kadıköy")).toBe("kadikoy");
    expect(foldTr("bahçesi")).toBe("bahcesi");
    expect(foldTr("güneybatı")).toBe("guneybati");
  });

  it("makes a name typed without diacritics match the one with them", () => {
    expect(foldTr("Kadikoy")).toBe(foldTr("Kadıköy"));
    expect(foldTr("Beşiktaş")).toBe(foldTr("Besiktas"));
  });
});

describe("compactTr", () => {
  it("keeps only letters and digits", () => {
    expect(compactTr("34710")).toBe("34710");
    expect(compactTr("Moda Caddesi 12")).toBe("modacaddesi12");
    expect(compactTr("Kadıköy’de")).toBe("kadikoyde");
  });

  it("leaves a suffixed place name containing the bare one", () => {
    // This is what carries the address comparison: the copy writes the suffix
    // onto the name itself, so the claim contains the record.
    expect(compactTr("Kadıköy’de")).toContain(compactTr("Kadıköy"));
  });
});

describe("sameWord", () => {
  it("reads a stem through its suffixes", () => {
    for (const word of ["bahçe", "bahçede", "bahçesi", "bahçeye", "bahçeler", "bahçeli"]) {
      expect(sameWord(word, "bahçe"), word).toBe(true);
    }
  });

  it("reads two stacked suffixes", () => {
    // "arka" + "sı" + "nda". A listing writes this far more often than the
    // bare stem.
    expect(sameWord("arkasında", "arka")).toBe(true);
    expect(sameWord("tarafında", "taraf")).toBe(true);
  });

  it("allows the final consonant to soften", () => {
    // Turkish softens it before a vowel, and a startsWith comparison would
    // call these different words.
    expect(sameWord("ocağı", "ocak")).toBe(true);
    expect(sameWord("kitabı", "kitap")).toBe(true);
  });

  it("does not match a different word that starts the same way", () => {
    // The reason the suffix set is closed. "Ön" must not match "önemli", or a
    // claim about something else passes as a recorded direction.
    expect(sameWord("önemli", "ön")).toBe(false);
    expect(sameWord("önce", "ön")).toBe(false);
    expect(sameWord("yanlış", "yan")).toBe(false);
    expect(sameWord("bahçıvan", "bahçe")).toBe(false);
  });
});

describe("hasStem", () => {
  it("finds a word inside a sentence, however it is inflected", () => {
    expect(hasStem("evin arka bahçesinde", ["bahçe"])).toBe(true);
    expect(hasStem("güneye bakan balkon", ["güney"])).toBe(true);
  });

  it("does not find it inside a longer word", () => {
    expect(hasStem("yangın merdiveni", ["yan"])).toBe(false);
  });
});

describe("wordsTr", () => {
  it("keeps the Turkish letters", () => {
    expect(wordsTr("Güneye bakan bahçe")).toEqual(["güneye", "bakan", "bahçe"]);
  });

  it("keeps digits and the square-metre sign", () => {
    expect(wordsTr("135 m²")).toEqual(["135", "m²"]);
  });
});

describe("canonicalNumerals", () => {
  it("reads the Turkish convention", () => {
    expect(canonicalNumerals("8.750.000")).toBe("8750000");
    expect(canonicalNumerals("450.000,50")).toBe("450000.50");
    expect(canonicalNumerals("2,5")).toBe("2.5");
  });

  it("reads the other convention the same way", () => {
    // What a model writes back is whatever its copy used. Reading one rule
    // and comparing against the other turned 8.750.000 lira into 8,75.
    expect(canonicalNumerals("8,750,000")).toBe("8750000");
    expect(canonicalNumerals("1,292")).toBe("1292");
  });

  it("leaves a plain number alone", () => {
    expect(canonicalNumerals("2016 yapımı")).toBe("2016 yapımı");
  });
});

describe("parseTurkishNumberWords", () => {
  it("builds a number by juxtaposition", () => {
    expect(parseTurkishNumberWords("yüz yirmi")).toBe(120);
    expect(parseTurkishNumberWords("dört yüz elli bin")).toBe(450_000);
    expect(parseTurkishNumberWords("sekiz milyon yedi yüz elli bin")).toBe(8_750_000);
    expect(parseTurkishNumberWords("iki")).toBe(2);
  });

  it("reads a number word through its suffix", () => {
    expect(parseTurkishNumberWords("üçü")).toBe(3);
    expect(parseTurkishNumberWords("beşte")).toBe(5);
  });

  it("reads a half only after a quantity", () => {
    expect(parseTurkishNumberWords("iki buçuk")).toBe(2.5);
    expect(parseTurkishNumberWords("buçuk")).toBeNull();
  });

  it("returns null when there is no number word", () => {
    expect(parseTurkishNumberWords("birkaç oda")).toBeNull();
    expect(parseTurkishNumberWords("garaj")).toBeNull();
    expect(parseTurkishNumberWords("")).toBeNull();
  });
});

describe("readRoomPattern", () => {
  it("reads both counts out of one compound", () => {
    // "3+1" is three bedrooms plus a living room: 3 bedrooms, 4 rooms.
    expect(readRoomPattern("3+1")).toEqual({ beds: 3, rooms: 4 });
    expect(readRoomPattern("4 + 1 daire")).toEqual({ beds: 4, rooms: 5 });
    expect(readRoomPattern("2+0")).toEqual({ beds: 2, rooms: 2 });
  });

  it("is not a sum written in prose", () => {
    expect(readRoomPattern("135")).toBeNull();
    expect(readRoomPattern("8.750.000")).toBeNull();
    expect(readRoomPattern("üç artı bir")).toBeNull();
  });
});
