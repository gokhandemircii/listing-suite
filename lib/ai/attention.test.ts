import { describe, expect, it } from "vitest";

import {
  attentionFindings,
  attentionNote,
  markExcerpts,
  notePointsAtListing,
} from "./attention";
import type { Finding } from "./standards-schema";

function finding(overrides: Partial<Finding> = {}): Finding {
  return {
    category: "unverified_claim",
    severity: "block",
    excerpt: "granite worktops",
    explanation: "The listing details do not mention this.",
    suggestion: null,
    ...overrides,
  };
}

describe("markExcerpts", () => {
  const body = "A handsome house with granite worktops and a bay window.";

  it("returns the whole body unflagged when nothing was found", () => {
    expect(markExcerpts(body, [])).toEqual([{ text: body, flagged: false }]);
  });

  it("splits the body around a flagged span", () => {
    const segments = markExcerpts(body, ["granite worktops"]);
    expect(segments.map((s) => s.text).join("")).toBe(body);
    expect(segments.filter((s) => s.flagged).map((s) => s.text)).toEqual([
      "granite worktops",
    ]);
  });

  it("keeps the original characters, not the normalised ones", () => {
    // The highlight must not rewrite the copy it is highlighting.
    const curly = "A “bright” room — recently redecorated.";
    const segments = markExcerpts(curly, ['a "bright" room - recently redecorated.']);
    expect(segments.map((s) => s.text).join("")).toBe(curly);
    expect(segments[0]?.text).toBe(curly);
    expect(segments[0]?.flagged).toBe(true);
  });

  it("flags every occurrence of a repeated span", () => {
    const repeated = "New roof. Also a new roof at the annexe.";
    const segments = markExcerpts(repeated, ["new roof"]);
    expect(segments.filter((s) => s.flagged)).toHaveLength(2);
    expect(segments.map((s) => s.text).join("")).toBe(repeated);
  });

  it("merges overlapping spans into one highlight", () => {
    // Two findings on the same line should not nest.
    const segments = markExcerpts(body, ["granite worktops", "granite"]);
    expect(segments.filter((s) => s.flagged)).toHaveLength(1);
    expect(segments.map((s) => s.text).join("")).toBe(body);
  });

  it("handles adjacent spans without losing the text between them", () => {
    const segments = markExcerpts(body, ["granite worktops", "bay window"]);
    expect(segments.filter((s) => s.flagged).map((s) => s.text)).toEqual([
      "granite worktops",
      "bay window",
    ]);
    expect(segments.map((s) => s.text).join("")).toBe(body);
  });

  it("ignores a span that is not in the body", () => {
    expect(markExcerpts(body, ["a heated pool"])).toEqual([
      { text: body, flagged: false },
    ]);
  });

  it("ignores an empty span", () => {
    expect(markExcerpts(body, ["  ", ""])).toEqual([{ text: body, flagged: false }]);
  });
});

describe("attentionFindings", () => {
  it("keeps only blocking findings", () => {
    // A surviving warn is not the agent's problem; section 6.4 marks blocks.
    const kept = attentionFindings([
      finding(),
      finding({ category: "occupant_targeting", severity: "warn" }),
      finding({ category: "proxy_language", severity: "info" }),
    ]);
    expect(kept).toHaveLength(1);
    expect(kept[0]?.severity).toBe("block");
  });
});

describe("attentionNote", () => {
  it("names the phrase and points at the listing for an unmatched claim", () => {
    const note = attentionNote([finding()]);
    expect(note).toContain('"granite worktops"');
    expect(note).toContain("İlana ekleyin");
    expect(notePointsAtListing([finding()])).toBe(true);
  });

  it("falls back to the plain sentence for anything else", () => {
    const note = attentionNote([
      finding({ category: "protected_class_direct", excerpt: "no children" }),
    ]);
    expect(note).toBe("Yayımlamadan önce bu satıra bir göz atın.");
    expect(
      notePointsAtListing([
        finding({ category: "protected_class_direct", excerpt: "no children" }),
      ]),
    ).toBe(false);
  });

  it("says nothing about checks, rules or compliance (section 6.3, K3)", () => {
    // The standards layer is invisible. This sentence is the only thing an
    // agent ever sees from it, so it must read as being about their listing.
    const notes = [
      attentionNote([finding()]),
      attentionNote([finding({ category: "steering", excerpt: "quiet neighbours" })]),
    ];

    for (const note of notes) {
      const lowered = note.toLowerCase();
      for (const word of [
        "complian",
        "legal",
        "law",
        "violat",
        "rule",
        "standard",
        "review",
        "finding",
        "flag",
        "check",
        "audit",
        "fair housing",
        // Turkish (A16.11). Without these the sweep goes green and stops
        // protecting anything the moment the note is translated — the same
        // silent failure the K3 grep had.
        "uygunluk",
        "hukuk",
        "yasa",
        "mevzuat",
        "ihlal",
        "kural",
        "standard",
        "standart",
        "denetim",
        "denetle",
        "bulgu",
        "inceleme",
        "kontrol",
        "gözden geçir",
      ]) {
        expect(lowered, `note mentions "${word}": ${note}`).not.toContain(word);
      }
    }
  });

  it("is one sentence an agent can act on", () => {
    for (const note of [
      attentionNote([finding()]),
      attentionNote([finding({ category: "exclusionary", excerpt: "adults only" })]),
    ]) {
      expect(note.length).toBeLessThan(160);
      expect(note.trim().endsWith(".")).toBe(true);
    }
  });
});
