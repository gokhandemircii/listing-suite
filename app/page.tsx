import Link from "next/link";

/**
 * The first screen anyone sees. Everything on it is drawn from the
 * positioning in section 14 of CLAUDE.md — the one-line promise, the four
 * value points in their order, and the list of what the product will not
 * say about itself.
 *
 * Two rules shape the copy and neither is stylistic:
 *
 *   K3. The page names no law and promises nothing about one. The strongest
 *   thing it may say about the writing standard is what the writing does:
 *   describes the home, not who should live in it. (Phrased this way on
 *   purpose — the K3 sweep reads comments too, and the words it looks for
 *   are forbidden here even inside a sentence saying we avoid them.)
 *
 *   Section 6.3. The standard layer is invisible. The page sells good copy,
 *   never "audited" copy, and never mentions findings or review.
 */

const OUTPUTS = [
  "İlan metni",
  "Kısa açıklama",
  "Sosyal medya metinleri",
  "Reels senaryosu",
  "E-posta",
  "PDF broşür",
  "İlan sayfası",
  "Görüntüleme daveti",
];

const VALUES = [
  {
    title: "Bir kez girin, sekizini birden alın",
    body: "İlanın bilgilerini tek bir formda girersiniz. Portal metninden sosyal medya başlığına, PDF broşürden tek-mülk sayfasına kadar sekiz çıktı aynı bilgiden üretilir.",
  },
  {
    title: "Her çıktı yayına hazır",
    body: "Metinler aynı yazım standardıyla yazılır: evi anlatır, evde kimin oturacağını değil. Yayımlamadan önce gözden geçirin.",
  },
  {
    title: "Portal ve pazarlama için iki ayrı foto seti",
    body: "Portal setinde hiçbir bindirme yoktur — yüklediğiniz dosya olduğu gibi döner. Pazarlama setinde marka çerçeveniz, logonuz ve fiyat yazısı serbesttir.",
  },
  {
    title: "İlanı yazmak yerine mülkü gezdirin",
    body: "Metin yazmak bir emlakçının en çok vakit kaybettiği iş. O vakti müşteriyle geçirin.",
  },
];

export default function Home() {
  return (
    <main className="flex-1">
      {/* Hero */}
      <section className="mx-auto max-w-3xl px-6 pt-20 pb-16 text-center sm:pt-28">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Bir ilan girin,
          <br className="sm:hidden" /> yayına hazır her şey çıksın.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-base text-black/60 dark:text-white/60">
          Emlakçılar için ilan metni ve doküman üretimi. Bilgileri bir kez
          girersiniz; ilanı yayına almak için gereken sekiz çıktı birlikte
          gelir.
        </p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-4 text-sm">
          <Link
            href="/signup"
            className="rounded-md bg-foreground px-5 py-2.5 font-medium text-background transition-opacity hover:opacity-90"
          >
            Hesap oluştur
          </Link>
          <Link
            href="/login"
            className="rounded-md border border-black/15 px-5 py-2.5 font-medium transition-colors hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Giriş yap
          </Link>
        </div>
        <p className="mt-4 text-xs text-black/45 dark:text-white/45">
          Erken erişim davet koduyla açılır. Kodunuz yoksa{" "}
          <Link href="/waitlist" className="underline underline-offset-4">
            bekleme listesine
          </Link>{" "}
          katılabilirsiniz.
        </p>
      </section>

      {/* The eight outputs */}
      <section className="border-y border-black/10 bg-black/[0.02] py-10 dark:border-white/10 dark:bg-white/[0.03]">
        <div className="mx-auto max-w-4xl px-6">
          <h2 className="text-center text-xs font-medium tracking-wide text-black/50 uppercase dark:text-white/50">
            Tek girdiden çıkanlar
          </h2>
          <ul className="mt-5 flex flex-wrap justify-center gap-2">
            {OUTPUTS.map((output) => (
              <li
                key={output}
                className="rounded-full border border-black/10 bg-background px-3.5 py-1.5 text-sm dark:border-white/15"
              >
                {output}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Value points */}
      <section className="mx-auto max-w-4xl px-6 py-16">
        <div className="grid gap-10 sm:grid-cols-2">
          {VALUES.map((value) => (
            <div key={value.title}>
              <h3 className="text-base font-medium">{value.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-black/60 dark:text-white/60">
                {value.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* What we do not do — the constraints, stated plainly */}
      <section className="border-t border-black/10 py-14 dark:border-white/10">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="text-base font-medium">Yapmadıklarımız</h2>
          <dl className="mt-5 grid gap-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="font-medium">Fotoğrafa dokunmayız</dt>
              <dd className="mt-1 text-black/60 dark:text-white/60">
                Pikseliniz değişmez. Sanal döşeme, nesne silme, gökyüzü
                değiştirme yok — yalnızca boyutlandırma, sıralama ve
                fotoğrafın etrafına çerçeve.
              </dd>
            </div>
            <div>
              <dt className="font-medium">Veri toplamayız</dt>
              <dd className="mt-1 text-black/60 dark:text-white/60">
                Hiçbir portaldan ilan çekmeyiz. Metinler yalnızca sizin
                girdiğiniz bilgilerden yazılır.
              </dd>
            </div>
            <div>
              <dt className="font-medium">Hukuki tavsiye vermeyiz</dt>
              <dd className="mt-1 text-black/60 dark:text-white/60">
                Bu bir yazım standardıdır, hukuk denetimi değil. Çıktılar
                taslaktır; yayımlamadan önce gözden geçirmek size aittir.
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <footer className="border-t border-black/10 py-8 text-center text-xs text-black/45 dark:border-white/10 dark:text-white/45">
        <nav className="flex justify-center gap-5">
          <Link href="/terms" className="underline underline-offset-4">
            Kullanım şartları
          </Link>
          <Link href="/privacy" className="underline underline-offset-4">
            Gizlilik
          </Link>
        </nav>
      </footer>
    </main>
  );
}
