"use client";

import Link from "next/link";
import { useActionState, useState } from "react";

import {
  generateDescription,
  type DescriptionState,
} from "./description-actions";

const EMPTY_DESCRIPTION_STATE: DescriptionState = {
  output: null,
  characterCount: null,
  error: null,
  needsDisclosure: false,
};

export function Description({
  listingId,
  defaultCharacterLimit,
}: {
  listingId: string;
  defaultCharacterLimit: number;
}) {
  const [state, formAction, pending] = useActionState(
    generateDescription,
    EMPTY_DESCRIPTION_STATE,
  );
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!state.output) return;
    try {
      await navigator.clipboard.writeText(state.output);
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

      <form action={formAction} className="flex flex-wrap items-end gap-3">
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
          disabled={pending}
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
        >
          {pending ? "Writing…" : "Generate description"}
        </button>

        <span className="text-xs text-black/50 dark:text-white/50">
          Portals differ. Your default is {defaultCharacterLimit}.
        </span>
      </form>

      {state.error && (
        <div className="flex flex-col gap-2">
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {state.error}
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

      {state.output && (
        <div className="flex flex-col gap-2">
          <pre className="whitespace-pre-wrap rounded-md border border-black/10 bg-black/[0.03] p-4 text-sm dark:border-white/15 dark:bg-white/[0.04]">
            {state.output}
          </pre>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={copy}
              className="rounded-md border border-black/15 px-3 py-1.5 text-xs hover:border-black/40 dark:border-white/20 dark:hover:border-white/50"
            >
              {copied ? "Copied" : "Copy"}
            </button>
            <span className="text-xs text-black/50 dark:text-white/50">
              {state.characterCount} characters
            </span>
            <span className="text-xs text-black/50 dark:text-white/50">
              Not saved yet — copy what you want to keep.
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
