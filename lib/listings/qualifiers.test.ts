import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  QUALIFIER_KINDS,
  QUALIFIER_OPTIONS,
  describeQualifiers,
  qualifierOptionLabel,
  readQualifier,
  readQualifierInputs,
  toQualifierKinds,
} from "./qualifiers";

const MIGRATION = readFileSync(
  join(process.cwd(), "supabase", "migrations", "0017_feature_qualifiers.sql"),
  "utf8",
);

describe("the vocabulary matches migration 0017", () => {
  // The check constraints are what hold; this module is what renders. If an
  // option is added to one and not the other, the form offers a value the
  // database refuses, or the database accepts one nothing can display.
  it.each(QUALIFIER_KINDS)("%s options are the constraint's options", (kind) => {
    const constraint = MIGRATION.match(
      new RegExp(`add column ${kind} text\\s+check \\(${kind} in \\(([^)]*)\\)`),
    );
    expect(constraint, `no check constraint for ${kind}`).not.toBeNull();

    const inSql = [...(constraint?.[1] ?? "").matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(inSql).toEqual([...QUALIFIER_OPTIONS[kind]]);
  });

  it("allows exactly these kinds on the catalog", () => {
    expect(MIGRATION).toContain(
      "qualifiers <@ array['extent', 'position', 'orientation']::text[]",
    );
  });

  it("labels every option", () => {
    for (const kind of QUALIFIER_KINDS) {
      for (const option of QUALIFIER_OPTIONS[kind]) {
        expect(qualifierOptionLabel(option), option).not.toBe(option);
      }
    }
  });
});

describe("toQualifierKinds", () => {
  it("keeps known kinds in a fixed order and drops the rest", () => {
    expect(toQualifierKinds(["orientation", "bogus", "position"])).toEqual([
      "position",
      "orientation",
    ]);
    expect(toQualifierKinds(null)).toEqual([]);
  });
});

describe("describeQualifiers — what the model reads", () => {
  it("phrases position, then orientation, then extent", () => {
    expect(describeQualifiers({ orientation: "south_west", position: "rear" })).toBe(
      "arka tarafta, güneybatı cepheli",
    );
    expect(describeQualifiers({ extent: "throughout" })).toBe("tamamında");
    expect(describeQualifiers({ extent: "partial" })).toBe("bazı odalarda");
    expect(describeQualifiers({ position: "wraparound" })).toBe("mülkün çevresinde");
  });

  it("names a direction the same way the form does", () => {
    // The agent picks "Güneydoğu" from a select; the facts a model reads say
    // "güneydoğu cepheli". One vocabulary, so copy has no reason to invent a
    // second word for the same direction.
    expect(qualifierOptionLabel("south_east")).toBe("Güneydoğu");
    expect(describeQualifiers({ orientation: "south_east" })).toBe(
      "güneydoğu cepheli",
    );
  });

  it("says nothing when nothing is recorded", () => {
    expect(describeQualifiers({})).toBe("");
    expect(describeQualifiers(undefined)).toBe("");
  });
});

describe("readQualifier — what the copy asserts", () => {
  it("reads a compass point however it is written", () => {
    for (const text of [
      "güneybatı",
      "güney batı",
      "güney-batı cepheli",
      "güneybatıya bakan",
      "guneybati cepheli",
    ]) {
      expect(readQualifier("orientation", text), text).toBe("south_west");
    }
    expect(readQualifier("orientation", "güney cepheli")).toBe("south");
  });

  it("never takes kuzeydoğu for kuzey", () => {
    expect(readQualifier("orientation", "kuzeydoğu cepheli")).toBe("north_east");
    expect(readQualifier("orientation", "kuzeydoğuya bakıyor")).toBe("north_east");
  });

  it("reads a direction through its suffixes", () => {
    expect(readQualifier("orientation", "güneye bakan balkon")).toBe("south");
    expect(readQualifier("orientation", "batıda kalan oda")).toBe("west");
  });

  it("reads a position", () => {
    expect(readQualifier("position", "arka tarafta")).toBe("rear");
    expect(readQualifier("position", "evin arkasında")).toBe("rear");
    expect(readQualifier("position", "ön bahçe")).toBe("front");
    expect(readQualifier("position", "önünde")).toBe("front");
    expect(readQualifier("position", "yan tarafta")).toBe("side");
    expect(readQualifier("position", "evin çevresini saran")).toBe("wraparound");
  });

  it("does not read a front out of a quantity", () => {
    // "ön" and "on" are the same string once the diacritics are folded for
    // matching, and "on metre" is a distance, not a direction.
    expect(readQualifier("position", "on metre")).toBeNull();
    expect(readQualifier("position", "on dakika")).toBeNull();
  });

  it("does not read a side out of a word that contains it", () => {
    expect(readQualifier("position", "yangın merdiveni")).toBeNull();
  });

  it("reads an extent", () => {
    expect(readQualifier("extent", "tamamında")).toBe("throughout");
    expect(readQualifier("extent", "evin tamamı")).toBe("throughout");
    expect(readQualifier("extent", "her odada")).toBe("throughout");
    expect(readQualifier("extent", "baştan sona")).toBe("throughout");
    expect(readQualifier("extent", "bazı odalarda")).toBe("partial");
    expect(readQualifier("extent", "kısmen")).toBe("partial");
    expect(readQualifier("extent", "evin bir kısmında")).toBe("partial");
  });

  it("returns null for words it cannot check", () => {
    // "mutfağın yanından" is a real location, but not one the vocabulary holds.
    expect(readQualifier("position", "mutfaktan geçilen")).toBeNull();
    expect(readQualifier("extent", "alt katta")).toBeNull();
    expect(readQualifier("orientation", "güneşli")).toBeNull();
  });
});

describe("readQualifierInputs — what the form posted", () => {
  const posted = (fields: Record<string, string>) => (name: string) =>
    fields[name] ?? null;

  it("reads the allowed kinds and treats an empty select as not recorded", () => {
    const result = readQualifierInputs(
      posted({ feature_f1_position: "rear", feature_f1_orientation: "" }),
      "f1",
      ["position", "orientation"],
    );
    expect(result).toEqual({ qualifiers: { position: "rear" }, invalid: [] });
  });

  it("ignores a kind the catalog does not allow for the feature", () => {
    const result = readQualifierInputs(
      posted({ feature_f1_extent: "throughout" }),
      "f1",
      ["position"],
    );
    expect(result.qualifiers).toEqual({});
  });

  it("reports a value that is not an option", () => {
    const result = readQualifierInputs(
      posted({ feature_f1_orientation: "up" }),
      "f1",
      ["orientation"],
    );
    expect(result.invalid).toEqual(["orientation"]);
  });
});
