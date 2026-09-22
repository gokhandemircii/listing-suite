import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  DRAFTS_SENTENCE,
  FORBIDDEN_CLAIMS,
  NO_LEGAL_ADVICE_SENTENCE,
  PRIVACY,
  TERMS,
  type LegalDocument,
} from "./content";

function everyParagraph(document: LegalDocument): string[] {
  return document.sections.flatMap((section) => section.paragraphs);
}

function fullText(document: LegalDocument): string {
  return [
    document.title,
    document.summary,
    ...document.sections.flatMap((section) => [
      section.heading,
      ...section.paragraphs,
    ]),
  ].join("\n");
}

describe("the two sentences section 12 requires", () => {
  it("says outputs are drafts, word for word", () => {
    expect(everyParagraph(TERMS)).toContain(DRAFTS_SENTENCE);
  });

  it("says the product does not give legal advice, word for word", () => {
    expect(everyParagraph(TERMS)).toContain(NO_LEGAL_ADVICE_SENTENCE);
  });
});

describe("K3: nothing claims compliance", () => {
  it("keeps claim language out of both documents", () => {
    for (const document of [TERMS, PRIVACY]) {
      const lowered = fullText(document).toLowerCase();
      for (const claim of FORBIDDEN_CLAIMS) {
        expect(lowered, `${document.title} contains "${claim}"`).not.toContain(
          claim,
        );
      }
    }
  });

  it("names no country beside a claim about the law", () => {
    // K3: no country name may appear with a compliance claim. The only
    // mention of law in either document is the sentence saying we do not
    // assess it, and it names no country on purpose.
    const lowered = fullText(TERMS).toLowerCase();
    for (const country of [
      "united states",
      "united kingdom",
      "australia",
      "canada",
      "ireland",
      "new zealand",
    ]) {
      expect(lowered, `terms name ${country}`).not.toContain(country);
    }
  });

  it("does not ban the word compliance outright", () => {
    // The required sentence contains it. The rule was never about the word.
    expect(NO_LEGAL_ADVICE_SENTENCE.toLowerCase()).toContain("compliance");
    expect(FORBIDDEN_CLAIMS).not.toContain("compliance");
  });
});

describe("the user-facing product says nothing K3 forbids", () => {
  /**
   * Section 12 asks for this to be verified by grep across the repo. Doing it
   * as a test means it cannot be forgotten before a release.
   *
   * Scoped to what a user reads: the app's own pages and components, the
   * flyer (a PDF the agent hands out), and the disclosure templates (the
   * labels an agent fills in, printed under every output). Prompts are
   * excluded deliberately — they INSTRUCT a model not to claim compliance,
   * so they contain the words by necessity, and a check that flagged them
   * would be turned off within a week.
   */
  function sourceFiles(directory: string, extension: string): string[] {
    const found: string[] = [];

    for (const entry of readdirSync(directory)) {
      const path = join(directory, entry);
      if (statSync(path).isDirectory()) {
        found.push(...sourceFiles(path, extension));
      } else if (entry.endsWith(extension) && !entry.includes(".test.")) {
        found.push(path);
      }
    }

    return found;
  }

  it("keeps claim language out of every page and component", () => {
    const offenders: string[] = [];
    const root = process.cwd();
    const userFacing = [
      ...sourceFiles(join(root, "app"), ".tsx"),
      ...sourceFiles(join(root, "lib", "render"), ".tsx"),
      ...sourceFiles(join(root, "lib", "disclosures", "templates"), ".ts"),
    ];

    for (const path of userFacing) {
      const lowered = readFileSync(path, "utf8").toLowerCase();
      for (const claim of FORBIDDEN_CLAIMS) {
        if (lowered.includes(claim)) offenders.push(`${path}: "${claim}"`);
      }
    }

    expect(offenders, offenders.join("\n")).toEqual([]);
  });
});

describe("the documents are readable", () => {
  it("gives every section a heading and something under it", () => {
    for (const document of [TERMS, PRIVACY]) {
      expect(document.sections.length).toBeGreaterThan(3);
      for (const section of document.sections) {
        expect(section.heading.trim().length, document.title).toBeGreaterThan(0);
        expect(section.paragraphs.length, section.heading).toBeGreaterThan(0);
        for (const paragraph of section.paragraphs) {
          expect(paragraph.trim().length, section.heading).toBeGreaterThan(20);
        }
      }
    }
  });

  it("tells an agent that the staging question is theirs to answer (K6)", () => {
    const lowered = fullText(TERMS).toLowerCase();
    expect(lowered).toContain("virtually staged");
    expect(lowered).toContain("your responsibility");
  });

  it("says photographs are never edited (K1)", () => {
    const lowered = fullText(TERMS).toLowerCase();
    expect(lowered).toContain("never edited");
  });

  it("is honest that check records are not editable (K4)", () => {
    const lowered = fullText(PRIVACY).toLowerCase();
    expect(lowered).toContain("written once and never edited");
  });
});
