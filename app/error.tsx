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
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col items-center justify-center gap-5 p-6 text-center">
      <span className="font-serif text-lg tracking-tight text-ink">
        Listing&nbsp;Suite
      </span>
      <h1 className="font-serif text-3xl leading-tight">Bir şeyler ters gitti</h1>
      <p className="ui-sub">
        Tekrar deneyin. Sorun sürerse, ne yapmaya çalıştığınızı Geri bildirim
        gönder ile bize yazın.
      </p>
      {error.digest && (
        <p className="tnum ui-hint">Referans: {error.digest}</p>
      )}
      <button type="button" onClick={reset} className="btn-primary mt-2">
        Tekrar dene
      </button>
    </main>
  );
}
