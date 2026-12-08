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
import type { OutputLanguage } from "@/lib/ai/system-lines";
import type { createClient } from "@/lib/supabase/server";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export type SavedOutput = {
  type: TextOutputType;
  content: OutputContent;
  version: number;
  source: string;
  needsAttention: boolean;
  /** Section 6.4. Spans to mark, and the sentence that goes with them. */
  attentionExcerpts: string[];
  attentionNote: string | null;
  attentionPointsAtListing: boolean;
};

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
    .select("type, content, version, source, needs_attention, review_id")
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
