"use client";

import { usePathname } from "next/navigation";
import { useActionState, useState } from "react";

import { sendFeedback, type FeedbackState } from "./feedback-actions";

const initialState: FeedbackState = { error: null, sent: false };

/**
 * A box in the corner of every signed-in page.
 *
 * It carries the path along, so an agent never has to explain where they were
 * and the founder never has to ask.
 */
export function Feedback() {
  const [state, formAction, pending] = useActionState(sendFeedback, initialState);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 rounded-full border border-black/15 bg-background px-4 py-2 text-xs shadow-sm hover:border-black/40 dark:border-white/20 dark:hover:border-white/50"
      >
        Send feedback
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 w-80 rounded-md border border-black/15 bg-background p-4 shadow-lg dark:border-white/20">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium">Send feedback</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs text-black/60 underline underline-offset-4 dark:text-white/50"
        >
          Close
        </button>
      </div>

      {state.sent ? (
        <p role="status" className="mt-3 text-sm">
          Thank you — that reached us. Say more any time.
        </p>
      ) : (
        <form action={formAction} className="mt-3 flex flex-col gap-3">
          <input type="hidden" name="page" value={pathname} />
          <textarea
            name="message"
            rows={4}
            maxLength={4000}
            required
            placeholder="What is wrong, what is missing, what surprised you."
            className="w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm outline-none focus:border-black/40 dark:border-white/20 dark:focus:border-white/50"
          />

          {state.error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="self-start rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
          >
            {pending ? "Sending…" : "Send"}
          </button>
        </form>
      )}
    </div>
  );
}
