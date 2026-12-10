import Link from "next/link";

/**
 * The landing page, in the editorial-agency register: dark ground, a serif
 * display headline, small letterspaced labels, one warm accent.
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
 *
 * The page sets its own dark palette rather than following the theme: this
 * is the shop window, and it should look the same to everyone who opens it.
 * Every screen behind the sign-in keeps the app's own light/dark theme.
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
  "WhatsApp mesajı",
];

const VALUES = [
  {
    index: "01",
    title: "Bir kez girin, dokuzunu birden alın",
    body: "İlanın bilgilerini tek bir formda girersiniz. Portal metninden sosyal medya başlığına, PDF broşürden tek-mülk sayfasına kadar dokuz çıktı aynı bilgiden üretilir.",
  },
  {
    index: "02",
    title: "Her çıktı yayına hazır",
    body: "Metinler aynı yazım standardıyla yazılır: evi anlatır, evde kimin oturacağını değil. Yayımlamadan önce gözden geçirin.",
  },
  {
    index: "03",
    title: "Portal ve pazarlama için iki foto seti",
    body: "Portal setinde hiçbir bindirme yoktur — yüklediğiniz dosya olduğu gibi döner. Pazarlama setinde marka çerçeveniz, logonuz ve fiyat yazısı serbesttir.",
  },
  {
    index: "04",
    title: "İlanı yazmak yerine mülkü gezdirin",
    body: "Metin yazmak bir emlakçının en çok vakit kaybettiği iş. O vakti müşteriyle geçirin.",
  },
];

/**
 * Written as description, not as promise.
 *
 * These were three vows — we don't touch, we don't collect, we don't advise —
 * and a vow invites the next question, which is whether it holds. What the
 * product does is the stronger sentence and the checkable one: the file comes
 * back the same, the copy comes from the form, the standard is a house style.
 */
const LIMITS = [
  {
    title: "Fotoğraf olduğu gibi kalır",
    body: "Yüklediğiniz dosyanın gösterdiği şey değişmez. Boyutlandırma, sıralama, format dönüştürme ve çerçeve var; pazarlama görselinde bir de sanal döşeme etiketi.",
  },
  {
    title: "Metin sizin girdiğinizden yazılır",
    body: "Kaynak tek: ilan formu. Özellikler tanımlı bir listeden seçilir, metin de o listenin dışına çıkamaz.",
  },
  {
    title: "Bu bir yazım aracıdır",
    body: "Ürünün yaptığı iş bir yazım standardını uygulamak. Çıktılar taslaktır; yayımlamadan önce gözden geçirmek size aittir.",
  },
];

/**
 * Shown prices, in lira by decision A16.12: the market is Turkey, so the
 * buyer sees the currency they think in. This replaces A16.5's single-USD
 * rule, which was taken while the product was English.
 *
 * Nothing in the schema changes with it. `subscriptions` stores no currency
 * and never did — Paddle is the merchant of record, so what is charged is
 * whatever the Paddle price the env vars point at says, and it invoices in
 * the agent's own country. These figures are display only: change one here
 * and the Paddle price with it, or the page and the checkout disagree.
 */
const PLANS = [
  {
    name: "Solo",
    price: "₺990",
    cadence: "/ ay",
    blurb: "Tek emlakçı. Kendi ilanları, kendi marka kiti.",
    features: [
      "Sınırsız ilan",
      "Günde 10 tam set (80 metin çıktısı)",
      "İki foto seti ve PDF broşür",
      "Tek-mülk sayfası",
    ],
    featured: true,
  },
  {
    name: "Ofis",
    price: "₺2.490",
    cadence: "/ ay",
    blurb: "Üç koltuk. Her danışman kendi hesabıyla çalışır, fatura tek.",
    features: [
      "Solo’daki her şey",
      "3 danışman koltuğu",
      "Tek fatura, tek abonelik",
      "Koltuk ekleme talep üzerine",
    ],
    featured: false,
  },
];

