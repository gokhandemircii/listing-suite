import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 p-6">
      <div className="w-full max-w-sm">{children}</div>

      {/* Reachable before signing up, which is when someone actually wants to
          read them. */}
      <nav className="flex gap-4 text-xs text-black/60 dark:text-white/50">
        <Link href="/terms" className="underline underline-offset-4">
          Kullanım şartları
        </Link>
        <Link href="/privacy" className="underline underline-offset-4">
          Gizlilik
        </Link>
      </nav>
    </main>
  );
}
