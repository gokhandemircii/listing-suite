import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Server actions cap the request body at 1 MB by default, which a logo
      // or a headshot goes past without being anything unusual. Raised to sit
      // just above MAX_BRAND_UPLOAD_BYTES (8 MB) so the file the form accepts
      // is the file the action receives; the multipart envelope needs the
      // remainder. The limit that matters is still the one in
      // /lib/brand/assets.ts, which produces a message the user can act on
      // rather than a failed request.
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
