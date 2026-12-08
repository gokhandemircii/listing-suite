import { describe, expect, it } from "vitest";

import {
  ACCEPTED_BRAND_UPLOAD_TYPES,
  BRAND_ASSET_KINDS,
  BRAND_ASSET_SPECS,
  brandAssetPath,
  isAcceptedBrandUploadType,
  MAX_BRAND_UPLOAD_BYTES,
} from "./assets";

const AGENT_ID = "8f14e45f-ceea-467a-9c4b-3a1a7b2c9d10";

describe("brandAssetPath", () => {
  it("puts every object under the agent id", () => {
    // The storage policies in migration 0003 authorise on the first path
    // segment, so a path that does not start with the agent id is a path the
    // database will refuse to write.
    for (const kind of BRAND_ASSET_KINDS) {
      expect(brandAssetPath(AGENT_ID, kind).split("/")[0]).toBe(AGENT_ID);
    }
  });

  it("is stable, so replacing an image overwrites the old object", () => {
    expect(brandAssetPath(AGENT_ID, "logo")).toBe(
      brandAssetPath(AGENT_ID, "logo"),
    );
  });

  it("gives the two kinds different paths", () => {
    expect(brandAssetPath(AGENT_ID, "logo")).not.toBe(
      brandAssetPath(AGENT_ID, "headshot"),
    );
  });

  it("ends in the extension its spec declares", () => {
    for (const kind of BRAND_ASSET_KINDS) {
      expect(brandAssetPath(AGENT_ID, kind)).toMatch(
        new RegExp(`\\.${BRAND_ASSET_SPECS[kind].extension}$`),
      );
    }
  });
});

describe("brand asset specs", () => {
  it("declares a content type matching the encoded format", () => {
    for (const kind of BRAND_ASSET_KINDS) {
      const spec = BRAND_ASSET_SPECS[kind];
      expect(spec.contentType).toBe(`image/${spec.format}`);
    }
  });

  it("stores the logo as PNG so transparency survives", () => {
    expect(BRAND_ASSET_SPECS.logo.format).toBe("png");
  });

  it("keeps both outputs within the bucket file size limit", () => {
    // 8 MB in migration 0003. The specs only shrink an image, so an input
    // under the cap cannot produce an output over it.
    expect(MAX_BRAND_UPLOAD_BYTES).toBeLessThanOrEqual(8 * 1024 * 1024);
    for (const kind of BRAND_ASSET_KINDS) {
      expect(BRAND_ASSET_SPECS[kind].maxEdge).toBeGreaterThan(0);
    }
  });

  it("lets both files ride in one request body", () => {
    // The logo and the headshot are posted by the same form, and the hosting
    // platform refuses a function request body over 4.5 MB with a 413 before
    // any of our code runs. Two files at the cap, plus the colours and the
    // multipart envelope, have to stay under that — so the cap is not just
    // "small enough", it is "small enough twice over".
    const PLATFORM_REQUEST_BODY_LIMIT = 4.5 * 1024 * 1024;
    expect(BRAND_ASSET_KINDS.length * MAX_BRAND_UPLOAD_BYTES).toBeLessThan(
      PLATFORM_REQUEST_BODY_LIMIT,
    );
  });
});

describe("isAcceptedBrandUploadType", () => {
  it("accepts what the form offers", () => {
    for (const type of ACCEPTED_BRAND_UPLOAD_TYPES) {
      expect(isAcceptedBrandUploadType(type)).toBe(true);
    }
  });

  it("rejects everything else", () => {
    // SVG is deliberately absent: it is markup, and rasterising untrusted
    // markup is a decision to make on purpose rather than by omission.
    for (const type of [
      "image/svg+xml",
      "image/gif",
      "application/pdf",
      "text/html",
      "",
    ]) {
      expect(isAcceptedBrandUploadType(type), type).toBe(false);
    }
  });
});
