import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
