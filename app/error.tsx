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
      <h1 className="text-xl font-semibold tracking-tight">Bir şeyler ters gitti</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Tekrar deneyin. Sorun sürerse, ne yapmaya çalıştığınızı Geri bildirim
        gönder ile bize yazın.
      </p>
      {error.digest && (
        <p className="mt-2 text-xs text-black/60 dark:text-white/60">
          Referans: {error.digest}
        </p>
      )}
      <button
        type="button"
        onClick={reset}
        className="mt-6 self-start rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background"
      >
        Tekrar dene
      </button>
    </main>
  );
}
