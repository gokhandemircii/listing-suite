import "server-only";

import {
  isTextOutputType,
  TEXT_OUTPUT_TYPES,
  type TextOutputType,
} from "@/lib/ai/outputs";
import type { createClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export type ListingProgress = {
  /** Distinct output types with at least one stored version. */
  written: number;
  total: number;
  /** Types whose newest version is marked for the agent's eye (section 6.4). */
  needsAttention: TextOutputType[];
  photos: number;
  hasFrontExterior: boolean;
  /** Whether the property page has copy to show. */
  hasPageCopy: boolean;
};

export type Dashboard = {
  progress: Record<string, ListingProgress>;
  /** K7, section 7.5: generation cannot start without this. */
  hasDisclosure: boolean;
  needsAttentionCount: number;
};

export type AssetRow = {
  listing_id: string;
  type: string;
  version: number;
  needs_attention: boolean;
};

export type PhotoRow = { listing_id: string; is_front_exterior: boolean };

/**
 * Counts an output once, at its newest version.
 *
 * Rows must arrive newest first, so the first of each (listing, type) pair is
 * the current one and the rest are history. That distinction is the whole
 * point: a description marked for attention and then edited is settled, and
 * showing the old mark would send an agent back to something they dealt with
 * last week.
 */
export function applyAssets(
  progress: Record<string, ListingProgress>,
  rows: readonly AssetRow[],
): void {
  const seen = new Set<string>();

  for (const row of rows) {
    if (!isTextOutputType(row.type)) continue;

    const key = `${row.listing_id}:${row.type}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const entry = progress[row.listing_id];
    if (!entry) continue;

    entry.written += 1;
    if (row.needs_attention) entry.needsAttention.push(row.type);
    if (row.type === "landing_page") entry.hasPageCopy = true;
  }
}

export function applyPhotos(
  progress: Record<string, ListingProgress>,
  rows: readonly PhotoRow[],
): void {
  for (const row of rows) {
    const entry = progress[row.listing_id];
    if (!entry) continue;

    entry.photos += 1;
    if (row.is_front_exterior) entry.hasFrontExterior = true;
  }
}

/** A listing with nothing written, nothing uploaded and nothing to answer. */
export function blankProgress(): ListingProgress {
  return {
    written: 0,
    total: TEXT_OUTPUT_TYPES.length,
    needsAttention: [],
    photos: 0,
    hasFrontExterior: false,
    hasPageCopy: false,
  };
}

/**
 * Everything the listing index needs to say where each listing stands.
 *
 * Four queries for the whole page rather than four per listing: an agent with
 * thirty listings should not pay thirty round trips to see a summary.
 *
 * Only the newest version of each output counts. Earlier versions are history
 * — a description that was marked for attention and then edited is settled,
 * and showing the old mark would send the agent back to something they already
 * dealt with.
 */
export async function loadDashboard(
  supabase: ServerClient,
  agentId: string,
  listingIds: readonly string[],
): Promise<Dashboard> {
  const { data: disclosure } = await supabase
    .from("agent_disclosures")
    .select("agent_id")
    .eq("agent_id", agentId)
    .maybeSingle();

  const progress: Record<string, ListingProgress> = {};
  for (const id of listingIds) progress[id] = blankProgress();

  if (listingIds.length === 0) {
    return {
      progress,
      hasDisclosure: disclosure !== null,
      needsAttentionCount: 0,
    };
  }

  const [{ data: assets }, { data: photos }] = await Promise.all([
    supabase
      .from("assets")
      .select("listing_id, type, version, needs_attention")
      .in("listing_id", [...listingIds])
      // Turkish is what "written" counts. An English rendering is made from
      // an output that already exists, so counting it would report progress
      // the agent has not made.
      .eq("language", "tr")
      .order("version", { ascending: false }),
    supabase
      .from("listing_photos")
      .select("listing_id, is_front_exterior")
      .in("listing_id", [...listingIds]),
  ]);

  applyAssets(progress, assets ?? []);
  applyPhotos(progress, photos ?? []);

  const needsAttentionCount = Object.values(progress).filter(
    (entry) => entry.needsAttention.length > 0,
  ).length;

  return {
    progress,
    hasDisclosure: disclosure !== null,
    needsAttentionCount,
  };
}