const STEPS = [
  {
    index: "01",
    title: "İlanı girin",
    body: "Adres, oda, alan, fiyat ve özellikler. Özellikler serbest metin değil, tanımlı bir listeden seçilir — metnin uydurmamasını sağlayan şey budur.",
  },
  {
    index: "02",
    title: "Fotoğrafları yükleyin",
    body: "Ön cepheyi işaretlersiniz ve üçüncü tarafça sanal döşenmiş fotoğraf varsa belirtirsiniz. Bu soru atlanamaz.",
  },
  {
    index: "03",
    title: "Tek tuşa basın",
    body: "Sekiz metin çıktısı birlikte üretilir; broşür onlardan dizilir. Biri hazır olduğunda beklemeden görünür; beğenmediğinizi düzenlersiniz, yeni sürüm olarak kaydedilir.",
  },
];

const FAQ = [
  {
    q: "Metinleri yapay zekâ mı yazıyor?",
    a: "Evet, ama fark orada değil — bugün bunu her araç yapıyor. Fark, metnin yalnızca sizin girdiğiniz bilgilerden yazılması ve bunun bir talimat değil, kod düzeyinde bir kısıt olması. Girmediğiniz bir özellik metinde geçemez.",
  },
  {
    q: "Fotoğraflarıma ne oluyor?",
    a: "Gösterdiği şey değişmiyor. Boyutlandırma, sıralama, format dönüştürme ve çerçeve dışında tek işlem var: sanal döşendiğini söylediğiniz fotoğrafın pazarlama kopyasına görünür bir etiket basılıyor. Sanal döşemeyi başka bir yerde yaptırdıysanız ürün onu etiketler, gizlemez.",
  },
  {
    q: "Portal setine logo basılıyor mu?",
    a: "Hayır. Portal setinde hiçbir bindirme yok — yüklediğiniz dosya bayt bayt aynı döner. Çoğu portal bunu zaten şart koşuyor. Logo, çerçeve ve fiyat yazısı yalnızca pazarlama setinde.",
  },
  {
    q: "İlanımı silersem verilerim ne oluyor?",
    a: "İlanla birlikte fotoğrafları, üretilmiş çıktıları ve kayıtları da gider. Bu veritabanı düzeyinde zorlanıyor, bir temizlik işine bırakılmıyor.",
  },
  {
    q: "Ödeme ve fatura nasıl işliyor?",
    a: "Satıcı Paddle’dır: faturayı o keser, satış vergisini o kaydeder ve öder. Kart bilgileriniz bize hiç gelmez. Taahhüt yoktur; aboneliği istediğiniz an iptal edersiniz.",
  },
  {
    q: "Sahibinden, Emlakjet gibi portallara bağlanıyor mu?",
    a: "Hayır. Ürün portallarla konuşmuyor; üretilen metni kopyalayıp kendi portal hesabınıza siz yapıştırırsınız — hangi portalın hangi alanına ne gireceğine siz karar verirsiniz.",
  },
  {
    q: "Kişisel verilerim ne oluyor?",
    a: "Hesap bilgileriniz ve ilan verileriniz işlenir; aydınlatma metni veri sorumlusunu ve yurt dışına aktarımı ayrı ayrı bildirir. Bir ilanı sildiğinizde ona ait fotoğraflar, çıktılar ve kayıtlar da gider. Hesabınızın tamamının kaldırılmasını isterseniz hesabınızdaki adresten bize yazmanız yeterli.",
  },
  {
    q: "Çıktıları olduğu gibi yayımlayabilir miyim?",
    a: "Çıktılar taslaktır. Yayımlamadan önce gözden geçirmek size aittir — bu bir hukuk ürünü değil, bir yazım aracıdır.",
  },
];

const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';

