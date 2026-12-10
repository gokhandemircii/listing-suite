import { describe, expect, it } from "vitest";

import { BODY_LIMIT, bodyExcerpt } from "./flyer-data";

const LONG =
  "Birinci cümle burada duruyor. İkinci cümle biraz daha uzun ve devam ediyor. " +
  "Üçüncü cümle de var. Dördüncü cümle son.";

describe("bodyExcerpt", () => {
  it("returns the text unchanged when it already fits", () => {
    expect(bodyExcerpt(LONG, 1000)).toBe(LONG);
  });

  it("cuts between sentences, never inside one", () => {
    const excerpt = bodyExcerpt(LONG, 60);

    // What matters is that it ends where a sentence ends.
    expect(excerpt).toMatch(/[.!?]$/);
    expect(LONG.startsWith(excerpt)).toBe(true);
  });

  it("keeps a single over-long sentence rather than printing nothing", () => {
    // A printed page has no "read more": half a flyer body is worse than one
    // sentence over the budget.
    const one = "Tek bir cümle, fakat sınırdan epeyce uzun ve bölünemez.";

    expect(bodyExcerpt(one, 20)).toBe(one);
  });

  it("handles a body with no final full stop", () => {
    expect(bodyExcerpt("Nokta yok", 100)).toBe("Nokta yok");
  });

  it("gives the photo sheet a paragraph and the detail sheet more", () => {
    // The photo template printed no body at all until now; this is the line
    // that says it has one.
    expect(BODY_LIMIT.photo).toBeGreaterThan(300);
    expect(BODY_LIMIT.detail).toBeGreaterThan(BODY_LIMIT.photo);
  });
});
