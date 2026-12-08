import type { NextConfig } from "next";

/**
 * Headers every response carries. Found missing in the pre-launch audit: the
 * site sent none of these and announced its framework in X-Powered-By.
 *
 * The CSP is deliberately narrow. It sets only directives that cannot break
 * Next's own scripts and styles — framing, base URI, form targets, plugins —
 * rather than a script policy that would need per-request nonces to be both
 * strict and working.
 */
const SECURITY_HEADERS = [
  // Nothing on this site is meant to be framed; clickjacking a "Delete this
  // listing" button is the risk this closes.
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  // Browsers only honour this over HTTPS, so it is inert on localhost.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,

  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },

  // Prompts are .md files read at runtime (section 4). Tracing does not follow
  // a readFileSync path, so they are listed here explicitly — without this the
  // build succeeds and generation fails in production with ENOENT.
  // The flyer's fonts are read from disk at render time for the same reason,
  // and fail the same way: the build succeeds and every PDF throws. Noto is
  // embedded because the built-in PDF fonts cannot write Turkish.
  outputFileTracingIncludes: {
    "/**": ["./lib/ai/prompts/**/*.md", "./lib/render/fonts/*.ttf"],
  },

  experimental: {
    serverActions: {
      // Server actions cap the request body at 1 MB by default, which a logo
      // or a phone photo goes past without being anything unusual. Sized for
      // ONE upload plus its multipart envelope: MAX_PHOTO_UPLOAD_BYTES is
      // 12 MB and listing photos are uploaded one request at a time for
      // exactly this reason — a batch of them would never fit under any
      // sensible limit. The caps that produce a message the user can act on
      // are the ones in /lib/photos/upload-limits.ts and /lib/brand/assets.ts.
      bodySizeLimit: "15mb",
    },
  },
};

export default nextConfig;
