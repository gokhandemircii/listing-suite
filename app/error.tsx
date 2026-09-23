"use client";

import { useEffect } from "react";

/**
 * The fallback when a page throws. Without it an agent saw Next's bare error
 * screen and had nowhere to go but the back button.
 *
 * Says nothing about the cause: the details are in the server log, and an
 * error message can carry things a visitor should not see.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col justify-center p-6">
      <h1 className="text-xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Try again. If it keeps happening, use Send feedback to tell us what you
        were doing.
      </p>
      {error.digest && (
        <p className="mt-2 text-xs text-black/60 dark:text-white/60">
          Reference: {error.digest}
        </p>
      )}
      <button
        type="button"
        onClick={reset}
        className="mt-6 self-start rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background"
      >
        Try again
      </button>
    </main>
  );
}
