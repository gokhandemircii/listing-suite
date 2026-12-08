import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  STANDARD_FINGERPRINT,
  STANDARD_VERSION,
  TRANSLATION_REVIEW_FINGERPRINT,
} from "./standard-version";

const STANDARD_PATH = join(
  process.cwd(),
  "lib",
  "ai",
  "prompts",
  "standard.md",
);

function standardText(): string {
  // Normalised, so a CRLF checkout is not mistaken for an edit.
  return readFileSync(STANDARD_PATH, "utf8").replace(/\r\n/g, "\n");
}

describe("the standard and its version stay in step", () => {
  it("matches the recorded fingerprint", () => {
    const actual = createHash("sha256")
      .update(standardText(), "utf8")
      .digest("hex");

    expect(
      actual,
      "standard.md has changed. Section 6.2 requires STANDARD_VERSION to " +
        "increase with it, because review rows are append-only and are never " +
        "reinterpreted (K4). Bump STANDARD_VERSION, then set " +
        `STANDARD_FINGERPRINT to "${actual}".`,
    ).toBe(STANDARD_FINGERPRINT);
  });

  it("has a version that can be compared and ordered", () => {
    expect(STANDARD_VERSION).toMatch(/^\d+$/);
    expect(Number(STANDARD_VERSION)).toBeGreaterThan(0);
  });
});

describe("the standard is fit to be a cached prefix", () => {
  it("is long enough for the cache to hold it", () => {
    // Section 3: below roughly 1024 tokens a prefix is never cached, and the
    // standard is the one block this project depends on caching.
    const estimatedTokens = standardText().length / 4;
    expect(estimatedTokens).toBeGreaterThan(1024);
  });

  it("carries nothing that varies per request", () => {
    // Section 3: one interpolated value above the breakpoint costs every
    // cache hit. A template placeholder in this file is that mistake in
    // waiting.
    const text = standardText();
    for (const marker of ["{{", "${", "%s", "<INSERT", "[INSERT"]) {
      expect(text, `standard.md contains ${marker}`).not.toContain(marker);
    }
  });
});

describe("the translation addendum", () => {
  function addendumText(): string {
    return readFileSync(
      join(process.cwd(), "lib", "ai", "prompts", "translation-review.md"),
      "utf8",
    ).replace(/\r\n/g, "\n");
  }

  it("matches its recorded fingerprint", () => {
    const actual = createHash("sha256")
      .update(addendumText(), "utf8")
      .digest("hex");

    expect(
      actual,
      "translation-review.md has changed. It is read above the cache " +
        "breakpoint alongside the standard, and it decides what counts as an " +
        `unverified claim in English. Set TRANSLATION_REVIEW_FINGERPRINT to "${actual}".`,
    ).toBe(TRANSLATION_REVIEW_FINGERPRINT);
  });

  it("carries nothing that varies per request", () => {
    const text = addendumText();
    for (const marker of ["{{", "${", "%s", "<INSERT", "[INSERT"]) {
      expect(text, `translation-review.md contains ${marker}`).not.toContain(marker);
    }
  });

  it("measures an added claim against the source, not the listing", () => {
    // The whole reason translating is cheaper than generating twice: the
    // Turkish was already verified against the listing, so the English only
    // has to be verified against the Turkish. If this file stopped saying so,
    // the English path would be reviewing claims nobody had checked.
    const text = addendumText();
    expect(text).toContain("unverified_claim");
    expect(text).toContain("Türkçe kaynağın söylemediği");
  });

  it("keeps the keys the parsers read out of the translation", () => {
    // A reel script whose SHOT:/SAY: keys were translated parses as nothing.
    const text = addendumText();
    for (const key of ["SHOT:", "SAY:", "SUBJECT:", "BODY:", "HEADLINE:"]) {
      expect(text, `addendum does not protect ${key}`).toContain(key);
    }
  });

  it("keeps compliance language out of the product (K3)", () => {
    const lowered = addendumText().toLowerCase();
    for (const phrase of [
      "fair housing",
      "equality act",
      "is compliant",
      "mevzuata uygun",
      "yasalara uygun",
    ]) {
      expect(lowered, `addendum contains "${phrase}"`).not.toContain(phrase);
    }
  });
});

describe("the standard says what section 6.2 requires", () => {
  it("names all six categories", () => {
    const text = standardText();
    for (const category of [
      "protected_class_direct",
      "occupant_targeting",
      "proxy_language",
      "exclusionary",
      "steering",
      "unverified_claim",
    ]) {
      expect(text, `missing category ${category}`).toContain(category);
    }
  });

  it("names all three severities", () => {
    const text = standardText();
    for (const severity of ["block", "warn", "info"]) {
      expect(text).toContain(`\`${severity}\``);
    }
  });

  it("keeps compliance language out of the product (K3)", () => {
    // The standard tells the model not to use this language. It must not use
    // it itself either — findings written from this prompt reach the database
    // and, in the rare path, the user.
    const lowered = standardText().toLowerCase();
    for (const phrase of [
      "fair housing",
      "equality act",
      "is compliant",
      "ensures compliance",
      "legally safe",
      "guarantees",
    ]) {
      expect(lowered, `standard.md contains "${phrase}"`).not.toContain(phrase);
    }
  });
});
