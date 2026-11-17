import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  DRAFTS_SENTENCE,
  FORBIDDEN_CLAIMS,
  NO_LEGAL_ADVICE_SENTENCE,
  PRIVACY,
  TERMS,
  foldForSweep,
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

/** Every forbidden claim this text contains, under either casing rule. */
function claimsIn(text: string): string[] {
  const foldings = foldForSweep(text);
  return FORBIDDEN_CLAIMS.filter((claim) =>
    foldings.some((folded) => folded.includes(claim)),
  );
}

describe("K3: nothing claims compliance", () => {
  it("keeps claim language out of both documents", () => {
    for (const document of [TERMS, PRIVACY]) {
      const found = claimsIn(fullText(document));
      expect(found, `${document.title} contains ${found.join(", ")}`).toEqual(
        [],
      );
    }
  });

  it("catches a Turkish claim whatever case it is written in", () => {
    // The point of foldForSweep, as a test rather than a comment. Written in
    // capitals this phrase survives default lowercasing, because "İ" becomes
    // "i" plus a combining dot and stops matching.
    expect(claimsIn("Her çıktı HUKUKİ UYGUNLUK taşır")).toContain(
      "hukuki uygunluk",
    );
    expect(claimsIn("Mevzuata Uygun Metin")).toContain("mevzuata uygun");
    expect(claimsIn("GARANTİ EDERİZ")).toContain("garanti");
  });

  it("still catches an English claim, which Turkish casing would miss", () => {
    // "I" lowercases to "ı" under Turkish rules, so this only passes because
    // both foldings are checked.
    expect(claimsIn("THIS IS COMPLIANT")).toContain("is compliant");
  });

  it("leaves ordinary Turkish alone", () => {
    // These are why "uygun" and "uyumlu" are not in the list on their own.
    // If this test ever fails, the list got greedy and the sweep became noise.
    for (const ordinary of [
      "Uygun fiyatlı ilanlar",
      "Mobil uyumlu görünüm",
      "Formata uygun değil",
      "Bütçenize uygun bir plan seçin",
    ]) {
      expect(claimsIn(ordinary), ordinary).toEqual([]);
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

  it("does not ban the word uygunluk outright", () => {
    // The required sentence has to use it in order to say we do not assess
    // it. The rule was never about the word.
    expect(NO_LEGAL_ADVICE_SENTENCE.toLocaleLowerCase("tr")).toContain(
      "uygunluk",
    );
    expect(FORBIDDEN_CLAIMS).not.toContain("uygunluk");
    expect(FORBIDDEN_CLAIMS).not.toContain("uygun");
    expect(FORBIDDEN_CLAIMS).not.toContain("compliance");
  });

  it("keeps the required sentence clear of the forbidden collocations", () => {
    // The sentence and the list sit one inflection apart: "mevzuatına
    // uygunluk" versus the banned "mevzuata uygun". That is close enough that
    // a later rewording could collide and fail the sweep on the very sentence
    // section 12 demands, so both are pinned here rather than left to luck.
    expect(claimsIn(NO_LEGAL_ADVICE_SENTENCE)).toEqual([]);
    expect(claimsIn(DRAFTS_SENTENCE)).toEqual([]);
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
      for (const claim of claimsIn(readFileSync(path, "utf8"))) {
        offenders.push(`${path}: "${claim}"`);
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
    const lowered = fullText(TERMS).toLocaleLowerCase("tr");
    expect(lowered).toContain("sanal olarak döşenip döşenmediği");
    expect(lowered).toContain("bu soru atlanamaz");
    expect(lowered).toContain("sizin sorumluluğunuzdadır");
  });

  it("says photographs are never edited (K1)", () => {
    const lowered = fullText(TERMS).toLocaleLowerCase("tr");
    expect(lowered).toContain("pikseline asla dokunulmaz");
  });

  it("is honest that check records are not editable (K4)", () => {
    const lowered = fullText(PRIVACY).toLocaleLowerCase("tr");
    expect(lowered).toContain("bir kez yazılır ve hiç değiştirilmez");
  });

  it("names the controller and the transfer abroad, which KVKK requires", () => {
    // The two duties a translated GDPR notice would have dropped. The
    // controller is a visible placeholder on purpose (see content.ts); this
    // test fails the day someone removes the mention rather than filling it.
    const lowered = fullText(PRIVACY).toLocaleLowerCase("tr");
    expect(lowered).toContain("veri sorumlusu");
    expect(lowered).toContain("yurt dışına aktarım");
    for (const processor of ["supabase", "anthropic", "vercel"]) {
      expect(lowered, processor).toContain(processor);
    }
  });
});