/** Small, letterspaced, uppercase — the template's labelling voice. */
function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[11px] font-medium tracking-[0.2em] text-[#e0813f] uppercase">
      {children}
    </span>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen flex-1 bg-[#0c0c0d] text-[#f2efe9]">
      {/* Masthead */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <span className="text-lg tracking-tight" style={{ fontFamily: SERIF }}>
          Listing&nbsp;Suite
        </span>
        <nav className="hidden items-center gap-9 text-[11px] font-medium tracking-[0.18em] text-[#f2efe9]/60 uppercase sm:flex">
          <a href="#ne-uretir" className="transition-colors hover:text-[#f2efe9]">
            Ne üretir
          </a>
          <a href="#nasil" className="transition-colors hover:text-[#f2efe9]">
            Nasıl
          </a>
          <a href="#fiyat" className="transition-colors hover:text-[#f2efe9]">
            Fiyat
          </a>
          <a href="#sorular" className="transition-colors hover:text-[#f2efe9]">
            Sorular
          </a>
        </nav>
        <Link
          href="/login"
          className="rounded-full border border-[#f2efe9]/25 px-5 py-2 text-[11px] font-medium tracking-[0.18em] uppercase transition-colors hover:border-[#f2efe9]/60"
        >
          Giriş yap
        </Link>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pt-16 pb-20 sm:pt-24 sm:pb-28">
        <Eyebrow>Emlak ilan üretimi</Eyebrow>
        <h1
          className="mt-7 text-[clamp(2.75rem,8vw,6rem)] leading-[0.95] font-normal tracking-[-0.02em]"
          style={{ fontFamily: SERIF }}
        >
          Bir ilan girin,
          <br />
          <span className="text-[#e0813f]">yayına hazır</span> her şey
          <br />
          çıksın.
        </h1>
        <div className="mt-10 grid gap-10 border-t border-[#f2efe9]/15 pt-8 sm:grid-cols-[1fr_auto] sm:items-end">
          <p className="max-w-xl text-[15px] leading-relaxed text-[#f2efe9]/65">
            Emlakçılar için ilan metni ve doküman üretimi. Bilgileri bir kez
            girersiniz; ilanı yayına almak için gereken dokuz çıktı birlikte
            gelir — hepsi aynı yazım standardıyla.
          </p>
          <div className="flex shrink-0 items-center gap-5">
            <Link
              href="/signup"
              className="rounded-full bg-[#e0813f] px-7 py-3.5 text-[11px] font-semibold tracking-[0.18em] text-[#0c0c0d] uppercase transition-opacity hover:opacity-90"
            >
              Hesap oluştur
            </Link>
            <Link
              href="/waitlist"
              className="text-[11px] font-medium tracking-[0.18em] text-[#f2efe9]/60 uppercase underline-offset-[6px] transition-colors hover:text-[#f2efe9] hover:underline"
            >
              Bekleme listesi
            </Link>
          </div>
        </div>
      </section>

      {/* The eight outputs */}
      <section
        id="ne-uretir"
        className="border-y border-[#f2efe9]/12 bg-[#f2efe9]/[0.03]"
      >
        <div className="mx-auto max-w-6xl px-6 py-14">
          <Eyebrow>Tek girdiden çıkanlar</Eyebrow>
          <ol className="mt-8 grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
            {OUTPUTS.map((output, index) => (
              <li
                key={output}
                className="flex items-baseline gap-3 border-t border-[#f2efe9]/12 pt-4"
              >
                <span className="text-[11px] tracking-widest text-[#e0813f] tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-[15px]">{output}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* How it works */}
      <section id="nasil" className="mx-auto max-w-6xl px-6 py-20">
        <Eyebrow>Nasıl çalışır</Eyebrow>
        <div className="mt-10 grid gap-10 sm:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.index} className="border-t border-[#f2efe9]/12 pt-5">
              <span className="text-[11px] tracking-widest text-[#e0813f] tabular-nums">
                {step.index}
              </span>
              <h2 className="mt-2 text-xl" style={{ fontFamily: SERIF }}>
                {step.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#f2efe9]/60">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Value points */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <Eyebrow>Neden</Eyebrow>
        <div className="mt-10 grid gap-x-16 gap-y-12 sm:grid-cols-2">
          {VALUES.map((value) => (
            <div key={value.index}>
              <span className="text-[11px] tracking-widest text-[#e0813f] tabular-nums">
                {value.index}
              </span>
              <h2
                className="mt-3 text-2xl leading-snug font-normal"
                style={{ fontFamily: SERIF }}
              >
                {value.title}
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-[#f2efe9]/60">
                {value.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* What we do not do */}
      <section
        id="sinirlar"
        className="border-t border-[#f2efe9]/12 bg-[#f2efe9]/[0.03]"
      >
        <div className="mx-auto max-w-6xl px-6 py-20">
          <Eyebrow>Sınırlar</Eyebrow>
          <p
            className="mt-6 max-w-2xl text-[clamp(1.5rem,3.2vw,2.25rem)] leading-tight"
            style={{ fontFamily: SERIF }}
          >
            Üç şeyin nerede durduğu baştan belli.
          </p>
          <dl className="mt-12 grid gap-10 sm:grid-cols-3">
            {LIMITS.map((limit) => (
              <div key={limit.title} className="border-t border-[#f2efe9]/12 pt-5">
                <dt className="text-[15px] font-medium">{limit.title}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-[#f2efe9]/60">
                  {limit.body}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Pricing */}
      <section id="fiyat" className="mx-auto max-w-6xl px-6 py-20">
        <Eyebrow>Fiyatlandırma</Eyebrow>
        <p
          className="mt-6 max-w-2xl text-[clamp(1.5rem,3.2vw,2.25rem)] leading-tight"
          style={{ fontFamily: SERIF }}
        >
          İki plan, gizli kalem yok.
        </p>
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-2xl border p-8 ${
                plan.featured
                  ? "border-[#e0813f]/50 bg-[#e0813f]/[0.06]"
                  : "border-[#f2efe9]/15"
              }`}
            >
              <div className="flex items-baseline justify-between">
                <h3 className="text-2xl" style={{ fontFamily: SERIF }}>
                  {plan.name}
                </h3>
                <p className="text-right">
                  <span className="text-3xl" style={{ fontFamily: SERIF }}>
                    {plan.price}
                  </span>
                  <span className="ml-1 text-xs text-[#f2efe9]/50">
                    {plan.cadence}
                  </span>
                </p>
              </div>
              <p className="mt-3 text-sm text-[#f2efe9]/60">{plan.blurb}</p>
              <ul className="mt-6 space-y-2.5 text-sm">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex gap-3">
                    <span aria-hidden className="text-[#e0813f]">
                      —
                    </span>
                    <span className="text-[#f2efe9]/80">{feature}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className={`mt-8 block rounded-full py-3 text-center text-[11px] font-semibold tracking-[0.18em] uppercase transition-opacity hover:opacity-90 ${
                  plan.featured
                    ? "bg-[#e0813f] text-[#0c0c0d]"
                    : "border border-[#f2efe9]/25 text-[#f2efe9]"
                }`}
              >
                Başla
              </Link>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-2xl text-xs leading-relaxed text-[#f2efe9]/45">
          Fiyatlara KDV dahil değildir. Satıcı Paddle’dır: faturayı o keser ve
          satış vergisini kaydeder. Günlük sınır adil kullanım içindir ve 24
          saat içinde yenilenir. Taahhüt yok, istediğiniz an iptal edersiniz.
        </p>
      </section>

      {/* FAQ */}
      <section
        id="sorular"
        className="border-t border-[#f2efe9]/12 bg-[#f2efe9]/[0.03]"
      >
        <div className="mx-auto max-w-6xl px-6 py-20">
          <Eyebrow>Sık sorulanlar</Eyebrow>
          <dl className="mt-10 grid gap-x-16 gap-y-8 sm:grid-cols-2">
            {FAQ.map((item) => (
              <div key={item.q} className="border-t border-[#f2efe9]/12 pt-5">
                <dt className="text-[15px] font-medium">{item.q}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-[#f2efe9]/60">
                  {item.a}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Close */}
      <section className="mx-auto max-w-6xl px-6 py-24 text-center">
        <h2
          className="text-[clamp(2rem,5vw,3.5rem)] leading-[1.05]"
          style={{ fontFamily: SERIF }}
        >
          İlanı yazmak yerine
          <br />
          <span className="text-[#e0813f]">mülkü gezdirin.</span>
        </h2>
        <Link
          href="/signup"
          className="mt-10 inline-block rounded-full bg-[#e0813f] px-8 py-4 text-[11px] font-semibold tracking-[0.18em] text-[#0c0c0d] uppercase transition-opacity hover:opacity-90"
        >
          Hesap oluştur
        </Link>
        <p className="mt-5 text-xs text-[#f2efe9]/45">
          Erken erişim davet koduyla açılır.
        </p>
      </section>

      <footer className="border-t border-[#f2efe9]/12">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-[11px] tracking-[0.14em] text-[#f2efe9]/45 uppercase sm:flex-row">
          <span style={{ fontFamily: SERIF }} className="tracking-normal normal-case">
            Listing Suite
          </span>
          <nav className="flex gap-6">
            <Link href="/terms" className="transition-colors hover:text-[#f2efe9]">
              Kullanım şartları
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-[#f2efe9]">
              Gizlilik
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
