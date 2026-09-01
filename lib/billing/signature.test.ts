import { describe, expect, it } from "vitest";

import {
  expectedSignature,
  MAX_SIGNATURE_AGE_SECONDS,
  parseSignatureHeader,
  verifyPaddleSignature,
} from "./signature";

const SECRET = "pdl_ntfset_01_a_test_secret_value";
const BODY = JSON.stringify({
  event_type: "subscription.updated",
  data: { id: "sub_01", status: "active" },
});
const NOW = 1_700_000_000;

function signedHeader(
  timestamp = NOW,
  body = BODY,
  secret = SECRET,
): string {
  return `ts=${timestamp};h1=${expectedSignature(secret, timestamp, body)}`;
}

describe("parseSignatureHeader", () => {
  it("reads the two parts Paddle sends", () => {
    expect(parseSignatureHeader("ts=1700000000;h1=abcdef01")).toEqual({
      ts: 1_700_000_000,
      h1: "abcdef01",
    });
  });

  it("lowercases the digest so comparison is not case-dependent", () => {
    expect(parseSignatureHeader("ts=1;h1=ABCDEF")?.h1).toBe("abcdef");
  });

  it("returns null for anything that is not the expected shape", () => {
    for (const header of [
      null,
      "",
      "nonsense",
      "ts=1700000000",
      "h1=abcdef",
      "ts=notanumber;h1=abcdef",
      "ts=-5;h1=abcdef",
      // Not hex: it cannot be a digest, and letting it through would reach a
      // comparison that throws rather than returns.
      "ts=1700000000;h1=zzzz",
    ]) {
      expect(parseSignatureHeader(header), String(header)).toBeNull();
    }
  });
});

describe("verifyPaddleSignature", () => {
  it("accepts a signature Paddle would have produced", () => {
    expect(
      verifyPaddleSignature({
        header: signedHeader(),
        rawBody: BODY,
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toEqual({ ok: true });
  });

  it("refuses when the body changed by one character", () => {
    // The whole point: a payload edited in flight no longer matches.
    expect(
      verifyPaddleSignature({
        header: signedHeader(),
        rawBody: BODY.replace("active", "paused"),
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toEqual({ ok: false, reason: "mismatch" });
  });

  it("refuses a signature made with a different secret", () => {
    expect(
      verifyPaddleSignature({
        header: signedHeader(NOW, BODY, "someone-elses-secret"),
        rawBody: BODY,
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toEqual({ ok: false, reason: "mismatch" });
  });

  it("refuses a replay from outside the window", () => {
    const old = NOW - MAX_SIGNATURE_AGE_SECONDS - 1;
    expect(
      verifyPaddleSignature({
        header: signedHeader(old),
        rawBody: BODY,
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toEqual({ ok: false, reason: "stale" });
  });

  it("refuses a timestamp from the future by the same margin", () => {
    const ahead = NOW + MAX_SIGNATURE_AGE_SECONDS + 1;
    expect(
      verifyPaddleSignature({
        header: signedHeader(ahead),
        rawBody: BODY,
        secret: SECRET,
        nowSeconds: NOW,
      }).ok,
    ).toBe(false);
  });

  it("accepts one at the edge of the window", () => {
    expect(
      verifyPaddleSignature({
        header: signedHeader(NOW - MAX_SIGNATURE_AGE_SECONDS),
        rawBody: BODY,
        secret: SECRET,
        nowSeconds: NOW,
      }).ok,
    ).toBe(true);
  });

  it("refuses when the timestamp was swapped but the digest kept", () => {
    // The timestamp is inside the signed payload, so moving it invalidates it.
    const header = signedHeader();
    const tampered = header.replace(`ts=${NOW}`, `ts=${NOW - 1}`);
    expect(
      verifyPaddleSignature({
        header: tampered,
        rawBody: BODY,
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).toEqual({ ok: false, reason: "mismatch" });
  });

  it("refuses when no secret is configured", () => {
    // Fail closed. A missing secret must never mean "let everything through".
    expect(
      verifyPaddleSignature({
        header: signedHeader(),
        rawBody: BODY,
        secret: undefined,
        nowSeconds: NOW,
      }),
    ).toEqual({ ok: false, reason: "no_secret" });

    expect(
      verifyPaddleSignature({
        header: signedHeader(),
        rawBody: BODY,
        secret: "",
        nowSeconds: NOW,
      }),
    ).toEqual({ ok: false, reason: "no_secret" });
  });

  it("refuses a missing or malformed header", () => {
    for (const header of [null, "", "ts=1700000000", "garbage"]) {
      expect(
        verifyPaddleSignature({
          header,
          rawBody: BODY,
          secret: SECRET,
          nowSeconds: NOW,
        }),
        String(header),
      ).toEqual({ ok: false, reason: "malformed_header" });
    }
  });

  it("does not throw on a digest of the wrong length", () => {
    // timingSafeEqual throws when the buffers differ in length, and a throw
    // here would be a 500 where a refusal belongs.
    expect(() =>
      verifyPaddleSignature({
        header: `ts=${NOW};h1=abcd`,
        rawBody: BODY,
        secret: SECRET,
        nowSeconds: NOW,
      }),
    ).not.toThrow();
  });
});
