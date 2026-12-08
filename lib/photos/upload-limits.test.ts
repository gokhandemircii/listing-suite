import { describe, expect, it } from "vitest";

import {
  ACCEPTED_PHOTO_UPLOAD_TYPES,
  isAcceptedPhotoType,
  isPrintTooSmall,
  MAX_PHOTO_UPLOAD_BYTES,
  MAX_PHOTO_UPLOAD_MB,
  PHOTO_JPEG_QUALITY,
  PHOTO_MAX_EDGE,
  PHOTO_MIN_EDGE,
} from "./upload-limits";

/** file_size_limit on the staging bucket, migration 0023. */
const STAGING_BUCKET_LIMIT = 30 * 1024 * 1024;

/**
 * The hosting platform refuses a function request body over 4.5 MB with a 413,
 * before any of our code runs. The photograph no longer travels in one — the
 * browser uploads it to storage directly — and this constant is kept only to
 * state what must stay true: nothing we send through a server action may
 * approach it. It is why the cap could finally be a judgement about
 * photographs rather than about hosting.
 */
const PLATFORM_REQUEST_BODY_LIMIT = 4.5 * 1024 * 1024;

describe("photo upload limits", () => {
  it("stays under the staging bucket's own limit", () => {
    // Storage refuses the object above this, and its refusal is not a
    // sentence anyone can read. Ours is, so ours has to come first.
    expect(MAX_PHOTO_UPLOAD_BYTES).toBeLessThan(STAGING_BUCKET_LIMIT);
  });

  it("is a cap on photographs, not on what a request body can hold", () => {
    // If this ever fits inside a server action body again, someone has
    // quietly put the photograph back through the server and capped it at
    // what hosting allows — which is the bug this whole path removed.
    expect(MAX_PHOTO_UPLOAD_BYTES).toBeGreaterThan(PLATFORM_REQUEST_BODY_LIMIT);
  });

  it("clears a 24-megapixel JPEG with room to spare", () => {
    expect(MAX_PHOTO_UPLOAD_BYTES).toBeGreaterThan(15 * 1024 * 1024);
  });

  it("states the cap in the same number the screens print", () => {
    expect(MAX_PHOTO_UPLOAD_BYTES).toBe(MAX_PHOTO_UPLOAD_MB * 1024 * 1024);
  });

  it("accepts what an iPhone produces", () => {
    // HEIC is the default on iOS. An agent should not have to convert their
    // own photos before uploading them.
    expect(isAcceptedPhotoType("image/heic")).toBe(true);
    for (const type of ACCEPTED_PHOTO_UPLOAD_TYPES) {
      expect(isAcceptedPhotoType(type)).toBe(true);
    }
    expect(isAcceptedPhotoType("application/pdf")).toBe(false);
    expect(isAcceptedPhotoType("")).toBe(false);
  });

  it("stores a long edge that can still be printed after a crop", () => {
    // The flyer draws its hero about 523pt wide. 150 dpi needs ~1090px, and
    // the stored object is the only source the flyer has.
    const FLYER_HERO_POINTS = 523;
    const PRINT_DPI = 150;
    const needed = (FLYER_HERO_POINTS / 72) * PRINT_DPI;
    expect(PHOTO_MAX_EDGE).toBeGreaterThan(needed * 2);
  });

  it("encodes for print, not for a phone screen", () => {
    expect(PHOTO_JPEG_QUALITY).toBeGreaterThanOrEqual(90);
    expect(PHOTO_JPEG_QUALITY).toBeLessThan(100);
  });

  it("warns well below what it stores", () => {
    // Otherwise every photograph the pipeline shrinks would warn about
    // itself, and the warning would stop meaning anything.
    expect(PHOTO_MIN_EDGE).toBeLessThan(PHOTO_MAX_EDGE);
  });
});

describe("isPrintTooSmall", () => {
  it("catches the thumbnails that reached production", () => {
    // Real sizes, read back out of storage: a portal thumbnail saved to disk
    // and uploaded as if it were the photograph. Stored unchanged, because
    // the resize never enlarges, then stretched across the flyer's hero.
    expect(isPrintTooSmall(100, 75)).toBe(true);
    expect(isPrintTooSmall(259, 194)).toBe(true);
  });

  it("passes a photograph that can be printed", () => {
    expect(isPrintTooSmall(1600, 1067)).toBe(false);
    expect(isPrintTooSmall(PHOTO_MAX_EDGE, 1536)).toBe(false);
  });

  it("measures the long edge, whichever way round the photo is", () => {
    // A portrait shot of a stairwell is as printable as a landscape one.
    expect(isPrintTooSmall(900, 1400)).toBe(false);
    expect(isPrintTooSmall(1400, 900)).toBe(false);
  });

  it("warns rather than refuses, so the boundary is a warning boundary", () => {
    expect(isPrintTooSmall(PHOTO_MIN_EDGE, 1)).toBe(false);
    expect(isPrintTooSmall(PHOTO_MIN_EDGE - 1, 1)).toBe(true);
  });
});
