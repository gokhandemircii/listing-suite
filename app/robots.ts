import type { MetadataRoute } from "next";

/**
 * Property pages and the legal pages are what search engines should see. The
 * app itself is behind sign-in and has nothing to index; saying so keeps
 * crawlers from spending their budget on redirects to /login.
 *
 * A listing's own page decides whether it is indexed (A16.4: only while
 * active) — this file only says where crawlers may look.
 */
export default function robots(): MetadataRoute.Robots {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/p/", "/terms", "/privacy"],
        disallow: [
          "/listings",
          "/settings",
          "/brand",
          "/onboarding",
          "/api/",
          "/auth/",
          "/check-email",
        ],
      },
    ],
    sitemap: site ? `${site}/sitemap.xml` : undefined,
  };
}
