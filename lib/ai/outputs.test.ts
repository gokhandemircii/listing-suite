import { describe, expect, it } from "vitest";

import { ASSET_TYPES } from "./standards-schema";
import {
  isTextOutputType,
  OUTPUT_SPECS,
  parseCaptions,
  parseEmail,
  parseLandingPage,
  parseReelScript,
  readOutputContent,
  TEXT_OUTPUT_TYPES,
} from "./outputs";

describe("the table", () => {
  it("covers exactly the text outputs of section 7.2", () => {
    // Only the flyer is a document — it is rendered from the others. The
    // property page is text, written like the rest and checked like the rest.
    const documents = ["flyer"];
    const expected = ASSET_TYPES.filter((type) => !documents.includes(type));
    expect([...TEXT_OUTPUT_TYPES].sort()).toEqual([...expected].sort());
  });

  it("gives every type a spec keyed by its own name", () => {
    for (const type of TEXT_OUTPUT_TYPES) {
      expect(OUTPUT_SPECS[type].type).toBe(type);
      expect(OUTPUT_SPECS[type].promptFile).toMatch(/^generation\/.+\.md$/);
      expect(OUTPUT_SPECS[type].characterLimit).toBeGreaterThan(0);
      expect(OUTPUT_SPECS[type].label.length).toBeGreaterThan(0);
    }
  });

  it("keeps the short description short", () => {
    expect(OUTPUT_SPECS.short_description.characterLimit).toBe(250);
  });

  it("caps social captions at the lowest platform limit", () => {
    expect(OUTPUT_SPECS.social_caption.characterLimit).toBe(2200);
  });

  it("recognises its own types and nothing else", () => {
    expect(isTextOutputType("email")).toBe(true);
    expect(isTextOutputType("flyer")).toBe(false);
    expect(isTextOutputType("nonsense")).toBe(false);
  });
});

describe("parseCaptions", () => {
  it("splits on a separator line", () => {
    const parsed = parseCaptions("First one.\n---\nSecond one.\n---\nThird one.");
    expect(parsed.variants).toEqual(["First one.", "Second one.", "Third one."]);
  });

  it("keeps multi-line captions whole", () => {
    const parsed = parseCaptions("Line one\nline two.\n---\nAnother.");
    expect(parsed.variants).toEqual(["Line one\nline two.", "Another."]);
  });

  it("tolerates extra hyphens and surrounding space", () => {
    expect(parseCaptions("A.\n  ----  \nB.").variants).toEqual(["A.", "B."]);
  });

  it("keeps the body whatever happens", () => {
    // A parser that lost the text would lose the output.
    const raw = "Just one caption, no separator.";
    expect(parseCaptions(raw).body).toBe(raw);
    expect(parseCaptions(raw).variants).toBeUndefined();
  });
});

describe("parseReelScript", () => {
  const script = [
    "SHOT: Front of the house from the pavement",
    "SAY: This is a four-bedroom Victorian on Maple Grove.",
    "",
    "SHOT: Sitting room, bay window in frame",
    "SAY: The sitting room takes the light all afternoon.",
  ].join("\n");

  it("pairs each shot with its line", () => {
    const parsed = parseReelScript(script);
    expect(parsed.beats).toEqual([
      {
        shot: "Front of the house from the pavement",
        say: "This is a four-bedroom Victorian on Maple Grove.",
      },
      {
        shot: "Sitting room, bay window in frame",
        say: "The sitting room takes the light all afternoon.",
      },
    ]);
  });

  it("is not confused by case or spacing", () => {
    expect(
      parseReelScript("shot :  Kitchen\nsay :  The kitchen island seats three.")
        .beats,
    ).toEqual([{ shot: "Kitchen", say: "The kitchen island seats three." }]);
  });

  it("drops a shot with no line rather than pairing it with the next one", () => {
    const parsed = parseReelScript(
      "SHOT: Hallway\nSHOT: Kitchen\nSAY: The kitchen looks over the garden.",
    );
    expect(parsed.beats).toEqual([
      { shot: "Kitchen", say: "The kitchen looks over the garden." },
    ]);
  });

  it("keeps the body when nothing parses", () => {
    const raw = "A script the model wrote in prose.";
    expect(parseReelScript(raw).body).toBe(raw);
    expect(parseReelScript(raw).beats).toBeUndefined();
  });
});

