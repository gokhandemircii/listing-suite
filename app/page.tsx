import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Listing Suite</h1>
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          Bir ilan girin, yayına hazır her şey çıksın.
        </p>
        <div className="mt-8 flex items-center justify-center gap-4 text-sm">
          <Link
            href="/signup"
            className="rounded-md bg-foreground px-4 py-2 font-medium text-background"
          >
            Hesap oluştur
          </Link>
          <Link href="/login" className="underline underline-offset-4">
            Giriş yap
          </Link>
        </div>
      </div>
    </main>
  );
}
