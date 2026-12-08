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
        className="btn btn-sm fixed right-4 bottom-20 z-30 bg-surface sm:right-5 sm:bottom-5"
      >
        Geri bildirim gönder
      </button>
    );
  }

  return (
    <div className="ui-panel fixed right-4 bottom-20 z-30 w-[calc(100vw-2rem)] max-w-80 bg-surface sm:right-5 sm:bottom-5">
      <div className="flex items-start justify-between gap-2">
        <p className="ui-section-title">Geri bildirim gönder</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="btn-quiet text-xs"
        >
          Kapat
        </button>
      </div>

      {state.sent ? (
        <p role="status" className="mt-3 text-sm">
          Teşekkürler — bize ulaştı. Dilediğiniz zaman yine yazın.
        </p>
      ) : (
        <form action={formAction} className="mt-3 flex flex-col gap-3">
          <input type="hidden" name="page" value={pathname} />
          <textarea
            name="message"
            rows={4}
            maxLength={4000}
            required
            placeholder="Ne ters gitti, ne eksik, sizi ne şaşırttı."
            className="ui-field"
          />

          {state.error && (
            <p role="alert" className="ui-error">
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className={`btn-primary btn-sm self-start${pending ? " is-busy" : ""}`}
          >
            Gönder
          </button>
        </form>
      )}
    </div>
  );
}
