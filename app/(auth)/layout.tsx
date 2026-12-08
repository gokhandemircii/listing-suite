import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 p-6">
      {/* The wordmark is the one place the shop window's face appears before
          sign-in, so the two sides of the door match. */}
      <Link
        href="/"
        className="font-serif text-lg tracking-tight text-ink transition-opacity duration-150 hover:opacity-80"
      >
        Listing&nbsp;Suite
      </Link>
      <div className="ui-panel w-full max-w-sm p-6 sm:p-7">{children}</div>

      {/* Reachable before signing up, which is when someone actually wants to
          read them. */}
      <nav className="flex gap-5 text-xs text-ink-faint">
        <Link href="/terms" className="ui-link">
          Kullanım şartları
        </Link>
        <Link href="/privacy" className="ui-link">
          Gizlilik
        </Link>
      </nav>
    </main>
  );
}
