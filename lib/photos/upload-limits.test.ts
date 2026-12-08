import { describe, expect, it } from "vitest";

import {
  ACCEPTED_PHOTO_UPLOAD_TYPES,
  isAcceptedPhotoType,
  isPrintTooSmall,
  MAX_PHOTO_UPLOAD_BYTES,
  MAX_PHOTO_UPLOAD_MB,
  PHOTO_MAX_EDGE,
  PHOTO_MIN_EDGE,
} from "./upload-limits";

/**
 * The hosting platform refuses a function request body over 4.5 MB with a 413,
 * before any of our code runs — so this is not a limit we choose, it is one we
 * stay under. It said 12 MB once, and the cost was not a rejected upload: the
 * request died at the edge, the server action threw, and the upload screen sat
 * on "1. yükleniyor…" with nothing to read. A cap we cannot honour is worse
 * than a smaller one we can.
 */
const PLATFORM_REQUEST_BODY_LIMIT = 4.5 * 1024 * 1024;

describe("photo upload limits", () => {
  it("stays under the request body limit the platform enforces", () => {
    expect(MAX_PHOTO_UPLOAD_BYTES).toBeLessThan(PLATFORM_REQUEST_BODY_LIMIT);
  });

  it("leaves room for the multipart envelope and the other fields", () => {
    // The listing id, the K6 answer and the room label ride in the same body.
    // They are small, but the cap is on all of it, so the margin is real.
    const margin = PLATFORM_REQUEST_BODY_LIMIT - MAX_PHOTO_UPLOAD_BYTES;
    expect(margin).toBeGreaterThan(256 * 1024);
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

  it("keeps one conservative long edge for every portal", () => {
    expect(PHOTO_MAX_EDGE).toBe(2048);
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
