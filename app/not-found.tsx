import Link from "next/link";

export const metadata = { title: "Sayfa bulunamadı" };

/**
 * One message for every missing page, including a property page that was
 * never published or has been deleted. It deliberately does not say which:
 * a draft listing and a slug that never existed look the same from outside.
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col justify-center p-6">
      <h1 className="text-xl font-semibold tracking-tight">Bu sayfa burada değil</h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        Adres yanlış yazılmış olabilir ya da sayfa yayından kaldırılmış olabilir.
      </p>
      <Link href="/" className="mt-6 self-start text-sm underline underline-offset-4">
        Listing Suite ana sayfasına git
      </Link>
    </main>
  );
}
