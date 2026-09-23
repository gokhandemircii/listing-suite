import type { MetadataRoute } from "next";

import { createClient } from "@/lib/supabase/server";

/** Rebuilt at most hourly: a listing going live shows up within the hour. */
export const revalidate = 3600;

/**
 * The public pages worth finding: home, the legal pages, and every property
 * page that is on the market. Pending and sold pages stay up (A16.4) but are
 * noindex, so they are left out here too — listing them would ask crawlers to
 * fetch pages that then tell them not to index.
 *
 * Runs as anon, like any visitor, so only published listings can come back.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001";

  const supabase = await createClient();
  const { data } = await supabase
    .from("listings")
    .select("slug, updated_at")
    .eq("status", "active");

  return [
    { url: `${site}/`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${site}/terms`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${site}/privacy`, changeFrequency: "yearly", priority: 0.1 },
    ...(data ?? []).map((listing) => ({
      url: `${site}/p/${listing.slug}`,
      lastModified: listing.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
