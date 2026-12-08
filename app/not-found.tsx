import Link from "next/link";

export const metadata = { title: "Sayfa bulunamadı" };

/**
 * One message for every missing page, including a property page that was
 * never published or has been deleted. It deliberately does not say which:
 * a draft listing and a slug that never existed look the same from outside.
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col items-center justify-center gap-5 p-6 text-center">
      <span className="font-serif text-lg tracking-tight text-ink">
        Listing&nbsp;Suite
      </span>
      <h1 className="font-serif text-3xl leading-tight">Bu sayfa burada değil</h1>
      <p className="ui-sub">
        Adres yanlış yazılmış olabilir ya da sayfa yayından kaldırılmış olabilir.
      </p>
      <Link href="/" className="btn mt-2">
        Ana sayfaya dön
      </Link>
    </main>
  );
}
