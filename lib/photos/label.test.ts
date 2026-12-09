import { describe, expect, it } from "vitest";

import {
  labelGeometry,
  photoFileName,
  stagedLabelSvg,
  STAGED_LABEL_TEXT,
} from "./label";

describe("labelGeometry", () => {
  it("scales with the photo rather than sitting at a fixed size", () => {
    const large = labelGeometry(2048, 1365);
    const small = labelGeometry(800, 600);
    expect(large.fontSize).toBeGreaterThan(small.fontSize);
  });

  it("sizes from the short edge, so portrait and landscape match", () => {
    // A 2048x1365 landscape and a 1365x2048 portrait are the same photo turned.
    expect(labelGeometry(2048, 1365)).toEqual(labelGeometry(1365, 2048));
  });

  it("never shrinks below a readable size", () => {
    // A label too small to read would satisfy K6 on paper only.
    expect(labelGeometry(200, 150).fontSize).toBeGreaterThanOrEqual(14);
  });

  it("keeps the bar wide enough for the text", () => {
    const geometry = labelGeometry(2048, 1365);
    expect(geometry.barWidth).toBeGreaterThan(
      STAGED_LABEL_TEXT.length * geometry.fontSize * 0.5,
    );
  });
});

describe("stagedLabelSvg", () => {
  it("is a well-formed SVG the size of the photo", () => {
    const svg = stagedLabelSvg(2048, 1365);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).toContain('width="2048"');
    expect(svg).toContain('height="1365"');
  });

  it("carries the required words", () => {
    expect(stagedLabelSvg(1200, 900)).toContain(STAGED_LABEL_TEXT);
  });

  it("puts a bar behind the text", () => {
    // A photograph can be any colour; text alone would vanish against a white
    // kitchen wall.
    const svg = stagedLabelSvg(1200, 900);
    expect(svg).toContain("<rect");
    expect(svg).toContain("rgba(0,0,0,0.72)");
    expect(svg.indexOf("<rect")).toBeLessThan(svg.indexOf("<text"));
  });

  it("keeps the label inside the frame", () => {
    const width = 1200;
    const height = 900;
    const geometry = labelGeometry(width, height);
    const svg = stagedLabelSvg(width, height);

    const barY = Number(svg.match(/y="(\d+)"/)?.[1]);
    expect(barY).toBeGreaterThan(0);
    expect(barY + geometry.barHeight).toBeLessThanOrEqual(height);
    expect(geometry.margin + geometry.barWidth).toBeLessThanOrEqual(width);
  });
});

describe("photoFileName", () => {
  it("names the set and keeps the order sortable", () => {
    expect(photoFileName("portal", 1, null)).toBe("portal-01.jpg");
    expect(photoFileName("marketing", 12, null)).toBe("marketing-12.jpg");
  });

  it("adds the room when there is one", () => {
    expect(photoFileName("portal", 3, "Sitting room")).toBe(
      "portal-03-sitting-room.jpg",
    );
  });

  it("survives a room label in another script or with accents", () => {
    expect(photoFileName("portal", 4, "Küche")).toBe("portal-04-kuche.jpg");
    expect(photoFileName("portal", 5, "居間")).toBe("portal-05.jpg");
  });

  it("keeps the Turkish letters a room label is actually written with", () => {
    // Regression: the old fold decomposed to NFD and stripped the combining
    // marks, which does nothing for "ı" — a letter of its own, not an i with
    // a dot. The next pass therefore turned every "ı" into a separator.
    expect(photoFileName("portal", 2, "Oturma Odası")).toBe(
      "portal-02-oturma-odasi.jpg",
    );
    expect(photoFileName("portal", 6, "Işıklı Oda")).toBe(
      "portal-06-isikli-oda.jpg",
    );
    expect(photoFileName("marketing", 7, "Çatı Katı")).toBe(
      "marketing-07-cati-kati.jpg",
    );
  });

  it("never produces a name with a separator at the ends", () => {
    for (const label of ["  ", "!!!", "-front-"]) {
      const name = photoFileName("portal", 1, label);
      expect(name).not.toContain("--");
      expect(name).toMatch(/^portal-01(-[a-z0-9-]+)?\.jpg$/);
    }
  });
});