describe("parseEmail", () => {
  const email =
    "SUBJECT: Four-bedroom Victorian in Bath, just listed\n" +
    "BODY:\n" +
    "A four-bedroom house on Maple Grove has come to market.\n\n" +
    "Reply if you would like to see it.";

  it("separates the subject from the body", () => {
    const parsed = parseEmail(email);
    expect(parsed.subject).toBe("Four-bedroom Victorian in Bath, just listed");
    expect(parsed.body).toBe(
      "A four-bedroom house on Maple Grove has come to market.\n\n" +
        "Reply if you would like to see it.",
    );
  });

  it("stores the email rather than the envelope it arrived in", () => {
    // The body must not still say "SUBJECT:" — that would be published.
    expect(parseEmail(email).body).not.toContain("SUBJECT:");
    expect(parseEmail(email).body).not.toContain("BODY:");
  });

  it("falls back to the whole text when the format is missing", () => {
    const raw = "Just a paragraph with no subject line.";
    expect(parseEmail(raw)).toEqual({ body: raw });
  });
});

describe("parseLandingPage", () => {
  const page = [
    "HEADLINE: Four-bedroom Victorian on Maple Grove",
    "OPENING:",
    "A handsome house that keeps its light all afternoon.",
    "DETAIL:",
    "Inside, four bedrooms over two floors.",
    "",
    "Outside, a walled garden and a garage.",
  ].join("\n");

  it("separates the three parts", () => {
    const parsed = parseLandingPage(page);
    expect(parsed.headline).toBe("Four-bedroom Victorian on Maple Grove");
    expect(parsed.opening).toBe(
      "A handsome house that keeps its light all afternoon.",
    );
  });

  it("stores the page text rather than the envelope it arrived in", () => {
    const parsed = parseLandingPage(page);
    expect(parsed.body).not.toContain("HEADLINE:");
    expect(parsed.body).not.toContain("OPENING:");
    expect(parsed.body).not.toContain("DETAIL:");
    expect(parsed.body).toBe(
      "A handsome house that keeps its light all afternoon.\n\n" +
        "Inside, four bedrooms over two floors.\n\nOutside, a walled garden and a garage.",
    );
  });

  it("falls back to the whole text when a part is missing", () => {
    const raw = "HEADLINE: Only a headline";
    expect(parseLandingPage(raw)).toEqual({ body: raw });
  });
});

describe("readOutputContent", () => {
  it("reads a plain body", () => {
    expect(readOutputContent({ body: "text" })).toEqual({ body: "text" });
  });

  it("reads the structured shapes back", () => {
    expect(readOutputContent({ body: "x", variants: ["a", "b"] })?.variants).toEqual([
      "a",
      "b",
    ]);
    expect(
      readOutputContent({ body: "x", beats: [{ shot: "s", say: "y" }] })?.beats,
    ).toEqual([{ shot: "s", say: "y" }]);
    expect(readOutputContent({ body: "x", subject: "s" })?.subject).toBe("s");
  });

  it("returns null rather than throwing on a shape it does not know", () => {
    for (const value of [null, undefined, 42, "text", [], {}, { body: 3 }]) {
      expect(readOutputContent(value)).toBeNull();
    }
  });

  it("ignores a malformed structure but keeps the body", () => {
    const parsed = readOutputContent({
      body: "x",
      variants: ["a", 2],
      beats: [{ shot: "s" }],
    });
    expect(parsed?.body).toBe("x");
    expect(parsed?.variants).toBeUndefined();
    expect(parsed?.beats).toBeUndefined();
  });
});
