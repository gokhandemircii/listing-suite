import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Verifying that a webhook really came from Paddle.
 *
 * This is the only thing standing between the internet and the table that says
 * who has paid. The endpoint is public by necessity — Paddle has to be able to
 * reach it — so the signature is the whole authorisation, and everything here
 * is written to fail closed.
 *
 * Paddle sends `Paddle-Signature: ts=<unix seconds>;h1=<hex>`, where h1 is
 * HMAC-SHA256 of `<ts>:<raw body>` keyed with the notification destination's
 * secret. The RAW body matters: parsing and re-serialising the JSON changes
 * the bytes and the signature stops matching, which is a mistake that looks
 * like a Paddle outage rather than like a bug.
 */

export type SignatureResult =
  | { ok: true }
  | {
      ok: false;
      reason: "malformed_header" | "stale" | "mismatch" | "no_secret";
    };

/**
 * How far out of date a signature may be. Paddle suggests five seconds; this
 * allows more because a cold serverless start can eat a few, and the window is
 * still far too short to be worth replaying.
 */
export const MAX_SIGNATURE_AGE_SECONDS = 60;

type ParsedHeader = { ts: number; h1: string };

export function parseSignatureHeader(header: string | null): ParsedHeader | null {
  if (!header) return null;

  let ts: number | null = null;
  let h1: string | null = null;

  for (const part of header.split(";")) {
    const [key, value] = part.split("=");
    if (!key || !value) continue;

    if (key.trim() === "ts") {
      const parsed = Number(value.trim());
      if (Number.isFinite(parsed) && parsed > 0) ts = parsed;
    }

    if (key.trim() === "h1") {
      const candidate = value.trim();
      // Hex only. Anything else cannot be a digest and should not reach the
      // comparison, where a length mismatch would throw rather than return.
      if (/^[0-9a-f]+$/i.test(candidate)) h1 = candidate.toLowerCase();
    }
  }

  return ts !== null && h1 !== null ? { ts, h1 } : null;
}

export function expectedSignature(
  secret: string,
  timestamp: number,
  rawBody: string,
): string {
  return createHmac("sha256", secret)
    .update(`${timestamp}:${rawBody}`)
    .digest("hex");
}

/**
 * @param nowSeconds injected so the staleness check is testable without
 * waiting a minute or mocking the clock globally.
 */
export function verifyPaddleSignature(input: {
  header: string | null;
  rawBody: string;
  secret: string | undefined;
  nowSeconds: number;
}): SignatureResult {
  if (!input.secret) return { ok: false, reason: "no_secret" };

  const parsed = parseSignatureHeader(input.header);
  if (!parsed) return { ok: false, reason: "malformed_header" };

  // Checked before the HMAC, so a replayed request costs nothing to reject.
  if (Math.abs(input.nowSeconds - parsed.ts) > MAX_SIGNATURE_AGE_SECONDS) {
    return { ok: false, reason: "stale" };
  }

  const expected = expectedSignature(input.secret, parsed.ts, input.rawBody);

  // Both are hex of the same digest, so the lengths match whenever the input
  // was well formed — and parseSignatureHeader already rejected anything that
  // was not hex. Guarding anyway: timingSafeEqual throws on a length mismatch,
  // and a throw here would be a 500 where a 401 belongs.
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(parsed.h1, "hex");
  if (a.length !== b.length) return { ok: false, reason: "mismatch" };

  return timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: "mismatch" };
}
