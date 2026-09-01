"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import { markExcerpts } from "@/lib/ai/attention";

import type { SavedDescription } from "../queries";

import {
  acceptDescription,
  editDescription,
  generateDescription,
  type DescriptionState,
} from "./description-actions";

const EMPTY_DESCRIPTION_STATE: DescriptionState = {
  output: null,
  characterCount: null,
  needsAttention: false,
  error: null,
  needsDisclosure: false,
};

const smallButton =
  "rounded-md border border-black/15 px-3 py-1.5 text-xs hover:border-black/40 " +
  "dark:border-white/20 dark:hover:border-white/50";

export function Description({
  listingId,
  defaultCharacterLimit,
  saved,
}: {
  listingId: string;
  defaultCharacterLimit: number;
  saved: SavedDescription | null;
}) {
  const [state, generateAction, generating] = useActionState(
    generateDescription,
    EMPTY_DESCRIPTION_STATE,
  );
  const [editState, editAction, savingEdit] = useActionState(
    editDescription,
    EMPTY_DESCRIPTION_STATE,
  );
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);

  // A run in this session wins; otherwise show what is stored, so an agent who
  // generated last week sees it without spending another generation.
  const fresh = editState.output ?? state.output;
  const shown = fresh ?? saved?.body ?? null;
  const isStored = fresh === null && saved !== null;

  // The rare path applies to the stored copy, whose findings the page loaded
  // (section 6.4). A fresh run reads back marked on the next load.
  const marked = isStored && saved.needsAttention && saved.attentionNote !== null;

  const error = editState.error ?? state.error;

  async function copy() {
    if (!shown) return;
    try {
      await navigator.clipboard.writeText(shown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access can be refused; the text is on screen either way.
      setCopied(false);
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-sm font-semibold">Listing description</h2>
        <p className="mt-1 text-xs text-black/50 dark:text-white/50">
          Written from the details above and nothing else. Review it before you
          publish.
        </p>
      </div>

      <form action={generateAction} className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="listingId" value={listingId} />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="characterLimit" className="text-xs font-medium">
            Maximum length
          </label>
          <input
            id="characterLimit"
            name="characterLimit"
            type="number"
            min={250}
            max={4000}
            step={50}
            defaultValue={defaultCharacterLimit}
            className="w-28 rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50"
          />
        </div>

        <button
          type="submit"
          disabled={generating || savingEdit}
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {generating
            ? "Writing…"
            : shown
              ? "Write it again"
              : "Generate description"}
        </button>

        <span className="text-xs text-black/50 dark:text-white/50">
          Portals differ. Your default is {defaultCharacterLimit}.
        </span>
      </form>

      {error && (
        <div className="flex flex-col gap-2">
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
          {state.needsDisclosure && (
            <Link
              href="/settings/disclosure"
              className="self-start text-sm underline underline-offset-4"
            >
              Set up your disclosure block
            </Link>
          )}
        </div>
      )}

      {shown && !editing && (
        <div className="flex flex-col gap-3">
          <pre className="whitespace-pre-wrap rounded-md border border-black/10 bg-black/[0.03] p-4 text-sm dark:border-white/15 dark:bg-white/[0.04]">
            {marked
              ? markExcerpts(shown, saved.attentionExcerpts).map((segment, index) =>
                  segment.flagged ? (
                    <mark
                      key={index}
                      className="rounded bg-amber-200/70 px-0.5 dark:bg-amber-400/30 dark:text-white"
                    >
                      {segment.text}
                    </mark>
                  ) : (
                    <span key={index}>{segment.text}</span>
                  ),
                )
              : shown}
          </pre>

          {marked && (
            <div className="flex flex-col gap-2 rounded-md border border-amber-500/40 bg-amber-500/[0.06] p-3">
              <p className="text-sm">{saved.attentionNote}</p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className={smallButton}
                >
                  Edit this
                </button>
                <form action={acceptDescription}>
                  <input type="hidden" name="listingId" value={listingId} />
                  <button type="submit" className={smallButton}>
                    Looks right
                  </button>
                </form>
                {saved.attentionPointsAtListing && (
                  <span className="text-xs text-black/60 dark:text-white/60">
                    The listing details are further up this page.
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={copy} className={smallButton}>
              {copied ? "Copied" : "Copy"}
            </button>
            {!marked && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className={smallButton}
              >
                Edit
              </button>
            )}
            <span className="text-xs text-black/50 dark:text-white/50">
              {shown.length} characters
            </span>
            <span className="text-xs text-black/50 dark:text-white/50">
              {isStored
                ? `Saved, version ${saved.version}.`
                : "Saved to this listing."}
            </span>
          </div>
        </div>
      )}

      {shown && editing && (
        <form action={editAction} className="flex flex-col gap-3">
          <input type="hidden" name="listingId" value={listingId} />
          <textarea
            name="body"
            rows={10}
            defaultValue={shown}
            maxLength={8000}
            className="w-full rounded-md border border-black/15 bg-transparent p-4 text-sm outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingEdit}
              className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
            >
              {savingEdit ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-sm underline underline-offset-4"
            >
              Cancel
            </button>
            <span className="text-xs text-black/50 dark:text-white/50">
              Saved as a new version. The previous one is kept.
            </span>
          </div>
        </form>
      )}
    </section>
  );
}
