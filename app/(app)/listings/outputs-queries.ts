import "server-only";

import { attentionNote, notePointsAtListing } from "@/lib/ai/attention";
import {
  isTextOutputType,
  readOutputContent,
  type OutputContent,
  type TextOutputType,
} from "@/lib/ai/outputs";
import {
  FINDING_CATEGORIES,
  type Finding,
  type FindingCategory,
} from "@/lib/ai/standards-schema";
import { QUOTA_WINDOW_MS, quotaRemaining } from "@/lib/ai/quota";
import type { OutputLanguage } from "@/lib/ai/system-lines";
import type { createClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export type SavedOutput = {
  type: TextOutputType;
  content: OutputContent;
  version: number;
  source: string;
  /** When this version was stored. Compared against the listing's own data
   * to tell the agent a text predates the figures it quotes. */
  createdAt: string;
  needsAttention: boolean;
  /** Section 6.4. Spans to mark, and the sentence that goes with them. */
  attentionExcerpts: string[];
  attentionNote: string | null;
  attentionPointsAtListing: boolean;
};

/** One superseded version of an output. */
export type OutputVersion = {
  version: number;
  source: string;
  createdAt: string;
  body: string;
};

/**
 * Versions never replace each other (section 5), so every regeneration and
 * every hand edit this listing has ever had is still in `assets`. Nothing
 * read them, which made "Kaydetmek önceki sürümü silmez" a promise the
 * product kept and never honoured: the agent could not get back a sentence
 * they liked better.
 *
 * The newest of each type is left out — that one is the card itself.
 *
 * Capped per type. An agent who has regenerated a description twenty times
 * has been hill-climbing, and the fifteenth attempt is not what they are
 * looking for.
 */
const HISTORY_PER_TYPE = 8;

export async function loadOutputHistory(
  supabase: ServerClient,
  listingId: string,
  language: OutputLanguage = "tr",
): Promise<Partial<Record<TextOutputType, OutputVersion[]>>> {
  const { data: rows } = await supabase
    .from("assets")
    .select("type, content, version, source, created_at")
    .eq("listing_id", listingId)
    .eq("language", language)
    .order("version", { ascending: false });

  const history: Partial<Record<TextOutputType, OutputVersion[]>> = {};

  for (const row of rows ?? []) {
    if (!isTextOutputType(row.type)) continue;

    const content = readOutputContent(row.content);
    if (!content) continue;

    // Rows arrive newest first, so the first of each type is the current
    // version. It is collected here and dropped below, which keeps the cap
    // counting superseded versions rather than one fewer.
    (history[row.type] ??= []).push({
      version: row.version,
      source: row.source,
      createdAt: row.created_at,
      body: content.body,
    });
  }

  for (const type of Object.keys(history) as TextOutputType[]) {
    // Drop the current version and cap what is left.
    history[type] = (history[type] ?? []).slice(1, 1 + HISTORY_PER_TYPE);
    if (history[type]?.length === 0) delete history[type];
  }

  return history;
}

function toFindings(
  rows: readonly {
    category: string;
    excerpt: string;
    explanation: string;
    suggestion: string | null;
  }[],
): Finding[] {
  return rows
    .filter((row): row is typeof row & { category: FindingCategory } =>
      (FINDING_CATEGORIES as readonly string[]).includes(row.category),
    )
    .map((row) => ({
      category: row.category,
      severity: "block" as const,
      excerpt: row.excerpt,
      explanation: row.explanation,
      suggestion: row.suggestion,
    }));
}

/**
 * The newest stored version of every text output for a listing.
 *
 * Versions accumulate rather than replace (section 5), so "newest" is the
 * highest version per type. Read in two queries rather than one per type: a
 * listing has few versions, and the findings only matter for the rare path.
 *
 * One language at a time. Each counts its own versions, so a single pass over
 * both would let an English version 2 shadow a Turkish version 5.
 */
export async function loadLatestOutputs(
  supabase: ServerClient,
  listingId: string,
  language: OutputLanguage = "tr",
): Promise<Partial<Record<TextOutputType, SavedOutput>>> {
  const { data: rows } = await supabase
    .from("assets")
    .select("type, content, version, source, created_at, needs_attention, review_id")
    .eq("listing_id", listingId)
    .eq("language", language)
    .order("version", { ascending: false });

  const latest: Partial<Record<TextOutputType, SavedOutput>> = {};
  const reviewIds: string[] = [];
  const reviewByType = new Map<TextOutputType, string>();

  for (const row of rows ?? []) {
    if (!isTextOutputType(row.type)) continue;
    // Rows arrive newest first, so the first of each type is the one to keep.
    if (latest[row.type]) continue;

    const content = readOutputContent(row.content);
    if (!content) continue;

    latest[row.type] = {
      type: row.type,
      content,
      version: row.version,
      source: row.source,
      createdAt: row.created_at,
      needsAttention: row.needs_attention,
      attentionExcerpts: [],
      attentionNote: null,
      attentionPointsAtListing: false,
    };

    if (row.needs_attention) {
      reviewIds.push(row.review_id);
      reviewByType.set(row.type, row.review_id);
    }
  }

  if (reviewIds.length === 0) return latest;

  const { data: findingRows } = await supabase
    .from("standards_findings")
    .select("review_id, category, excerpt, explanation, suggestion")
    .in("review_id", reviewIds)
    .eq("severity", "block");

  for (const [type, reviewId] of reviewByType) {
    const entry = latest[type];
    if (!entry) continue;

    const findings = toFindings(
      (findingRows ?? []).filter((row) => row.review_id === reviewId),
    );
    if (findings.length === 0) continue;

    entry.attentionExcerpts = findings.map((finding) => finding.excerpt);
    entry.attentionNote = attentionNote(findings);
    entry.attentionPointsAtListing = notePointsAtListing(findings);
  }

  return latest;
}

/**
 * How many more outputs this account may have written in the rolling window
 * (A16.9).
 *
 * The ceiling has been enforced since the pre-launch audit and never shown,
 * so the first an agent heard of it was a refusal in the middle of a working
 * afternoon. This is the same count the gate uses — round-0 reviews inside
 * the window, which RLS already narrows to the caller's own rows.
 *
 * Null when the count could not be read. The gate fails closed on that; a
 * readout has no business guessing a number instead.
 */
export async function loadQuotaRemaining(
  supabase: ServerClient,
): Promise<number | null> {
  const since = new Date(Date.now() - QUOTA_WINDOW_MS).toISOString();
  const { count, error } = await supabase
    .from("standards_reviews")
    .select("id", { count: "exact", head: true })
    .eq("round", 0)
    .gte("reviewed_at", since);

  if (error || count === null) return null;
  return quotaRemaining(count);
}
