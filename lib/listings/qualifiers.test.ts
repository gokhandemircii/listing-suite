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
      "at the rear, facing south-west",
    );
    expect(describeQualifiers({ extent: "throughout" })).toBe("throughout");
    expect(describeQualifiers({ extent: "partial" })).toBe("in some rooms");
    expect(describeQualifiers({ position: "wraparound" })).toBe(
      "wrapping around the property",
    );
  });

  it("says nothing when nothing is recorded", () => {
    expect(describeQualifiers({})).toBe("");
    expect(describeQualifiers(undefined)).toBe("");
  });
});

describe("readQualifier — what the copy asserts", () => {
  it("reads a compass point however it is written", () => {
    for (const text of ["south-west", "southwest", "south west facing", "south-westerly"]) {
      expect(readQualifier("orientation", text), text).toBe("south_west");
    }
    expect(readQualifier("orientation", "south-facing")).toBe("south");
  });

  it("never takes north-east for north", () => {
    expect(readQualifier("orientation", "north-east facing")).toBe("north_east");
  });

  it("reads a position", () => {
    expect(readQualifier("position", "to the rear")).toBe("rear");
    expect(readQualifier("position", "at the back")).toBe("rear");
    expect(readQualifier("position", "out front")).toBe("front");
    expect(readQualifier("position", "to the side")).toBe("side");
    expect(readQualifier("position", "wraps around the front")).toBe("wraparound");
  });

  it("does not read a side out of a word that contains it", () => {
    expect(readQualifier("position", "inside")).toBeNull();
  });

  it("reads an extent", () => {
    expect(readQualifier("extent", "throughout")).toBe("throughout");
    expect(readQualifier("extent", "run through the interior")).toBe("throughout");
    expect(readQualifier("extent", "in every room")).toBe("throughout");
    expect(readQualifier("extent", "in some rooms")).toBe("partial");
    expect(readQualifier("extent", "in parts of the house")).toBe("partial");
  });

  it("returns null for words it cannot check", () => {
    // "off the kitchen" is a real location, but not one the vocabulary holds.
    expect(readQualifier("position", "off the kitchen")).toBeNull();
    expect(readQualifier("extent", "downstairs")).toBeNull();
    expect(readQualifier("orientation", "sunny")).toBeNull();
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
