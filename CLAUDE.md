# CLAUDE.md — Listing Suite

> Bu dosya projenin tek doğruluk kaynağıdır. Her oturumun başında oku.
> Buradaki kurallarla çelişen bir talep gelirse **uygulama, dur ve sor.**
> Bir görev bitince §11'deki kutucuğu işaretle ve dosyayı güncelle.

---

## 1. Proje nedir

Emlakçılar (satıcı tarafı, listing agent) için bir SaaS. Emlakçı bir ilanın bilgilerini **bir kez** girer; sistem o ilanı yayına almak için gereken tüm metin ve doküman çıktılarını üretir.

**Ürünün iki yarısı var:**
1. **Üretim** — tek girdiden 9 çıktı
2. **Standart** — her çıktının, ürünün kendi yazım standardına uyacak şekilde üretilmesi

İkinci yarı ürünün farklılaştırıcısıdır ama **kullanıcıya görünmez**. Bir denetim raporu değil, bir kalite kapısıdır: kullanıcı rapor okumaz, sadece iyi metin alır. Hiçbir çıktı bu kapıdan geçmeden teslim edilmez (K11).

**Ürün dili Türkçe, hedef pazar Türkiye (A16.11).** Kullanıcının gördüğü her şey ve üretilen dokuz çıktının tamamı Türkçe. Ürün 2026-11-17'ye kadar İngilizceydi; İngilizce sürüm git geçmişinde `34d9c81`'de duruyor.

**Ama kod İngilizce kalır.** Veritabanı adları, kod tanımlayıcıları, dosya adları, yorum satırları, commit mesajları — hepsi İngilizce (§8). Türkçe yalnız iki yere girer: kullanıcıya görünen metinler ve `/lib/ai/prompts`. Bu bir üslup tercihi değil: şema ve kod ülke-nötr kalırsa ileride başka bir pazara dönmek bir çeviri işidir, yeniden yazım değil.

**Mimari ülke-nötr kalır — ürün değil.** Türkiye'yi hedefliyoruz ama §5'in kanonik kuralları (ISO 3166-1 ülke kodu, ISO 4217 para birimi, kanonik m², kanonik minor unit) **yerinde durur ve gevşetilmez**. "Nasılsa hepsi Türkiye" diye `country_code`'u atmak ya da fiyatı float yapmak, geri alınması en pahalı iki karardır. K7 ifşa bloğunun Türkiye şablonu yok; Türk kullanıcı ilk günden serbest blokla çalışır — zaten böyle tasarlanmıştı.

**Arayüz tek dilli.** i18n katmanı, sözlük dosyası, locale yönlendirmesi **yok** ve olmayacak: emlakçı Türk, ekranı Türkçe.

**Çıktının ikinci bir dili var: İngilizce (A16.13).** Bu i18n değil, bir çıktı. Sekiz çıktı Türkçe üretilir; emlakçı isterse kabul ettiği Türkçe metin İngilizceye **çevrilir** — yeniden üretilmez. Ayrım maliyetin tamamıdır: Türkçe metin ilana karşı iddia iddia doğrulandı ve standarda karşı denetlendi (§6, §7.3), kaynaktan fazlasını söylemeyen bir İngilizce metin ikisini de devralır. İngilizceyi sıfırdan yazsaydık kendi doğrulayıcısı, kendi iddia çıkarıcısı ve kendi altın seti gerekirdi — §10'un "çok dilli çıktı kapsam dışı" derken kastettiği şey tam olarak buydu.

Dolayısıyla İngilizce yolda tek yeni hata sınıfı var: çevirinin kaynakta olmayan bir şey söylemesi. Denetlenen de bu — denetçi iki metni birden okur (`translation-review.md`), sayılar ise modelsiz karşılaştırılır (`lib/text/numbers.ts`).

**Bu bir hukuk ürünü değildir.** Hiçbir ülkenin hukukuna uygunluk denetlemiyoruz, iddia etmiyoruz, ima etmiyoruz. Yaptığımız şey: evi anlatan, evde kimin oturacağını anlatmayan metin üretmek. Bu disiplin çoğu ülkede işi güvenli tarafta tutar ama bu bir hukuki sonuç değil, bir yazım standardıdır (K3).

---

## 2. DEĞİŞTİRİLEMEZ KURALLAR

Bu 11 madde pazarlığa kapalıdır. Bir görev bunlardan biriyle çelişiyorsa görevi yapma, dur ve sor.

**K1 — Fotoğrafın pikseli asla değiştirilmez.**
Görsel üretme, inpainting, ControlNet, sanal döşeme, nesne silme, gökyüzü değiştirme, arka plan kaldırma, leke/hasar temizleme **yasak**. Hiçbir görsel üretim/düzenleme modeli veya kütüphanesi projeye eklenmez.
İzinli görsel işlemleri yalnızca şunlardır: depolama, orantılı yeniden boyutlandırma, kullanıcının seçtiği kırpma, sıralama, format dönüştürme ve fotoğrafın **etrafına** şablon/marka öğesi yerleştirme.

**K2 — Model yalnızca girilmiş veriden yazar.**
Üretilen hiçbir metin, `listings` ve `listing_features` içinde karşılığı olmayan bir özellikten bahsedemez. Bu prompt talimatı değil, **kod düzeyinde doğrulanan** bir kısıttır (bkz. §7.3).

**K3 — Hukuki uygunluk iddia edilmez.**
"Garanti", "uygunluk", "yasal olarak güvenli" ve türevleri UI'da, pazarlama metninde, e-postada, dokümantasyonda geçmez. Hiçbir ülkenin adı bir uygunluk iddiasıyla birlikte kullanılmaz ("FHA compliant", "Equality Act compliant" — yasak).
İzinli dil (TR): "kendi ilan yazım standardımıza göre yazıldı", "evi anlatır, evde kimin oturacağını değil", "yayımlamadan önce gözden geçirin".
Yasak dil (TR): "mevzuata uygun", "yasalara uygun", "hukuka uygun", "yasal olarak güvenli", "uyumluluk garantisi", "garanti ederiz", "KVKK uyumlu", "[herhangi bir kanun adı] uyumlu".

**Ürün Türkçeleşince bu kuralın testi de Türkçeleşir.** K3'ü tutan şey `lib/legal/content.test.ts`'in repo genelinde grep'i ve o grep İngilizce kelimelere bakıyordu ("compliant", "guarantee", "ensure compliance"). UI Türkçe olunca o liste hiçbir şey yakalamaz ve koruma sessizce boşa düşer — en tehlikeli hata türü, çünkü test yeşil kalır. Liste yukarıdaki Türkçe terimleri de içerir; İngilizce terimler listede **kalır**, çünkü kod, yorum ve prompt dosyaları hâlâ İngilizce.

**K4 — Standart kayıtları append-only.**
`standards_reviews` ve `standards_findings` tablolarında UPDATE ve DELETE **hiç yok**. Yalnızca INSERT. Her onarım turu yeni bir review satırı yazar; bir bulgunun "çözüldüğü", sonraki turun review'ında görünmemesinden anlaşılır. Hiçbir alan sonradan güncellenmez. RLS ve veritabanı düzeyinde zorlanır.
**Tek istisna — silme hakkı:** emlakçı bir ilanı sildiğinde o ilanın kayıtları `on delete cascade` ile gider (gizlilik metni bunu vaat eder). Bir kayıt tek başına değiştirilemez ya da silinemez; yalnızca ilanıyla birlikte, bütün olarak gider. 2026-09-23 denetiminde canlıda doğrulandı.

**K5 — Portal foto setine hiçbir bindirme yapılmaz.**
Filigran, logo, iletişim bilgisi, yazı — portal setinde yasak. Dünyadaki emlak portallarının büyük çoğunluğu bunu zaten şart koşuyor. İlk fotoğraf her zaman ön cephe (`is_front_exterior = true`). Pazarlama setinde bindirme serbest.

**K6 — Üçüncü taraf sanal döşeme bayrağı zorunlu.**
Fotoğraf yüklenirken kullanıcıya "were any of these photos virtually staged?" sorulur. Evet işaretlenen fotoğraflar pazarlama çıktılarında görünür "Virtually Staged" etiketiyle çıkar ve ilan metnine standart açıklama satırı eklenir. Bu soru atlanamaz.

**K7 — Zorunlu ifşa bloğu her çıktıya sistem tarafından eklenir.**
Her emlakçının kendi pazarında yazması gereken bilgiler vardır (ABD'de brokerage adı + lisans no + Equal Housing Opportunity; İngiltere'de acente adı + redress scheme; Avustralya'da agency + licence no; başka ülkede başka şey). Sistem bunu kullanıcının insiyatifine bırakmaz: onboarding'de bir **ifşa bloğu** oluşturulur ve her metin çıktısının altına aynen basılır.
Blok iki yoldan doldurulur: tanıdığımız ülkeler için **hazır şablon** (alan alan sorar), tanımadığımız ülkeler için **serbest metin bloğu**. İkisi de yoksa üretim başlamaz.
Şablonu olan ülkeler: **TR, US, GB, CA, AU, IE, NZ.** TR en son eklendi (Faz 7) ve en geç eklenmesi tuhaftı: hedef pazar Türkiye'yken, ürünü kullanan herkesin bulunduğu tek ülke bloğunu elle yazıyordu. Diğer altısı ürün İngilizceyken geldi ve duruyor — şablon tutmanın maliyeti yok ve şema hiçbir zaman tek ülke varsaymadı. Geri kalan her ülke ilk günden serbest blokla çalışır; hiçbir ülke kapıda beklemez.
Şablonların içeriği hukuki tavsiye değildir; kullanıcının kendi bildiği bilgiyi doğru yere yazmasını kolaylaştıran bir formdur (K3).

**K8 — Scraping yok.**
Hiçbir portaldan (Zillow, Realtor.com, Rightmove, Zoopla, Idealista, Funda, REA, Domain, Hemnet, sahibinden, herhangi biri), MLS'ten veya IDX'ten veri çekme kodu yazılmaz. Tüm veri kullanıcıdan gelir.

**K9 — Sır repoda durmaz.**
API anahtarları yalnızca environment variable. `.env.local` gitignore'da. Anthropic anahtarı istemci tarafına asla düşmez; tüm LLM çağrıları server-side.

**K10 — Bağımlılık eklemeden önce sor.**
§15'teki listede olmayan her npm paketi, servis ve API için önce gerekçe yaz, onay al.

**K11 — Denetlenmemiş çıktı teslim edilmez.**
Standart kapısı kullanıcıya görünmediği için, sessizce devre dışı bırakılması kolaydır. Bırakılamaz: `assets.review_id` NOT NULL'dur, yani bir çıktı satırı ancak kendi review kaydıyla birlikte var olabilir. Bu kısıt gevşetilemez, bypass edilemez, "geçici olarak" kapatılamaz.

---

## 3. Teknoloji yığını

| Katman | Seçim | Not |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | Server Actions ve Route Handlers kullan |
| Veritabanı / Auth / Storage | Supabase | RLS her tabloda açık. Auth: **e-posta + şifre, doğrulamalı** — magic link değil |
| Stil | Tailwind CSS | Ek UI kütüphanesi eklemeden önce sor |
| LLM | Anthropic API | Aşağıdaki model tablosu |
| Ödeme | **Paddle** | Faz 3. Merchant of record — bkz. A16.8 |
| PDF | `@react-pdf/renderer`, server-side | Vercel serverless'ta puppeteer/chromium'dan çok daha az sorunlu. **Yazı tipi gömülür** (Noto, OFL, `lib/render/fonts`): PDF'in bedava gelen yüzleri (Helvetica/Times/Courier) Latin-1'dir, İ ı ş ğ ve ₺ yoktur — ilk gerçek flyer "0stanbul" ve "º500.000" yazdı. Her metin stili aileyi **açıkça** yazar; unutan tek stil o satırı sessizce Latin-1'e düşürür. `next.config.ts` bu dizini prompt'lar gibi izler |
| Test | `vitest` | §9 |
| Görsel işleme | `sharp`, server-side | Yalnız resize / format / kompozit — üretken düzenleme yok (K1) |
| Deploy | Vercel | — |

### Model seçimi

| İş | Model ID | Gerekçe |
|---|---|---|
| Metin üretimi ve onarım turu | `claude-sonnet-5` | Üretim işleri için doğru denge |
| Standart denetimi | `claude-sonnet-5` | Kalite kritik, ucuzlatma |
| İddia çıkarma / basit sınıflandırma | `claude-haiku-4-5-20251001` | Yüksek hacim, düşük karmaşıklık |

**Prompt caching zorunlu.** Yazım standardı ve stil rehberi her çağrıda tekrarlanan büyük bir sabit önektir; cache'le. Cache okumaları normal input fiyatının %10'u kadar — bu, standart katmanının maliyetini pratikte ihmal edilebilir hale getirir.

**Cache mimarisi kuralı:** cache'in minimum blok boyutu vardır ve **model sınıfına göre değişir**: Sonnet 5'te 1024 token, **Haiku 4.5'te 4096** (monoton değil — bkz. Anthropic prompt caching belgesi). Sonnet için yeterli uzunlukta yazılmış bir prompt Haiku'ya verildiğinde hiç cache'lenmez ve tek belirtisi faturadır. Bu dosya önce "Haiku ~2048" diyordu ve yanlıştı: `claim-extraction.md` ~3.900 tokenda kaldı ve **hiç** cache'lenmedi (2026-09-23 denetiminde ölçüldü: iki özdeş çağrıda 0 okuma). Üçüncü bir örnekle ~4.970 tokena çıkarıldı; ölçüm: ikinci çağrı 4.972 token cache'ten okudu. Sonnet yolları (standart 3.391, üretim 2.287 token) ölçümde cache'leniyor. `client.ts` eşiği model başına bilir ve altında kalınırsa uyarır. Standardı küçük parçalara bölersek cache hiç çalışmaz. Sabit önek **tek büyük blok** olarak kurgulanır ve sırası hiç değişmez:
`[yazım standardı + stil rehberi]` → cache breakpoint → `[ilan bağlamı + metin]`
Değişken hiçbir şey (ilan verisi, ülke kodu, tarih, kullanıcı adı) breakpoint'in üstüne yazılmaz; yazılırsa her çağrı cache'i ıskalar.

**Batch API**: gerçek zamanlı olmayan işler (toplu yeniden üretim, geçmiş ilan analizi) için kullan, %50 indirim sağlar.

**Geliştirme anahtarı:** `listing-suite-dev`, 30 günlük, **süresi doldu — 2026-11-17'de 401 `invalid x-api-key` ile doğrulandı**. Dolunca her model çağrısı 401 döner; konsolda yeni anahtar oluşturulup `.env.local`'a yazılır. Yayın için ayrı bir anahtar oluşturulur, bu kullanılmaz.

Model ID'leri değişebilir. Yeni bir modele geçmeden önce https://platform.claude.com/docs/en/about-claude/models/overview kontrol et ve sor.

---

## 4. Dizin yapısı

```
proxy.ts                       # Next 16'da middleware.ts'in yeni adı; session yeniler
/app
  /(auth)
    layout.tsx
    actions.ts                 # signUp / signIn / signOut — Zod doğrulamalı
    auth-form.tsx              # paylaşılan client form
    /login, /signup, /check-email
  /(onboarding)
    layout.tsx                 # auth var + profil YOK; profil varsa /listings
    /onboarding                # ülke, para birimi, birim tercihi
  /(app)
    layout.tsx                 # iki kapı: oturum yoksa /login, profil yoksa /onboarding
    /listings                  # liste
    /listings/new              # girdi formu
    /listings/[id]             # detay + çıktılar
    /brand                     # marka kiti
    /settings
    /settings/disclosure       # K7 ifşa bloğu
  /auth/confirm/route.ts       # e-posta doğrulama linkini oturuma çevirir
  /p/[slug]                    # public tek-mülk sayfası (auth yok)
  /api
    /generate/route.ts
    /export/[type]/route.ts
/lib
  /ai
    client.ts                  # Anthropic client, tek yerden
    context.ts                 # ListingContext tipi + saf kurulum + promptFacts
    load-context.ts            # server-only; veritabanından okur, context.ts'i çağırır
    generate.ts                # çıktı üreticileri
    assemble.ts                # saf; prompt girdisi + K6/K7 son montajı
    prompts.ts                 # server-only; prompt dosyalarını okur ve tutar
    standard-version.ts        # STANDARD_VERSION + parmak izi (§6.2)
    standards.ts               # standart denetimi (§6) — server-only
    standards-schema.ts        # saf; model yanıtını ayrıştırır ve doğrular
    outputs.ts                 # saf; tip başına sınır, prompt dosyası, içerik ayrıştırıcı
    attention.ts               # saf; §6.4 işareti ve notu
    repair.ts                  # onarım turu (§6.1)
    verify.ts                  # K2 doğrulaması (§7.3) — server-only
    verify-schema.ts           # saf; iddia karşılaştırması, modelsiz
    orchestrate.ts             # §7.5 zinciri
    /prompts                   # tüm prompt'lar burada, kodun içine gömme
      standard.md              # tek büyük sabit önek — cache'lenen blok
      /generation              # çıktı tipi başına üretim prompt'u
      claim-extraction.md
      repair.md
  /disclosures
    /templates                 # us.ts, gb.ts, ca.ts, au.ts, ie.ts, nz.ts …
    render.ts                  # blok metnini üretir
  /geo
    countries.ts               # GENERATED: 250 ülke (249 ISO + XK)
  /text
    turkish.ts                 # saf; Türkçe katıştırma, ek toleranslı gövde eşleşmesi, sayı okuması
  /units
    convert.ts                 # m² ↔ sq ft, kanonik m²
  /money
    currencies.ts              # GENERATED: 162 ISO 4217 kodu
    format.ts                  # ISO 4217 minor unit, Intl.NumberFormat
  /supabase
    client.ts                  # tarayıcı
    server.ts                  # Server Component / Action / Route Handler
    proxy.ts                   # updateSession — kök proxy.ts bunu çağırır
    types.ts                   # GENERATED, elle yazma (§8)
  /listings
    qualifiers.ts              # saf; nitelik sözlüğü — form, bağlam, prompt ve doğrulayıcı aynısını kullanır
  /photos
    sets.ts                    # portal-safe / marketing-safe ayrımı
  /render
    flyer.tsx                  # 2 şablon, react-pdf
    flyer-data.ts              # saf; flyer içeriğinin kararları
    /fonts                     # gömülü Noto yüzleri (OFL) — PDF'in Türkçesi
    social.tsx, page.tsx
/components
/supabase/migrations
/tests
  /golden                      # altın test seti (§9) — gerçek model çağrısı, ayrı komut
/types
```

**Kural:** prompt metinleri `/lib/ai/prompts` dışında hiçbir yerde yazılmaz. Kod içine gömülü string prompt yasak.

---

## 5. Veri modeli

Tüm tablolarda RLS açık. Kullanıcı yalnızca kendi `agent_id`'sine ait satırları görür.

```sql
-- Emlakçı profili
agents
  id uuid pk references auth.users
  full_name text not null
  country_code text not null            -- ISO 3166-1 alpha-2; ilan formunda varsayılan
  unit_preference text not null default 'metric'
    check (unit_preference in ('metric','imperial'))
  currency_code text not null           -- ISO 4217, varsayılan
  phone text                            -- E.164
  default_description_limit integer not null default 1000   -- §7.2
  created_at timestamptz default now()

-- K7: zorunlu ifşa bloğu. Boşsa üretim başlamaz.
agent_disclosures
  agent_id uuid pk references agents
  template_country text                 -- hangi şablon kullanıldı; null = serbest blok
  fields jsonb                          -- şablon alanları: {"brokerage_name":"…","license_number":"…"}
  free_text text                        -- şablon yoksa kullanıcının kendi yazdığı blok
  rendered_block text not null          -- her çıktının altına AYNEN basılan son metin
  updated_at timestamptz default now()

-- Marka kiti
brand_kits
  id uuid pk
  agent_id uuid not null unique references agents   -- tek kit; ListingContext.brand tekil
  logo_path text                        -- 'brand-assets' bucket (private), '<agent_id>/logo.png'
  headshot_path text                    -- '<agent_id>/headshot.jpg'
  primary_color text                    -- check: lowercase #rrggbb
  secondary_color text                  -- check: lowercase #rrggbb
  font_choice text not null default 'sans'
    check (font_choice in ('sans','serif','mono'))   -- aile, font adı değil
  created_at timestamptz default now()
  updated_at timestamptz default now()

-- İlan
listings
  id uuid pk
  agent_id uuid references agents
  slug text unique not null             -- public sayfa için
  country_code text not null            -- ISO 3166-1 alpha-2; mülkün ülkesi (agent'ınki değil)
  admin_area text                       -- state / province / region / county — opsiyonel
  locality text not null                -- city / town
  postal_code text                      -- opsiyonel: bazı ülkelerde yok
  address_line text not null
  property_type text not null                -- 0022: son üçü Türk kategorileri
    check (property_type in ('house','apartment','condo','townhouse','land',
                             'commercial','villa','summer_house','duplex'))
  -- 'duplex' Türkçe dubleks: iki kata yayılan TEK konut. Kuzey Amerika'daki
  -- duplex (bir binada iki konut) değil; slug aynı, kavram değil. Ayıran şey
  -- etiket (lib/listings/form.ts).
  listing_kind text not null default 'sale'   -- 0026
    check (listing_kind in ('sale','rent'))   -- satılık | kiralık
  beds numeric                          -- opsiyonel
  baths numeric                         -- opsiyonel
  rooms numeric                         -- opsiyonel; Avrupa'da baskın kalıp
  area_sqm numeric                      -- KANONİK. imperial girdi çevrilerek yazılır
  lot_sqm numeric                       -- KANONİK
  year_built integer
  price_minor_units bigint              -- ISO 4217 minor unit; float YASAK.
                                        -- 0026: satılıkta fiyat, kiralıkta
                                        -- AYLIK KİRA. İkinci bir sütun değil
  monthly_dues_minor_units bigint       -- 0022, aidat. İlanın kendi para
                                        -- biriminde; null = girilmedi, 0 DEĞİL
  deposit_minor_units bigint            -- 0026, depozito. Yalnız kiralıkta;
                                        -- null = girilmedi, 0 DEĞİL
  currency_code text not null           -- ISO 4217
  portal_reference text                 -- MLS no / portal ilan no — serbest, opsiyonel
  description_limit integer             -- 0028, §7.2: bu ilana özel uzunluk.
                                        -- null = hesabın varsayılanı geçerli,
                                        -- varsayılanın KOPYASI değil
  status text not null default 'draft'
    check (status in ('draft','active','pending','sold'))
  created_at timestamptz default now()
  updated_at timestamptz default now()

-- Kontrollü özellik sözlüğü — K2'nin temeli
feature_catalog
  id uuid pk
  slug text unique not null             -- 'hardwood_floors', 'attached_garage'
  label text not null
  category text not null                -- 'interior','exterior','systems','community'
  value_type text not null default 'none'
    check (value_type in ('none','number','enum'))
  value_unit text                       -- 'car','year','kw' — yalnız value_type='number'
  value_options text[]                  -- yalnız value_type='enum'
  qualifiers text[] not null default '{}'  -- 0017: 'extent' | 'position' | 'orientation' alt kümesi
  active boolean not null default true
  -- feature_catalog_value_shape: üç şekil birbirini dışlar. 'enum' options'sız,
  -- 'none' unit'li satır veritabanına giremez — yorum değil, check kısıtı.
  -- Satırlar yalnız migration ile eklenir; hiçbir role insert/update/delete yok.

-- İlanın özellikleri (serbest metin YOK)
listing_features
  listing_id uuid references listings
  feature_id uuid references feature_catalog
  value_numeric numeric                 -- value_type='number' ise zorunlu, aksi halde null
  value_option text                     -- value_type='enum' ise value_options içinden, aksi halde null
  extent text                           -- 0017, opsiyonel: throughout | partial
  position text                         -- 0017, opsiyonel: front | rear | side | wraparound
  orientation text                      -- 0017, opsiyonel: 8 pusula yönü (aspect ile aynı)
  primary key (listing_id, feature_id)
  -- Nitelikler (0017): yalnız katalog satırı o türü kabul ediyorsa girilebilir
  -- (trigger zorlar), seçenek listeleri check kısıtı. Boş = kaydedilmedi, ve
  -- metin o konuda HİÇBİR ŞEY söylemez (standart v2). Seçenekler
  -- /lib/listings/qualifiers.ts'te de var; test migration dosyasını okuyup
  -- ikisini karşılaştırır. Hangi özellik hangi niteliği alır: zeminler,
  -- yerden ısıtma, yüksek tavan, cam → extent; bahçe/patio/deck/teras →
  -- position + orientation; çim/avlu/garajlar/carport/garaj yolu → position;
  -- balkon/çatı terası → orientation.
  -- Bu kural bir trigger'la zorlanır (validate_listing_feature), çünkü check
  -- kısıtı başka tabloyu okuyamaz. "two-car garage" iddiasının gerçek bir
  -- sayıya dayanıp dayanmadığı burada belirlenir — K2 bunun kodda olmasını
  -- şart koşuyor, prompt'ta değil. feature_id FK'si on delete RESTRICT.

-- Fotoğraflar — sadece depolama ve meta, piksel dokunulmaz (K1)
listing_photos
  id uuid pk
  listing_id uuid references listings
  storage_path text not null
  sort_order integer not null
  is_front_exterior boolean not null default false  -- K5
  third_party_virtually_staged boolean not null     -- K6, nullable DEĞİL
  room_label text
  created_at timestamptz default now()
  -- K5: ilan başına EN FAZLA bir ön cephe — partial unique index
  -- (listing_id) where is_front_exterior. Yenisini seçmek eskisini önce
  -- temizlemeyi gerektirir; ters sıra index'e takılır.
  -- K6: sütunun VARSAYILANI YOK. Varsayılan koymak "soru sorulmadan satır
  -- yazılabilir" demekti — sütunun varlık sebebi tam olarak bunu engellemek.
  -- Bu, üretilen TypeScript tipine de yansıyor: Insert'te zorunlu alan.
  -- sort_order unique DEĞİL; sıra değiştirmenin ara hâli olur, okuma
  -- created_at ile eşitlik bozar.

-- Üretilen her çıktı
assets
  id uuid pk
  listing_id uuid references listings
  type text not null      -- 'listing_description','short_description','social_caption',
                          -- 'reel_script','email','flyer','landing_page','viewing_invite'
  version integer not null
  content jsonb not null
  source text not null check (source in ('generated','repaired','edited'))
  needs_attention boolean not null default false   -- §6.4 nadir yolu
  review_id uuid NOT NULL references standards_reviews   -- K11
  language text not null default 'tr'              -- 0024, A16.13
    check (language in ('tr','en'))
  created_at timestamptz default now()
  unique (listing_id, type, language, version)
  -- Her dil kendi sürümünü sayar. İngilizce metin, Türkçenin yeni bir sürümü
  -- değil; aynı ilanın başka bir çıktısı. Ortak sayaç "sürüm 4"ü dili
  -- bilmeden anlamsız hale getirirdi.
  -- Varsayılan 'tr': 0024 öncesi yazılmış her satır Türkçeydi ve bu bir
  -- tahmin değil, kaydın kendisi (ürün o tarihte tek dilliydi).

-- Standart denetimi — APPEND ONLY, hiç UPDATE yok (K4)
standards_reviews
  id uuid pk
  listing_id uuid references listings
  asset_type text not null
  round integer not null      -- 0 = ilk üretim, 1..2 = onarım turları
  input_text text not null
  status text not null        -- 'clean','issues'
  country_code text not null  -- bağlam olarak modele verilen ülke (§6.2)
  standard_version text not null
  model_id text not null
  language text                -- 0024: 'tr' | 'en'; null = kaydedilmedi
                               -- K4: sütun eklenmeden önceki satırlara 'tr'
                               -- yazmak bir tahmini kanıt diye saklamak olurdu
  reviewed_at timestamptz default now()

standards_findings
  id uuid pk
  review_id uuid references standards_reviews
  category text not null      -- §6.2'deki kategoriler
  severity text not null      -- 'block','warn','info'
  excerpt text not null
  explanation text not null
  suggestion text

-- v1'de 'team' YALNIZCA koltuk faturalamasıdır: her agent kendi hesabıyla
-- çalışır, takım içi ilan paylaşımı yoktur. Gerçek takım (teams/team_members,
-- listings.team_id, paylaşılan marka kiti) her RLS politikasının yeniden
-- yazılması demek — kapsam dışı (§10).
subscriptions
  agent_id uuid pk references agents
  plan text check (plan in ('solo','team'))
  paddle_customer_id text not null
  paddle_subscription_id text not null unique
  paddle_price_id text                  -- plan değişikliği burada görünür
  current_period_end timestamptz
  -- status Paddle'ın kendi kelimeleriyle saklanır:
  -- active / trialing / past_due / paused / canceled. Kendi uydurduğumuz bir
  -- durum, paranın gerçekten ödenip ödenmediğini belirleyenden ayrışırdı.
  -- Satırı YALNIZCA webhook yazar (service_role); authenticated yalnız okur.
  status text
```

**Migration kuralı:** şema değişikliği yalnızca `/supabase/migrations` altında numaralı SQL dosyasıyla yapılır. Doğrudan panelden şema değiştirme.

**Proje ayarları (kurulumda seçildi, değiştirme).** Proje ref: `dltdopginoviujjzqgdz`, bölge `us-east-1`, org `web2`. Üçü de veritabanına sorularak doğrulandı:
- Data API: **açık** — `pgrst_ddl_watch` / `pgrst_drop_watch` event trigger'ları mevcut.
- "Expose new tables automatically": **kapalı** — `postgres` rolünün `public` şemasındaki default privileges'ında `anon`/`authenticated` için `arwd` yok (`Dxtm` kalıntısı var, ilk migration'da temizlenecek).
- "Automatic RLS": **açık** — `ensure_rls` event trigger'ı aktif.

**Geliştirme portu 3001.** 3000'i başka bir proje (web1) kullanıyor. `npm run dev` ve `npm start` porta sabitlendi; `NEXT_PUBLIC_SITE_URL` ve Supabase panelindeki **Site URL** de `http://localhost:3001` olmalı — e-posta doğrulama linki `{{ .SiteURL }}` üzerinden kurulduğu için buradaki uyuşmazlık linki sessizce bozar.

**E-posta şablonu — ertelendi, yayın öncesi yapılacak (§12).** Auth → Templates → "Confirm signup" şablonunda `{{ .ConfirmationURL }}` yerine:
```
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
```
Sebebi: varsayılan şablon PKCE `code` akışını kullanıyor ve `code_verifier` kayıt olan tarayıcının çerezinde duruyor. Kullanıcı bilgisayarda kayıt olup e-postayı telefonundan açarsa doğrulama başarısız olur — ki insanlar tam olarak bunu yapar. `token_hash` cihazdan bağımsız çalışır.
**Acil değil:** `/auth/confirm` ikisini de kabul ediyor, auth şablon değişmeden çalışıyor. Değiştirmek yalnızca cihaz değiştirme senaryosunu kurtarır. Site URL gerçek alan adına geçerken birlikte yapılacak.

**Bilinen yanlış pozitif — panik yapma.** Supabase güvenlik denetçisi `public.rls_auto_enable()` için "anon bu SECURITY DEFINER fonksiyonu çağırabilir" uyarısı veriyor. Vermiyor: fonksiyon `RETURNS event_trigger`, doğrudan çağrıldığında Postgres `trigger functions can only be called as triggers` hatası döndürüyor — test edildi. Lint yalnız "SECURITY DEFINER + public şema + EXECUTE herkeste" kalıbına bakıyor, dönüş tipini görmüyor. Otomatik RLS açık kaldığı sürece bu uyarı listede kalacak.

**Yetki kuralı — K4'ün ikinci katmanı.** Otomatik yetki kapalı olduğu için her migration kendi `grant` satırlarını yazar. Bu bir zahmet değil, kuralın kendisidir: yetki verilmemiş bir işlem RLS politikası olsa bile yapılamaz.
```sql
-- Append-only tablolar: UPDATE ve DELETE hiçbir role verilmez (K4)
grant select, insert on standards_reviews  to authenticated;
grant select, insert on standards_findings to authenticated;

-- Public sayfanın okuduğu tablolar: anon YALNIZ select (§5, public RLS)
grant select on listings, assets, listing_photos to anon;
```
Böylece K4 "UPDATE politikası yazmayı unutmadık" değil, "UPDATE yetkisi veritabanında yok" seviyesinde durur. Politika unutulabilir; verilmemiş yetki unutulamaz.

**K4'ün zorlanması:** `standards_reviews` ve `standards_findings` için RLS yalnız INSERT ve SELECT verir. UPDATE ve DELETE politikası **hiç yazılmaz**. Bir bulgu düzeltildiğinde eski satır değişmez; bir sonraki turun review'ında o bulgunun yokluğu düzeltmenin kanıtıdır.

**Politikalar servis rolünü bağlamaz — yetkiler bağlar.** Canlı veritabanında ölçüldü: `service_role` ve `postgres` rollerinde `rolbypassrls = true`, yani RLS politikaları onlar için görünmez, `force row level security` bile bunu değiştirmez (BYPASSRLS, FORCE'u yener). Dolayısıyla katmanların yükü eşit değil:

| Katman | Kimi durdurur |
|---|---|
| UPDATE/DELETE politikası yazmamak | `authenticated` — her PostgREST isteğinin geldiği rol |
| UPDATE/DELETE/TRUNCATE **yetkisi vermemek** | `service_role` — RLS'i baypas eder, yalnız eksik yetki durdurur. **Asıl taşıyıcı katman bu** |
| `force row level security` | BYPASSRLS'i olmayan bir tablo sahibi. Migration rolünü durdurmaz |

`service_role`'un TRUNCATE yetkisi şema varsayılanlarından geliyordu ve migration 0008 ile geri alındı; TRUNCATE RLS'e tabi değildir, WHERE almaz ve tabloyu tek seferde boşaltır.

K4'ün dürüst ifadesi: **uygulamanın erişebildiği hiçbir rol bir satırı değiştiremez veya silemez.** Migration rolü değiştirebilir — çünkü tabloyu düşürebilir de; hiçbir politika düzeni bunu değiştirmez. §12'deki "UPDATE denemesi test edildi" maddesi bu yüzden **`authenticated` rolüyle** koşulmalıdır; migration rolüyle koşulursa geçer ve hiçbir şey kanıtlamaz.

**Kanonik birim kuralı:** alan her zaman m² olarak saklanır. `unit_preference = 'imperial'` olan kullanıcı sq ft girer, `/lib/units/convert.ts` çevirir, veritabanına m² yazılır; görüntülemede ve çıktıda geri çevrilir. Veritabanında hiçbir zaman iki birim bir arada bulunmaz.

**Kanonik para kuralı:** `price_minor_units` + `currency_code`. "Cent" varsayımı yoktur — minor unit basamağı para birimine göre değişir (JPY 0, USD/EUR 2, KWD 3). Biçimlendirme `Intl.NumberFormat` ile, `/lib/money/format.ts` üzerinden. Float yasak.

**Kiralığın ayrı bir fiyat sütunu yoktur.** `listing_kind = 'rent'` iken `price_minor_units` aylık kiradır. Alternatif — `rent_minor_units`'i `price_minor_units`'in yanına koymak — her okuyucunun önüne iki para sütunu koyup "hangisi geçerli" sorusunu sonsuza kadar sordururdu: broşür, public sayfa, doğrulayıcı ve yazılacak her sorgu. Bir kez cevaplanan bir soru daha iyidir; bedeli sütun adının satırların yarısı için biraz yanlış olması, ve onu bir yorum düzeltir.

**Standart kiralıkta çalışır.** §6.2'nin yakaladığı ifadeler — "bayan kiracı", "öğrenciye verilmez", "bekâra verilmez", "aileye uygun" — neredeyse tamamen kira dilidir. Ürün 0026'ya kadar kiralık ilan ifade edemiyordu, yani görünmez kalite kapısı, kurulduğu metin türünü hiç görmemişti. Altın sette artık beş kiralık vaka var ve vaka şekli testi bunu zorunlu tutuyor.

**Aidatın kendi para birimi yoktur** — ilanın para birimini kullanır. Fiyatı bir para biriminde, aidatı başka birinde faturalanan bir ilan bu ürünün vakası değil; ikinci bir `currency_code` sütunu koymak, her okuyucuyu "hangisi geçerli" sorusuna mecbur ederdi.

**`monthly_dues_minor_units` null'dır, 0 değil.** Ayrım K2'yi taşıyor: aidat girilmemiş bir ilanın metni aidattan **hiç söz etmemeli**. 0 yazsaydık model "aidat yok" diye yazardı ve bu kimsenin girmediği bir iddiadır. Aynı mantık `promptFacts`'te de duruyor — girilmeyen alan modele giden bloğa hiç yazılmaz.

**Nitelikli özellikler (K2'yi genişletir):** `value_type` olmadan katalog yalnızca boolean bilgi taşır; model "attached garage" diyebilir ama "two-car garage" diyemez — dese K2 ihlali olur. `value_numeric` / `value_option` bu boşluğu **serbest metin açmadan** kapatır: kullanıcı yalnız katalogda tanımlı tipte ve tanımlı seçeneklerden değer girer, `verify.ts` iddiayı bu değere karşı doğrular.

**`assets` akışı:** sıra her zaman `standards_reviews` INSERT → `assets` INSERT şeklindedir; FK yönü ve K11 bunu zorunlu kılar. Kullanıcı metni elle düzenlerse eski satır **değiştirilmez**: yeni denetim koşar, `version` artar, `source = 'edited'` yazılır.

**Public sayfa RLS'i (`/p/[slug]`, auth yok):** anon rolü için ayrı, dar okuma politikaları — `listings` **yalnız `status <> 'draft'`**, `assets` yalnız `type = 'landing_page'` ve en güncel version, `listing_photos` yalnız o ilanın satırları. Diğer çıktı tipleri anon'a kapalı. Fotoğraf bucket'ı **private**; public sayfa fotoğrafları server component içinde üretilen signed URL ile servis edilir.

**Neden `active` değil `<> 'draft'`:** bu bölüm önce "yalnız `active`" diyordu ve A16.4 ile çelişiyordu — A16.4 satılmış ilanın sayfasının **kalmasını** şart koşuyor. İkisi birden harfiyen uygulanamaz. Üstelik "yalnız active" satış sürecinde (`pending`) sayfanın kaybolup satış bitince geri gelmesi demekti; kimsenin istemediği davranış. Kural şu hale getirildi: **bir ilan yayımlandıysa açıktır ve açık kalır; yalnız `draft` özeldir**, çünkü taslak hiç yayımlanmadı. Tek tanım `listing_is_public()` fonksiyonunda (0011), her anon politikası onu çağırır ki ayrışamasınlar.

**anon'un okuduğu iki ek şey.** `agent_disclosures.rendered_block` — K7 her çıktının altına bloğu şart koşuyor ve public sayfa bir çıktıdır; blok zaten yayımlanmak için var. `agents.unit_preference` — **sütun düzeyinde** yetkiyle (0012), satır politikasıyla değil: `grant select (unit_preference)`. Yoksa sayfa alanı ülkeden tahmin ediyordu ve metrik bir emlakçının İngiltere ilanında üretilen metin "160 m²" derken kutu "1,722 sq ft" diyordu — aynı mülk, aynı sayfa, iki birim. İsim, telefon, limit anon'a kapalı kalır.

**Public sayfa indekslenmesi:** `status = 'active'` iken sayfa arama motorlarına açıktır — emlakçının işine yarayan şey budur. `sold` olduğunda sayfa **silinmez**: `noindex` işaretlenir ve üstüne "no longer on the market" bandı basılır. Satılmış ilanın canlı kalması hem emlakçının portföy vitrinidir hem de dışarıdaki linkleri kırmaz. `pending` de aynı şekilde açık kalır ve `noindex` alır, üstünde "under offer" bandıyla — indekslenen tek durum `active`.

---

## 6. Yazım standardı katmanı

### 6.1 Çalışma şekli — görünmez kalite kapısı

Kullanıcı **denetim raporu görmez.** Zincir arka planda çalışır, sorunları kendi düzeltir ve kullanıcıya temiz metin teslim eder.

```
round 0   üret (sonnet-5)
          ├─ iddia doğrulama (haiku, §7.3)      ┐ paralel
          └─ standart denetimi (sonnet-5, §6.2) ┘
          │
          ├─ bulgu yok  → assets INSERT (source='generated') ✓ biter
          └─ bulgu var  ↓

round 1   onarım (sonnet-5): metin + bulgular + "yalnız bunları düzelt, gerisine dokunma"
          → yeniden doğrulama + denetim
          ├─ temiz → assets INSERT (source='repaired') ✓ biter
          └─ hâlâ var ↓

round 2   ikinci onarım + denetim
          ├─ temiz → assets INSERT (source='repaired') ✓ biter
          └─ hâlâ 'block' var → §6.4
```

- **Sert üst sınır: 2 onarım turu.** Sonsuz döngü yok, maliyet sınırlı (en kötü hâlde çıktı başına 3 üretim + 3 denetim + 3 doğrulama).
- **Her tur kendi `standards_reviews` satırını yazar** (`round` = 0, 1, 2). Hiçbir satır güncellenmez (K4).
- Denetim **ayrı bir geçiştir**, üretim prompt'unun içine gömülmez. Gömülürse ne kaydı olur ne de ölçülebilir.
- `warn` seviyesi de onarımı tetikler. Kullanıcı görmediği için "kullanıcı karar versin" seçeneği yok; düzeltiriz.
- `info` seviyesi onarımı tetiklemez, sadece kaydedilir.

### 6.2 Standart

**Temel ilke: evi tarif et, evde kimin oturacağını değil.**

Bu ilke tek bir ülkenin hukukundan türemedi ve tek bir ülkeye yazılmadı. ABD, Kanada, İngiltere, İrlanda, Avustralya, Yeni Zelanda ve AB ülkelerinin ayrımcılık düzenlemeleri farklı metinler ama aynı yöne bakıyor: ilan, mülkü anlatmalı, kimin oturmasının uygun olacağını değil. Biz bunu bir **yazım standardı** olarak uyguluyoruz — hangi ülkenin hangi maddesini karşıladığını iddia etmeden (K3).

**Standart Türkiye'de de aynen durur (A16.11) — ve burada bir şeye mal olur.** Türk ilan piyasasının yerleşik alışkanlığı tam tersi: "aileye uygun", "öğrenciye uygun değil", "bekâra verilmez", "bayan kiracı" cümleleri rutin olarak yazılıyor ve emlakçı bunları bir kusur değil, bir filtre olarak görüyor. Yani görünmez kalite kapımız, kullanıcının yazmayı *beklediği* cümleyi düzeltecek.

Standardı yine de gevşetmiyoruz, üç sebeple. **Bir:** standart ürünün ikinci yarısı (§1); kaldırırsak elimizde sıradan bir metin üreteci kalır. **İki:** kapı görünmez (§6.1) — kullanıcı bir uyarı görmüyor, sadece o cümlenin olmadığı temiz bir metin alıyor, yani sürtünme hissetmiyor. **Üç:** bu cümleler ilanda kalıcı ve aleni bir iz; kiracı seçimi emlakçının görüşmede yaptığı bir şey, ilan metnine yazılması ayrı bir risk.

Buradaki duruşumuz K3'ün aynısı: Türk hukukuna uygunluk **denetlemiyoruz, iddia etmiyoruz, ima etmiyoruz.** Bu bir yazım standardı. Kullanıcı o cümleyi gerçekten istiyorsa metni elle düzenleyebilir — §6.4'teki yol açık, export engellenmiyor.

Kategoriler Türkçe'de şöyle karşılık buluyor (tam liste `standard.md`'de):

| Kategori | Türkçe tipik örnek |
|---|---|
| `protected_class_direct` | "bayan kiracı", "Türk vatandaşı", "Suriyeli olmayan", "dindar aile" |
| `occupant_targeting` | "aileye uygun", "yeni evliler için ideal", "çalışan profesyoneller için" |
| `proxy_language` | "temiz aile ortamı", "seçkin site sakinleri", "kaliteli komşu" |
| `exclusionary` | "öğrenci olmaz", "bekâra verilmez", "çocuklu aile kabul edilmiyor" |
| `steering` | "mahallesi çok düzgün", "komşuları hep memur" |
| `unverified_claim` | Girdide yokken "ulaşımı çok rahat", "yeni yapılmış", "aidatı düşük" |

**Evcil hayvan kuralı bulgu değildir.** "Evcil hayvan kabul edilmez" mülkün kuralıdır, sakinin kimliği değil — puffery gibi, hiçbir kategoriye girmez. Bunu `exclusionary` saymak cazip ama yanlış olurdu: severity kategoriden türetiliyor (kodda, modelden değil), yani bir örneğe özel `warn` veremeyiz; `exclusionary` altına koysak `block` olur ve Türkiye'de son derece yaygın, meşru bir kira şartını her ilanda onarım turuna sokardık. Aynı mantık sigara ve "depozito şarttır" gibi şartlar için de geçerli.

Kelime listesi kullanma. Piyasada dolaşan yasaklı kelime listeleri hem yanlış pozitif hem yanlış negatif üretiyor. Anlam bazlı değerlendir.

| Kategori | Ne aranır | Örnek |
|---|---|---|
| `protected_class_direct` | Kişisel bir özelliğe doğrudan atıf (ırk, renk, din, cinsiyet, cinsel yönelim, aile durumu, ulusal köken, engellilik, yaş, medeni durum, gelir kaynağı) | "Christian community", "no children" |
| `occupant_targeting` | İdeal sakini tarif etme | "perfect for a growing family", "ideal for young professionals", "great starter home", "empty nesters" |
| `proxy_language` | Aynı ayrımı dolaylı yapan dil | "safe neighborhood", "exclusive community", dini yapıyı satış argümanı yapmak |
| `exclusionary` | Dışlayıcı ifade | "adults only", "no wheelchairs", "English speakers preferred" |
| `steering` | Bölgede kimin yaşadığını anlatma | "quiet, established neighbors" |
| `unverified_claim` | K2 ihlali — girilmemiş özellik iddiası | Girdide yokken "top-rated schools", "new roof" |

**Önem seviyeleri:**
- `block` — `protected_class_direct`, `exclusionary`, `unverified_claim`
- `warn` — `occupant_targeting`, `proxy_language`, `steering`
- `info` — belirsiz

**Tek standart, ülke çatalı yok.** `country_code` modele **bağlam** olarak verilir (aynı ifade farklı pazarlarda farklı okunabilir) ama kural setini çatallamaz ve `standards_reviews.country_code`'a izlenebilirlik için yazılır. Ülkeye özgü hukuki kural setleri **kapsam dışıdır** (§10) — o yola girersek 195 ülkenin hukukunu iddia etmiş oluruz.
Ülkeye özgü olan tek şey **ifşa bloğudur** (K7) ve o da bir form, bir kural seti değil.

**Sürüm:** her standart değişikliğinde `standard_version` artar ve `standards_reviews`'a yazılır. Eski kayıtlar yeniden yorumlanmaz.

**`unverified_claim` sınırı — sübjektif dil iddia değildir.** Bu kategori `block` olduğu için tanımı dar tutulmazsa her üretim onarım turuna girer ve maliyet üçe katlanır. Ayrım:

| Sayılır (doğrulanır) | Sayılmaz (puffery) |
|---|---|
| Ölçülebilir/kontrol edilebilir önerme: "new roof", "granite countertops", "5 minutes from the station", "recently renovated", "low service charge" | Sübjektif niteleme: "stunning", "charming", "must-see", "beautifully appointed", "a rare find" |
| Üçüncü tarafa atfedilen olgu: "award-winning district", "sought-after neighborhood" | Genel davet dili: "book your viewing today", "welcome home" |

Kural: **bir cümle yanlış çıkarsa satıcı sorumluluk doğurabiliyorsa iddiadır.** Beğeni bildiren sıfat iddia değildir.

**Listelenmiş özelliğe eklenen bilgi de iddiadır (standart v2).** Bir özellik yalnızca *var olduğunu* söyler; sayı ya da seçenek ancak girildiyse vardır. Özelliğin **nerede** olduğu ("garage out front", "garden to the rear", "south-facing"), **ne kadar yayıldığı** ("hardwood floors throughout", "every room"), **fiziksel ayrıntısı** ("enclosed garden", yalnız şömine listeliyken "wood-burning fireplace") ve **yapım yılından çıkarılan nitelik** ("a period known for solid construction") girilmediyse `unverified_claim`'dir. Sebep: formda bunları girecek alan yoksa, model bunları yazdığında bilmeden uyduruyor — ilk canlı üretim garajı kimsenin koymadığı bir yere koydu. Özelliğin kendi adındaki kelime ("private garden") ve özelliğe bağlı görüş ("a handsome fireplace", "beautifully kept throughout") ek değildir.

Dikkat: "sought-after neighborhood" hem `unverified_claim` hem `proxy_language` olabilir. İkisi de kaydedilir; en yüksek severity onarımı belirler.

### 6.3 Dil disiplini (K3)

Standart katmanı görünmez olduğu için UI'da onun hakkında **hiç konuşulmaz** — ne övünerek ne özür dileyerek. Kullanıcı "iyi metin" görür, "denetlenmiş metin" değil.

Ürün metninde izinli:
- "Evi anlatır, evde kimin oturacağını değil"
- "Her çıktı aynı yazım standardıyla yazılır"
- "Yayımlamadan önce gözden geçirin"

Her yerde yasak:
- "Mevzuata uygun", "yasalara uygun", "uyumluluk garantisi", "yasal olarak güvenli"
- "[herhangi bir kanun/kurum] uyumlu" — KVKK dahil
- Yeşil onay tiki + "uygun"
- Kullanıcıya "metninizde 3 sorun bulduk" demek — artık böyle bir ekran yok

### 6.4 Nadir yol — onarılamayan çıktı

İki onarım turundan sonra `block` seviyesinde bulgu kalırsa:

- `assets` satırı `needs_attention = true` ile yazılır (K11 gereği yine de bir review'ı vardır)
- Çıktı **teslim edilir**, export engellenmez — denetçi değiliz. Ama ilgili cümle inline işaretlenir ve tek satır not düşülür.
- Not **bir uyum raporu değil, somut bir eylem çağrısıdır.** Kategoriye göre:
  - `unverified_claim` → "We couldn't match 'granite countertops' to your listing details. Add it to the listing, or edit this line." — kullanıcıyı ilan formuna yönlendirir, çünkü asıl sebep genelde girdinin ince olmasıdır.
  - diğerleri → "This line needs your eye before publishing."
- Kullanıcı düzenler ya da olduğu gibi kabul eder; işaret kalkar, yeni `version` yazılır.

Bu yolun **%1'in altında** kalması beklenir. Sık tetikleniyorsa sebep standarttadır, kullanıcıda değil: §9'daki test setiyle bak.

---

## 7. Üretim hattı

### 7.1 ListingContext

Tüm çıktılar tek bir nesneden türer. Bu nesne dışında hiçbir veri prompt'a girmez.

```ts
type ListingContext = {
  address: {
    countryCode: string;      // ISO 3166-1 alpha-2
    adminArea?: string;
    locality: string;
    postalCode?: string;
    line: string;
  };
  propertyType: 'house' | 'apartment' | 'condo' | 'townhouse' | 'land' | 'commercial';
  listingKind: 'sale' | 'rent';   // price'ın ne anlama geldiğini bu söyler
  specs: {
    beds?: number;
    baths?: number;
    rooms?: number;
    areaSqm?: number;         // kanonik; sunum birimi ayrı taşınır
    lotSqm?: number;
    yearBuilt?: number;
  };
  unitPreference: 'metric' | 'imperial';
  price?: { minorUnits: number; currencyCode: string };
  deposit?: { minorUnits: number; currencyCode: string };   // yalnız kiralık
  features: {
    slug: string;
    label: string;
    category: string;
    value?: { kind: 'number'; amount: number; unit?: string }
           | { kind: 'enum'; option: string };   // yalnız katalogda tanımlıysa
    qualifiers?: { extent?: string; position?: string; orientation?: string };
                                                  // yalnız girilenler; boş nesne hiç yok
  }[];                                            // yalnızca listing_features
  photos: { roomLabel?: string; isVirtuallyStaged: boolean }[];
  agent: { name: string; phone?: string };
  disclosureBlock: string;    // K7 — çıktının altına aynen basılır, model yeniden yazamaz
  brand?: { primaryColor: string; secondaryColor: string; logoUrl?: string };
};
```

`disclosureBlock` modele "şunu güzelleştir" diye verilmez; üretimden **sonra** kodda eklenir. Model dokunursa lisans numarası bozulur.

Bu kural bir yorum değil, bir fonksiyon: **`promptFacts(context)`** modele giden alt kümeyi üretir ve içinde `disclosureBlock` da `brand` de **yoktur**. Prompt'lar `ListingContext`'i doğrudan almaz, `promptFacts()` çıktısını alır. Alan ve fiyat bu adımda zaten emlakçının biriminde biçimlendirilmiş string olarak geçer — modelden birim çevirisi istemek, `/lib/units`'in doğru yaptığı aritmetiği ona yeniden yaptırmaktır.

### 7.2 Çıktı tipleri

| type | Açıklama | Karakter sınırı |
|---|---|---|
| `listing_description` | Ana ilan metni | Yapılandırılabilir, varsayılan 1000 |
| `short_description` | Kısa versiyon | 250 |
| `social_caption` | 3-5 varyant (IG/FB) | 2200 |
| `reel_script` | Senaryo + çekim listesi | — |
| `email` | "Just Listed" şablonu | — |
| `flyer` | PDF one-pager | — |
| `landing_page` | Tek-mülk sayfası içeriği | — |
| `viewing_invite` | Açık ev / viewing daveti | — |
| `whatsapp_message` | Tek alıcıya doğrudan mesaj | 700 |

Dokuzu da Türkçe üretilir. Sekiz metin çıktısı ayrıca İngilizceye çevrilebilir (§7.2.1); `flyer` çevrilmez, çünkü bir PDF belgesidir ve etiketleri, dipnotları Türkçedir.

`whatsapp_message` (0027) ilan metni değil: vitrin değil, tek kişiye giden mesaj. Türk emlakçısı mülkü WhatsApp'tan gönderiyor ve eldeki en yakın çıktı olan kısa açıklama arama sonucunda göz gezdirilmek için yazılmış. **Tip listesi iki tabloda birden duruyor** — `assets.type` ve `standards_reviews.asset_type` — ve K11 yüzünden önce ikincisi yazılır: review'ın check'ini güncellemeyi unutan bir çıktı tipi hiç üretilemez ve sebebi görünmez.

**`listing_description` sınırı nerede ayarlanır:** portaller farklı limit koyar (yaygın olarak 750 / 1000 / 2000). Varsayılan `agents.default_description_limit`, üretim ekranında ilan bazında override edilebilir (`listings.description_limit`, 0028). Override **null'dır, varsayılanın kopyası değil**: kendi uzunluğu verilmemiş bir ilan hesap portal profili değişince onu takip etmeli, verilmiş olan takip etmemeli — kopya yazsaydık ikisi ayırt edilemezdi. Sınır prompt'a yazılır **ve** üretim sonrası kodda kontrol edilir; aşan çıktı yeniden üretilir, kırpılmaz (üst sınır 3 deneme, sonra hata).

**Modele verilen sınır, portalın sınırı değildir.** Portal yayımlanan alanı sayar; ifşa bloğu (K7) ve varsa sanal döşeme satırı (K6) da o alanda yayımlanır. Dolayısıyla modele verilen bütçe `limit − (ek metnin uzunluğu)` olur — `bodyCharacterBudget()`. Modelden tam sınır kadar isteyip üstüne ek yapmak her seferinde sınırı aşar. İfşa bloğu alanı yiyip 200 karakterin altına düşürüyorsa üretim hiç başlamaz ve kullanıcıya sebebi söylenir.

**`viewing_invite` neden bu adı taşıyor:** "open house" ABD/Kanada/Avustralya kalıbı; İngiltere ve Avrupa'nın çoğunda karşılığı "viewing". Tek bir çıktı tipi ikisini de karşılar, metin ülkeye göre uygun terimi seçer.

### 7.2.1 İngilizce çıktı (A16.13)

Sekiz metin çıktısının her biri, **kabul edilmiş Türkçe sürümünden** İngilizceye çevrilebilir. Ayrı bir çıktı tipi değil, aynı tipin `language = 'en'` satırı.

Zincir §6.1'in aynısı, iki farkla:

```
çevir (sonnet-5, translate.md)
  ├─ sayı karşılaştırması (modelsiz, lib/text/numbers.ts)  ┐ paralel
  └─ standart denetimi + çeviri eki (sonnet-5)             ┘
  → bulgu varsa onarım (repair.md, İngilizce talimatıyla), en çok 2 tur
```

1. **`verify.ts` koşmaz.** Türkçe okur — çıkarıcısı, ek toleransı, sayı okuması. İngilizce düzyazıya doğrultulduğunda her cümleyi desteksiz sayardı. Yerine geçen şey daha dar ve daha güçlü: kaynak zaten ilana karşı doğrulandı, o yüzden İngilizcenin yanlış olmasının tek yeni yolu **kaynakta olmayanı söylemek**. Denetçiye iki metin birden verilir (`translation-review.md`, kendi parmak iziyle) ve `unverified_claim` ilana değil **kaynağa** karşı ölçülür.
2. **Eksiltme bulgu değildir.** Çeviri bir ayrıntıyı atlarsa `info` yazılır ve onarım tetiklenmez: eksik bir cümle alıcıyı yanıltmaz, uydurulmuş bir cümle yanıltır.

**Sayılar modelsiz karşılaştırılır.** Çeviride mükemmel okunan tek hata türü yanlış sayıdır — "a living room of 45 m²" kusursuz İngilizcedir ve 45'i kimse yazmamıştır. `numberDrift()` iki metnin sayı çoklu kümesini çıkarır (rakam, yazıyla, `3+1`, binlik ayracı iki yönde de), eklenen her sayı `block`'tur. Her onarım turunda yeniden koşar: bulguyu silerken sayı uyduran bir onarım tam olarak budur.

**Birim çevrilmez.** 120 m² İngilizce metinde de 120 m²'dir; emlakçının biriminde biçimlenmiş sayı zaten `promptFacts`'ten geliyor ve çeviriye sq ft hesabı yaptırmak §5'in kanonik kuralını modele devretmek olurdu.

**K6 ve K7 İngilizcede.** Sanal döşeme satırının İngilizce bir eşi var (`VIRTUALLY_STAGED_NOTICE_EN`) ve kodda sabit: modelin paraphrase ettiği standart bir uyarı artık standart değildir. İfşa bloğu **çevrilmez** — ticaret unvanı ve yetki belgesi numarası emlakçının girdiği hâliyle basılır, çevrilmiş bir lisans numarası yanlış lisans numarasıdır.

**İngilizce metin düzenlenemez.** Düzenlenirse karşı denetlendiği Türkçenin bir karşılığı olmaktan çıkar. Değiştirmenin yolu Türkçeyi değiştirip yeniden çevirmek. Aynı sebeple broşür, public sayfa ve pano sayımı Türkçeye sabitlenmiştir.

**Şablon modunun İngilizcesi yok.** Anahtarsız kural tabanlı bir İngilizce yazıcı, hiç kaydedilmeyen bir önizleme için bakımı yapılacak ikinci bir yazıcı demekti (K11).

### 7.3 K2 doğrulaması — kod düzeyinde

Prompt'a "uydurma" demek yeterli değil. Üretimden sonra deterministik doğrulama çalışır:

1. Üretilen metinden iddiaları çıkar (`claude-haiku-4-5-20251001`, yapılandırılmış JSON). Her iddia `verifiable: true|false` taşır — sübjektif niteleme ve davet dili `false` işaretlenir (§6.2'deki puffery tablosu)
2. Yalnız `verifiable: true` olanları `ListingContext` ile karşılaştır. Nitelikli özelliklerde **değer de** karşılaştırılır: metinde "three-car garage" varken `value_numeric = 2` ise bu da ihlaldir
3. Karşılığı olmayan her iddia için `unverified_claim` / `block` bulgusu üret → onarım turunu tetikler

Bu adım atlanamaz ve devre dışı bırakılamaz. Adım 1'in `false` işaretlemesi bir kaçış kapısı değildir: model sınıflandırmayı yanlış yaparsa §9'daki test seti yakalar.

### 7.4 Foto setleri

Tek yüklemeden iki set üretilir, **piksel değiştirilmeden** (K1):

**Portal-safe:** bindirme yok, filigran yok, logo yok, yazı yok (K5). Sıralama: `is_front_exterior = true` olan ilk. Uzun kenar **2560 px**, JPEG q90 (mozjpeg, 4:4:4); portaller arasında limit değişir, kullanıcı isterse değiştirir.

**Neden 2048 değil:** aynı dosya hem portalın hem **broşürün** kaynağı ve broşür basılıyor. 523pt genişliğindeki kapak görseli 150 dpi'da ~1090 px ister; 2560 bunu kırpmadan sonra bile karşılar. Portaller verileni küçültür, yani büyük dosya onlara bir şeye mal olmuyor — **bize depolama olarak mal oluyor** (foto başına ~1,6 kat, §12'deki Pro planı maddesi bunu da kapsıyor). 4:2:0 renk altörneklemesi telefonda görünmez, basılı broşürde pencere doğramasında görünür.

**Fotoğraf tarayıcıdan doğrudan depoya yüklenir.** Sunucu eyleminin istek gövdesi platformda 4,5 MB'ta kesiliyor ve bir fotoğraf makinesi dosyası bundan büyük — yani sunucudan geçen hiçbir fotoğraf iyi basılacak kadar büyük olamazdı. Tarayıcı orijinali imzalı yükleme adresiyle `listing-photo-uploads` kovasına koyar (0023), sunucu oradan okur, `sharp` ile boyutlandırır, sonucu `listing-photos`'a yazar ve orijinali siler. Sınır artık bir barındırma sınırı değil, bir karar: **25 MB**.

K1 ve K6 yerinde: piksele hâlâ yalnız `/lib/photos/process.ts` ve `/lib/brand/process.ts` dokunuyor, ve geçici kovadaki bir dosyanın `listing_photos` satırı yoktur — sanal döşeme sorusu satır yazılmadan önce cevaplanır.

**Marketing-safe:** marka çerçevesi, logo, fiyat/adres yazısı serbest. `third_party_virtually_staged = true` olan fotoğraflara görünür "Virtually Staged" etiketi zorunlu, kaldırılamaz (K6).

### 7.5 Orkestrasyon

Bir ilan için tam üretim ≈ 8 çıktı × (üretim + doğrulama + denetim), onarım turlarıyla en kötü hâlde ~72 LLM çağrısı. Kurgu:

- **Tek tuş:** "Generate all outputs". Çıktı başına ayrı buton yok.
- **Paralel fan-out:** çıktı tipleri bağımsız, paralel işlenir. Her çıktının kendi zinciri sıralıdır (§6.1).
- **İlerleme:** her çıktı bitince UI'da tek tek görünür; hepsinin bitmesi beklenmez. Kullanıcı onarım turlarını görmez, sadece "generating…" görür.
- **Kısmi başarısızlık izole edilir:** bir çıktı hata alırsa diğerleri yazılır, o çıktı "retry" durumunda kalır. Yarım kalan zincir `assets` satırı yazmaz.
- **Ön koşul:** `agent_disclosures.rendered_block` boşsa üretim hiç başlamaz (K7), kullanıcı `/settings/disclosure`'a yönlendirilir.

---

## 8. Kod standartları

- TypeScript strict mode. `any` yasak; kaçınılmazsa yorumla gerekçelendir.
- Supabase tipleri generate edilir, elle yazılmaz.
- LLM çağrıları yalnızca `/lib/ai/client.ts` üzerinden. Doğrudan `fetch` ile Anthropic API çağırma.
- Her LLM çağrısı için: timeout, retry (exponential backoff), hata durumunda kullanıcıya anlamlı mesaj.
- Server Action'larda girdi doğrulaması zorunlu (Zod).
- Para `price_minor_units` + `currency_code` olarak saklanır, float yasak, "cent" varsayımı yasak.
- Alan m² olarak saklanır; çevrim yalnız `/lib/units/convert.ts` içinde.
- Ülke kodu ISO 3166-1 alpha-2, para birimi ISO 4217, telefon E.164.
- Tarihler UTC saklanır, görüntülemede yerelleştirilir.
- **Kullanıcıya görünen tüm metinler Türkçe** (A16.11). Üretilen çıktılar da Türkçe.
- **Kod İngilizce:** tanımlayıcı, dosya adı, veritabanı adı, yorum satırı, commit mesajı. Türkçe bir değişken adı ya da yorumu kabul edilmez.
- Türkçe metinler **tam diakritikle** yazılır: ç, ğ, ı, İ, ö, ş, ü. "Urun", "Iletisim", "Sifre" gibi diakritiksiz yazım hata sayılır.
- Büyük/küçük harf dönüşümünde `toLocaleUpperCase("tr")` / `toLocaleLowerCase("tr")` kullanılır. Varsayılan `toUpperCase()` "ilan"ı "ILAN" yapar, "İLAN" değil — ve `i`/`ı` ayrımı bozulur. Aynısı sıralama için: `localeCompare` her zaman `"tr"` ile çağrılır, yoksa ç/ğ/ı/ö/ş/ü yanlış yere düşer.
- Tarih, sayı ve para biçimlendirmesi `tr-TR` locale'i ile (`Intl.*`). Ondalık ayracı virgül, binlik ayracı nokta.
- **JSX metninde kesme işareti `’` (U+2019) olur, `'` değil.** Türkçe özel adlara eki kesmeyle bağlar ("Paddle’ın", "PDF’te") ve bu her ekranda karşımıza çıkar; düz tırnak `react/no-unescaped-entities` kuralına takılır. `&apos;` de çalışır ama kaynağı okunmaz hâle getirir. `’` hem lint'i geçer hem tipografik olarak doğrudur.
- **Veri değerine ek getiren cümle kurma.** Türkçe sondan eklemeli ve ek, önündeki kelimenin ünlülerine ve son sessizinin sertliğine göre değişir; özel adlarda kesme işareti de gerekir. "Bath'ta müstakil ev" doğru, ama kod `Bath`'ın nasıl okunduğunu bilemez — yabancı yer adlarında kural telaffuza bakar. Yanlış ek, özellikle emlakçının müşteriye verdiği basılı belgede, cahilce görünür.
  Kural: **kullanıcıya görünen metinleri ek gerektirmeyecek şekilde kur.** `${tip} — ${şehir}` ya da `${şehir}, ${tip}` güvenli; `${şehir}'da ${tip}` değil. Çekim gerekiyorsa cümleyi modele yazdır (o Türkçe biliyor), kodda üretme.

---

## 9. Test

Her fazın sonunda çalışması gerekenler:

- `npm run check` — typecheck + lint + birim testleri, tek komut. **Bunu `| tail` gibi bir boru hattına sokma:** boru hattının exit kodu son komuta ait olur, hata sessizce yutulur ve bozuk kod commit'lenir (bir kez oldu).
- Standart motoru için **altın test seti**: en az 30 örnek metin (15 temiz, 15 ihlalli, kategorilere dağılmış, en az 4 farklı mülk tipi — arsa ve işyeri dahil). Her standart değişikliğinden sonra çalıştırılır. "5+ ülke bağlamı" şartı A16.11 ile düştü: tek pazar var, başka pazara yazılmış bir vaka artık sevk etmediğimiz bir standardı ölçerdi. Yanlış negatif kabul edilemez; yanlış pozitif izlenir.
- K2 doğrulaması için: bilerek uydurma içeren 10 örnek, hepsi yakalanmalı.
- **Onarım turu için:** 10 ihlalli örnek, hepsi 2 tur içinde temizlenmeli. Temizlenme oranı ölçülür ve kaydedilir — %90'ın altına düşerse §6.4 nadir yolu nadir olmaktan çıkar.

**Test ayrımı:** `npm test` (vitest) saf birim testleridir — API çağrısı yok, her commit'te çalışır. Altın test seti gerçek model çağrısı yapar ve para harcar; ayrı komuttur (`npm run test:golden`), CI'ın varsayılan yolunda değildir.

Ayrım **isimle** zorlanır, konfigürasyona güvenilmez: canlı dosya `*.live.ts` adını taşır, `*.test.ts` değil, dolayısıyla varsayılan include'a kazara bile takılamaz. Vaka verisinin şekli (`tests/golden/cases.test.ts`) ise her commit'te koşar — kapsam sessizce aşınırsa test kırılır. `vitest.golden.config.mts` `server-only`'yi bir saplamaya alias'lar; o paket build dışında import edilince fırlatır (K9) ve koşucu onsuz modülleri hiç yükleyemez. Alias yalnız o config'de; uygulama derlemesinde koruma yerinde durur.

**Temiz örneklerin işlevi:** 15 temiz örneğin yarısı bilerek puffery yüklüdür ("stunning", "must-see", "welcome home"). Bunlar bulgu üretirse §6.2'deki sınır kaymış demektir — yanlış pozitif artık kullanıcıyı rahatsız etmiyor ama maliyeti üçe katlıyor ve metni gereksiz yere törpülüyor.

---

## 10. Kapsam dışı

Bunlar v1'de **yok**. Talep gelirse "kapsam dışı, §10" de ve yapma:

- AI ile fotoğraf düzenleme / sanal döşeme (K1)
- **Ülkeye özgü hukuki kural setleri ve hukuki uygunluk denetimi** (K3) — tek evrensel yazım standardı var, hukuk denetimi yok
- **Hukuki tavsiye, sözleşme metni, ifşa yükümlülüğü danışmanlığı**
- **i18n katmanı / çok dilli arayüz** — arayüz yalnız Türkçe (A16.11). İngilizce çıktı bunun istisnası değil: ayrı bir çıktı, ayrı bir buton, aynı Türkçe arayüzün içinde (A16.13)
- **İngilizceyi sıfırdan üretmek** — İngilizce yalnız kabul edilmiş Türkçe metinden çevrilir. Native üretim, İngilizce bir doğrulayıcı ve İngilizce bir altın set demek (A16.13)
- **Üçüncü bir dil** — iki dil bir çeviri geçişi, üç dil bir dil matrisi. Yeni bir madde açmayı gerektirir
- **Türkiye'ye özgü şema varsayımları** — "nasılsa hepsi TRY / hepsi m² / hepsi TR" diye kanonik kuralları gevşetmek (§1, §5)
- **Takım içi ilan paylaşımı / ortak marka kiti** — `team` planı v1'de yalnız koltuk faturalamasıdır (§5)
- Sosyal medyaya doğrudan yayın (OAuth, platform onayı — ayrı proje)
- Portal / MLS / IDX entegrasyonu (K8)
- Video üretimi
- CRM / lead takibi
- Fırsat/kelepir bulma
- Mobil uygulama

---

## 11. Fazlar ve görev listesi

Bir görev bitince kutucuğu işaretle. Faz atlamak yok.

### Faz 0 — Kurulum
- [x] Next.js + TypeScript + Tailwind projesi — Next 16.3.3, React 19.2.8, Tailwind 4, TS strict
- [x] `git init` + ilk commit
- [x] Supabase bağlantısı, env yapılandırması — proje `dltdopginoviujjzqgdz` (us-east-1), canlı sorguyla doğrulandı
- [x] `.env.example`, `.gitignore` (+ `.gitattributes`, LF normalizasyonu)
- [x] typecheck + lint script'leri — `typecheck` önce `next typegen` çalıştırır, yoksa temiz checkout'ta `LayoutProps` bulunamaz
- [x] `/lib/ai/client.ts` — Anthropic client, prompt caching desteğiyle

### Faz 1 — Temel (Hafta 1)
- [x] Auth (Supabase) — e-posta + şifre (doğrulamalı), signup, login, oturum. **Panelde bir ayar bekliyor, aşağıya bak**
- [x] `agents` tablosu + onboarding (ülke, para birimi, birim tercihi)
- [x] `agent_disclosures` + `/settings/disclosure` — US/GB/CA/AU/IE/NZ şablonları + serbest blok (K7)
- [x] `/lib/units`, `/lib/money` — çevrim ve biçimlendirme
- [x] `brand_kits` — logo/headshot yükleme, renk seçimi, `/brand`; private `brand-assets` bucket, agent başına klasör
- [x] `feature_catalog` seed verisi — 112 özellik (interior 37, exterior 32, systems 26, community 17; 90 boolean, 16 sayılı, 6 enum)
- [x] `listings` CRUD + girdi formu — `listings` + `listing_features`, `/listings`, `/listings/new`, `/listings/[id]`; değer doğrulaması trigger'da
- [x] `listing_photos` yükleme + K6 sorusu + `is_front_exterior` işaretleme — private `listing-photos` bucket, sharp yalnız resize + format (K1), `/lib/photos/sets.ts` sıralama
- [x] `ListingContext` üretimi (§7.1) — `promptFacts()` modele giden alt kümeyi süzer: `disclosureBlock` ve `brand` içeride yok
- [x] `listing_description` üretimi — Faz 1'de üretip yalnız gösteriyordu (K11 esnetilmedi, review kaydı henüz yoktu). Faz 2'nin orkestrasyonuyla birlikte artık tam zinciri koşuyor ve `assets`'e yazıyor

### Faz 2 — Standart katmanı (Hafta 2)
- [x] Yazım standardı (§6.2), `/lib/ai/prompts/standard.md` — tek cache'lenebilir blok (~2.335 token). `STANDARD_VERSION` + parmak izi testi: standart değişip sürüm artmazsa `npm run check` kırılır
- [x] `standards_reviews` / `standards_findings` + append-only RLS (K4) — UPDATE/DELETE politikası ve yetkisi yok, `service_role`'un TRUNCATE'i geri alındı (0008)
- [x] Denetim motoru (`/lib/ai/standards.ts`) — ayrı geçiş, `MODELS.review`. Severity kategoriden gelir, modelden değil; `status` bulgulardan hesaplanır. Kayıt tek işlemde: `record_standards_review()` (0009)
- [x] K2 doğrulaması (`/lib/ai/verify.ts`) — çıkarma Haiku ile, **karşılaştırma modelsiz ve deterministik**. Nitelikli özellikte değer de karşılaştırılır; alan/fiyat kanonik sayıyla değil, modele verilen biçimli string ile
- [x] Onarım turu (`/lib/ai/repair.ts`) + 2 tur üst sınırı — `MAX_REPAIR_ROUNDS` tek yerde, yapılandırma kancası yok. Prompt bilerek dar: yalnız işaretli span'ler değişir
- [x] Orkestrasyon (`/lib/ai/orchestrate.ts`, §7.5) + `assets` tablosu (0010) — her tur kendi review'ını yazar, yarım kalan zincir `assets` satırı yazmaz, fan-out `allSettled` ile izole. `decideRound()` §6.1'in akışını saf ve test edilebilir tutuyor
- [x] Altın test seti (30 örnek, 5+ ülke) + onarım oranı ölçümü — `/tests/golden`, `npm run test:golden`. Vaka verisinin şekli (`cases.test.ts`, 16 test) her commit'te koşar; canlı koşu ayrı config'de ve `*.live.ts` adıyla varsayılan include'a fiziksel olarak takılmaz. İlk tam koşu 2026-09-23 (48 vaka, 81 test): 80/81; tek hata "adults only"nin tek kategoriyle sınıflanmasıydı, standart v2'de düzeltildi ve etkilenen 10 test yeniden geçti
- [x] §6.4 nadir yolu: `needs_attention` işareti ve inline not — `lib/ai/attention.ts` saf ve test edilebilir; not §6.3 dili taşır (denetimden hiç söz etmez, test bunu zorluyor). "Looks right" aynı review'a işaret eden yeni sürüm yazar; elle düzenleme **yeni denetim koşar ama onarım koşmaz**
- [x] Kalan metin çıktıları: `short_description`, `social_caption`, `reel_script`, `email`, `viewing_invite` — `lib/ai/outputs.ts` tip başına sınır ve içerik ayrıştırıcısı; ortak yazım kuralları `generation/house-style.md`'de tek yerde, cache öneki = house-style + tip dosyası (altısı da 1024 eşiğinin üstünde). §7.5'in tek tuşu `/listings/[id]`'de

### Faz 3 — Doküman, sayfa, ödeme (Hafta 3)
- [x] Marka kitiyle renklenen PDF flyer (2 şablon) — photo-led / detail-led, `@react-pdf/renderer`. K7 bloğu ve K6 satırı dipnotta; fotoğraf pazarlama setinden geliyor (etiketli). Gerçek PDF üretimi testte doğrulandı
- [x] Tek-mülk açılış sayfası `/p/[slug]` + K7 ifşa bloğu — anon politikaları (0011, 0012), `landing_page` metin çıktısı olarak eklendi. Tarayıcıdan doğrulandı: taslak 404, satılmış sayfa duruyor + "No longer on the market" + `noindex, follow`
- [x] Foto seti ayrımı (§7.4) — Portal-safe / Marketing-safe indirme. Portal seti **hiç işlenmez**, saklanan dosya aynen döner (K5). Zip yok: bağımlılık gerektiriyor (K10), fotoğraf başına indirme
- [x] "Virtually Staged" etiket basma (K6) — yalnız pazarlama setinde, saklanan orijinale dokunulmadan. Koyu bar + beyaz yazı: açık renkli duvarda kaybolmasın diye
- [x] **Paddle**: solo ve team planları (A16.8). `subscriptions` (0016), imzalı webhook, `/settings/billing`. `team` = koltuk faturalaması, paylaşım yok. Bölgesel fiyatlandırma beta verisinden sonra. **Paddle hesabı olmadan uçtan uca denenmedi** — imza doğrulama ve olay ayrıştırma 26 testle kapalı, gerçek bir webhook hiç gelmedi
- [x] Kullanıcı panosu: ilan listesi, çıktı durumu — `/listings` ilan başına "n/7 yazıldı", fotoğraf sayısı, ön cephe uyarısı, dikkat isteyen çıktılar ve yayımlanmışsa public sayfa linki gösteriyor. K7 eksikse tek bir üst uyarı (§7.5), ilan ilan hata değil. Tüm sayfa için 4 sorgu, ilan başına değil

### Faz 4 — Kapalı beta (Hafta 4)
- [x] Metrik toplama — beşi de mevcut tablolardan hesaplanıyor, ayrı izleme altyapısı yok. `metrics_*` görünümleri (0013), `security_invoker` + anon/authenticated yetkisi yok: yalnız SQL editörü okur
- [x] Kullanım şartları + gizlilik metni (§12) — `/terms`, `/privacy`. Metin veri olarak `lib/legal/content.ts`'te; test iki zorunlu cümleyi harfiyen ve K3'ün yasak dilini `app/**/*.tsx` genelinde zorluyor. **Avukat okuması hâlâ bekliyor**
- [x] Erken erişim — kayıt davet kodu istiyor (`invite_codes`, 0014). Tablonun hiç politikası yok; erişim yalnız iki fonksiyondan, ikisi de boolean döner. Kodsuz gelen `/waitlist`'e gider: yalnız INSERT, SELECT politikası yok, aynı adres iki kez de "eklendin" der
- [x] Geri bildirim toplama — her giriş yapılmış sayfanın köşesinde bir kutu (`feedback`, 0015). Mesaj + bulunduğu yol; kategori yok, çünkü sorunu tarif etmeden sınıflandırmak istemek daha kötü tarif üretir

### Faz 5 — İlk canlı üretimden sonra (2026-09-22/23)
Pazar testi yok, eksiksiz çıkış kararı (Gökhan, 2026-09-23). İlk gerçek model çağrıları üç sınıf hata gösterdi; üçü de kapatıldı:
- [x] Haiku'ya `effort` gönderiliyordu → her doğrulama 400. `requestShape()` model başına karar veriyor
- [x] Doğrulayıcı sayı okuması — "two-car", "four hundred fifty thousand pounds" yanlış alarm veriyordu; alan/fiyat artık değerle ve **birim/para birimiyle** karşılaştırılıyor ("120 sq ft" ≠ 120 m²)
- [x] Standart v2 (§6.2): özelliğe eklenen konum/kapsam/yön/fiziksel ayrıntı iddiadır
- [x] Özellik nitelikleri (0017) — formda isteğe bağlı kapsam/konum/yön; model yalnız girileni yazar, doğrulayıcı kesin karşılaştırır. Çıkarıcı niteliği bağlamayı unutursa kod, cümleciğe bakarak **yalnız destekleyici yönde** kurtarır (tüm adı geçen özellikler aynı kaydı taşımalı). Adres parçaları (posta kodu dahil) kendiliğinden desteklidir
- [x] Dönem adları, on yıllar, yüzyıllar yıl aralığıdır — "Victorian" 1897'de doğru, 1930'da bulgu; "1930s" 1935'i kapsar

### Faz 6 — Türkçeleştirme (A16.11, 2026-11-17'de başladı)

Sıra önemli: her adım bir öncekinin üstüne kuruluyor ve prompt'lar değişmeden altın seti yazmanın anlamı yok.

- [x] **Spec** — §1, §6.2, §6.3, §8, §10, §14 ve A16.11. Standardın Türkiye'de ne anlama geldiği karara bağlandı
- [x] **K3 grep testi Türkçeleşti** — `lib/legal/content.test.ts`. **Önce bu**, çünkü UI çevrilirken koruma ayakta olmalı; sonra yazılırsa aradaki commit'lerde K3 denetimsiz kalır
- [x] **Arayüz** — 34 TSX dosyası. Ekranların yanında sunucu eylemlerinin hata mesajları, Zod doğrulama metinleri, Supabase auth hataları (`lib/auth/messages.ts`, kod bazlı), katalog etiketleri (0020) ve `lib/geo/display.ts` ile Türkçe adlandırılıp Türkçe sıralanan ülke/para listeleri. `client.ts`'te log satırları bilerek İngilizce kaldı, yalnız `userMessage` çevrildi
- [x] **`/terms` ve `/privacy`** — çeviri değil yeniden yazım: KVKK aydınlatma metni veri sorumlusunu ve yurt dışına aktarımı (Supabase/Anthropic/Vercel) ayrı ayrı bildiriyor, m.11 hakları listeli. Veri sorumlusu **görünür yer tutucu**; uydurmak sahte hukuki belge olurdu. §12'nin iki zorunlu cümlesi Türkçe ve K3 taramasına karşı testle sabitlendi ("mevzuatına uygunluk" ile yasaklı "mevzuata uygun" bir çekim eki uzaklıkta). **Avukat okuması ve veri sorumlusunun doldurulması bekliyor**
- [x] **Prompt'lar** — `standard.md` Türkçe yazıldı ve `STANDARD_VERSION` 3'e çıktı; `house-style.md`, 7 üretim dosyası ve `repair.md` da Türkçe. Standart v3'ün tek yeni kuralı: **mülkün kullanım şartı bulgu değildir** ("evcil hayvan kabul edilmez", "sigara içilmez", "depozito şarttır"). Severity kategoriden türediği için bunu `exclusionary` altında bırakmak `block` demekti ve Türkiye'de yaygın, meşru bir şartı taşıyan her ilanı onarım turuna sokardı. Ayrıştırıcıların okuduğu etiketler (`SHOT`/`SAY`, `SUBJECT`/`BODY`, `HEADLINE`/`OPENING`/`DETAIL`, `---`) İngilizce kaldı ve prompt'larda "sistemin okuduğu anahtar" olarak adlandırıldı. **Cache eşikleri henüz ölçülmedi** — anahtar gerektiriyor; `client.ts`'in chars/4 tahmini İngilizce'ye göredir ve Türkçeyi olduğundan küçük gösterir, yani uyarı erken öter (güvenli yön)
- [x] **`claim-extraction.md`** — Türkçe yazıldı; iki tuzak prompt'ta açıkça anlatılıyor. **Ekler:** parça metinden ekiyle kopyalanır (denetleyici birebir arar) ama dayanak aranırken ekler yok sayılır. **Sayılar:** rakam, yazı, sıfat ve **"3+1"**. Oda kalıbı tek parçada iki girdi döndürür — artıdan önce `beds`, sonrası eklenince `rooms`. "net 120 m²" tek alana eklenen bir ayrıntıdır (`other`)
- [x] **Doğrulayıcı Türkçeye uyarlandı** — ortak metin katmanı `lib/text/turkish.ts`: `toLocaleLowerCase("tr")`, diakritik katlama, **kapalı bir ek kümesiyle gövde eşleşmesi** ("bahçede" = "bahçe", ama "önemli" ≠ "ön") ve son sessizin yumuşaması ("ocağı" = "ocak"). Üç şey kodda düzeldi: (1) `` Türkçe harfi kelime içi sınır saydığı için bütün kelime regex'leri lookaround'a taşındı; (2) `mergeFindings` varsayılan `toLowerCase` ile karşılaştırıyordu, "İ" birleşik noktalı i'ye düşüp aynı bulgu iki kez kaydediliyordu; (3) `3+1` tek ifadeyle iki sayı söylüyor — çıkarıcı bölmezse kod bölüyor, `beds`=3 ve `rooms`=4. Birim, seçenek ve nitelik sözlüğü de Türkçeleşti: modele "2 car" ya da "at the rear" değil "2 araçlık" ve "arka tarafta" gidiyor, bulgu açıklamaları (onarım prompt'una giren metin) Türkçe. İngilizce dönem tablosu (Victorian/Edwardian) kaldırıldı, yerine "1990'lar" ve "20. yüzyıl" okuması geldi
- [x] **Altın test seti Türkçe yazıldı** — 52 vaka, 7 ilan (Kadıköy 3+1, Çayyolu müstakil, Alsancak 1+1, Gürsu arsa, Muratpaşa dükkân, Bodrum imperial). Ülke çeşitliliği yerine **ilan türü çeşitliliği**: test artık "her vaka TR/TRY" diye sabitliyor ve en az dört mülk tipi — arsa ile işyeri zorunlu — istiyor (ikisi ayrı yazım problemi: arsada anlatılacak yapı yok, dükkân kiracı profili yazmaya davet eder). Metrik/imperial ikiliği **kaldış** §5 kanonik kuralını tutuyor: bir Bodrum vakası imperial, çünkü "nasılsa hepsi m²" varsayımı koda sızarsa onu yakalayan tek şey o. İhlalli yarı pazarın gerçek cümleleri: "bayan kiracı", "aileye uygun", "öğrenciye verilmez", "bekâra verilmez", "temiz aile ortamı", "komşuları hep memur" — beşi testle harfiyen zorunlu. Temiz yarının puffery yükü Türkçe ("kaçırılmayacak fırsat", "harika konum", "ferah", "nefis"), ve **standart v3'ün kuralı iki yönden birden çivili**: "evcil hayvan kabul edilmemektedir" hem temiz dönmeli hem `exclusionary` okunmamalı. 3+1 kalıbı doğru ve yanlış haliyle ayrı ayrı var; vaka verisinin şekli her commit'te 21 testle koşuyor
- [ ] **Tam zincir canlı koşu** — gerçek bir Türkçe ilanla sekiz çıktı, onarım oranı ≥ %90 (§9). **İki şey bekliyor ve ikisi de hesap işi:** yeni bir Anthropic anahtarı (§3) ve Supabase projesinin geri açılması. Şablon modu anahtar bağımlılığını kaldırır, **veritabanı bağımlılığını kaldırmaz** — ilan bağlamı hep Supabase'den okunuyor, proje duraklatılmışsa hiçbir şey çalışmaz
- [x] **Şablon modu** — `lib/ai/template-writer.ts`: anahtar yokken sekiz çıktı ilan verisinden kural tabanlı yazılır. **Kaydedilmez** (K11: denetimden geçmemiş metnin `assets` satırı olamaz, uydurma bir review satırı append-only kaydı yalanlar), etiketli bir önizleme olarak gösterilir. Aynı modül final raporunun başarım tablosunda **temel yöntem** kolu olacak — modelin karşılaştırıldığı taban. Saf modül, 8 testi var

**Faz 6'da yapılmayacaklar.** Bunlar "tam pazar portu" kapsamındaydı ve bilerek dışarıda bırakıldı, çünkü şema değişikliği gerektiriyorlar (§13.6): 3+1 oda kalıbı, aidat alanı, asansör/otopark/doğalgaz özellikleri, Türk mülk tipleri, K7 için `tr.ts` şablonu, TRY fiyatlandırma ve yerel ödeme sağlayıcısı. **Faz 7 bunlardan dördünü kapattı:** aidat, özellikler, mülk tipleri, `tr.ts`. Kapanmayan ikisi: **TRY fiyatlandırma** A16.12 ile zaten karara bağlandı ve sayfada duruyor (yerel ödeme sağlayıcısı değişmedi, A16.8 Paddle); **3+1 form alanı** Faz 10'da geldi (`lib/listings/rooms.ts`) — kaydedilmeyen bir kısayol, iki kutuyu dolduruyor; şema değişmedi ve iki sütun hâlâ doğruluğun kaynağı.

### Faz 7 — Türk pazarı alanları (2026-12-08)

Faz 6 ürünü Türkçeleştirdi ama şemaya dokunmadı; bu faz şemanın eksiklerini kapattı. Önce asıl bulgu: eksik sanılanların çoğu zaten vardı. **Asansör (`lift`), otopark (üç ayrı slug), kapalı site (`gated_community`), ısıtma tipi (`heating_type`, `gas` seçeneğiyle), cephe (`aspect`) ve bina yaşı (`listings.year_built`) katalogda duruyordu** — 0020 hepsini Türkçe etiketlemişti. İkinci satır eklemek bir olguyu iki slug'a bölerdi ve doğrulayıcıya iki bakılacak yer verirdi (K2).

- [x] **Katalog satırları (0021)** — doğalgaz aboneliği, çelik kapı, güvenlik görevlisi, bulunduğu kat, binadaki kat sayısı, eşya durumu (eşyalı/yarı eşyalı/boş). Şema değişmedi, yalnız satır eklendi; 112 → 118 özellik
- [x] **Aidat (0022)** — `listings.monthly_dues_minor_units`. Kanonik para kuralına uyar; null ≠ 0 ve sebebi §5'te
- [x] **Mülk tipleri (0022)** — villa, yazlık, dubleks eklendi. Mevcut altı değer **aynen kalır**: bir check kısıtını daraltmak, ona uymayan satırlara ne olacağına karar vermek demektir; genişletmek bedava
- [x] **K7 Türkiye şablonu** — `lib/disclosures/templates/tr.ts`: ticaret unvanı (zorunlu), yetki belgesi no, MERSİS no, iletişim. Yetki belgesi **isteğe bağlı**; zorunlu kılmak, ürünün kimin yayımlayabileceğine karar vermesi olurdu — K3'ün tam olarak uzak durduğu yargı
- [ ] **Tapu durumu** — bilerek yapılmadı. `feature_catalog.category` yalnız interior/exterior/systems/community kabul ediyor ve tapu bunların hiçbiri değil; "İç mekân" altına koymak kategorilerin anlamsız olduğunu öğretirdi. Kendi kategorisini ister, o da ayrı bir karar
- [ ] **Aidatlı canlı koşu** — yeni alanların gerçek model çağrısıyla metne nasıl girdiği ölçülmedi (Faz 6'nın son maddesiyle aynı kapıda bekliyor)

---

### Faz 8 — İngilizce çıktı (A16.13, 2026-12-08)

- [x] **Şema (0024, 0025)** — `assets.language` (not null, varsayılan `'tr'`, unique artık dili de kapsıyor), `standards_reviews.language` (nullable: eski satırlar bilmiyordu), `record_standards_review` 10. argümanı öğrendi. Geri doldurma tarihe bakar: 2026-11-17'den (A16.11) önce yazılmış satırlar `'en'`, çünkü ürün o gün İngilizceydi — canlıda 37 `en` / 26 `tr`. Review satırlarının 87'si `null`: sütun yokken yazıldılar ve `'tr'` yazmak bir tahmini kanıt diye saklamak olurdu (K4)
- [x] **Sayı katmanı** — `lib/text/numbers.ts`: binlik ayracı iki yönde (5.000.000 / 5,000,000), yazıyla sayılar, `3+1`, ve `numberDrift()` çoklu küme farkı. Modelsiz, çünkü yanlış sayı kusursuz düzyazı içinde saklanır
- [x] **Çeviri geçişi** — `lib/ai/translate.ts` + `prompts/translate.md`. Ek ekleme, ek düşürme, sayıya dokunma, yer adlarını çevirme, ayrıştırıcı anahtarlarını (`SHOT:`/`SAY:`/`SUBJECT:`…) aynen bırak. Türkiye'ye özgü terimler eşlendi: aidat → monthly service charge, dubleks → duplex (tek seferlik parantez)
- [x] **Çeviri denetimi** — `prompts/translation-review.md`, `standard.md`'nin üstüne eklenen ikinci bir sabit önek (kendi parmak izi, `STANDARD_VERSION` değişmedi: standart değişmedi, uygulanma bağlamı değişti). `unverified_claim` kaynağa karşı ölçülür; diğer kategoriler İngilizce metne doğrudan uygulanır
- [x] **Zincir** — `translateAsset` / `translateAssets`. Tur sayacı 0'dan başlar (başka dilde başka metin), her tur kendi review'ını `language = 'en'` ile yazar, K11 aynen geçerli
- [x] **Arayüz** — ilan sayfasında ayrı bir "İngilizce çıktılar" bölümü, "İngilizce de yaz" düğmesi ve tip başına "Bunu çevir". Salt okunur: düzenleme Türkçe tarafta
- [ ] **Canlı koşu** — gerçek bir ilanla sekiz çıktının çevirisi ölçülmedi; Faz 6'nın son maddesiyle aynı kapıda (anahtar)
- [ ] **İngilizce altın set** — çeviri için ayrı vakalar yok. Türkçe set standardı ölçüyor, çeviri geçişini ölçmüyor: eklenen sayı, eklenen özellik, İngilizce emlakçı klişeleri ("sought-after", "boasts") kendi vakalarını hak ediyor

---

### Faz 9 — Kiralık ve pazar eksikleri (2026-12-08)

Rakip taramasından çıktı (§14'ün altındaki not değil, oturum kaydı): rakiplerin en çok sattığı üç şey — fotoğraf düzenleme, portal entegrasyonu, video — K1, K8 ve §10 ile zaten kapalı. Kapalı olmayan, bizde de olmayanlar bu fazda.

- [x] **Kiralık (0026)** — `listings.listing_kind` ('sale' | 'rent') ve `deposit_minor_units`. Kira, ayrı bir sütun değil `price_minor_units`'tir; gerekçesi §5'te. Form ilan türünü sorar ve fiyat alanını yeniden adlandırır, depozito yalnız kiralıkta görünür, `Satıldı` kiralıkta `Kiralandı` olur, public sayfadaki bant da öyle. `promptFacts` ilk satırda türü söyler, `house-style.md` iki kelimenin birbirinin yerine geçmediğini yazar, doğrulayıcı `listing_kind` ve `deposit` anahtarlarını tanır (`listingKindMismatch` gövdeye bakar: "satılıktır" ile "satılık" iki iddia değildir). Altın sette beş kiralık vaka, biri depozito uydurması
- [x] **Portal profilleri** — `lib/listings/portals.ts` + `/settings/portal`. `agents.default_description_limit` ilk migration'dan beri vardı ve hiçbir ekran onu değiştiremiyordu; her ilan 1000 karaktere yazılıyordu çünkü varsayılan oydu. Saklanan şey sayı, portal değil: bir portal sınırını değiştirdiğinde geçen ay yazılmış ilan sessizce uzamamalı. K8 ihlali değil: veri çekmiyoruz, bir tablo tutuyoruz
- [x] **WhatsApp mesajı (0027)** — sekizinci metin çıktısı. `whatsapp_message`, 700 karakter; sınır platformdan değil telefondan geliyor. Şablon modunda da yazılır, İngilizceye de çevrilir
- [x] **İkinci versiyon** — tip başına "Yeniden yaz" zaten vardı; eksik olan **üsluptu**. `lib/ai/tone.ts`: olağan / sade / sıcak / üst segment. Talimat **cache kırılma noktasının altına**, ilan verisiyle birlikte yazılır — değişken bir satır üstte her çağrıda cache'i ıskalar (§3). Üslup hiçbir kuralı gevşetmez: aynı kapalı özellik listesinden yazılır, doğrulayıcı ve standart aynen koşar, ve bir test hiçbir üslup talimatının sakini tarif etmeye davet etmediğini zorlar
- [x] **Girdi kalite göstergesi** — `lib/listings/completeness.ts`, ilan sayfasında çıktıların hemen üstünde. **Puan değil, sıralı bir liste:** puan, kutu doldurmaya davet eder; sebebi yazılı en fazla üç madde, bilinen şeyi kaydetmeye. Sıra "metni ne kadar değiştirir"e göre — oda sayısı ve alan önce, yapım yılı sonda. Model çağrısı yok
- [x] **İlanı kopyala** — `duplicateListing`. Bilgiler ve özellikler kopyalanır; **fotoğraflar, çıktılar ve slug kopyalanmaz.** Fotoğraf başka dairenin (yanlış ön cephe — K5; ve devralınamaması için var olan sanal döşeme cevabı — K6), çıktı bu ilana karşı hiç denetlenmedi (K4, K11), slug ilan başına bir kez üretilir (A16.4). Kopya her zaman taslak düşer: üstünde başkasının adresi olan bir ilan kazara yayımlanabilir olmamalı

**İlk canlı koşu (2026-12-08, yeni anahtarla).** Türkçeleşmeden bu yana ilk ölçüm; dört şey öğretti.

| Ölçüt | Sonuç | Şart |
|---|---|---|
| Onarım oranı | **21/22 (%95)** | ≥ %90 (§12) ✓ |
| İhlal yakalama | 38/40 | yanlış negatif kabul edilmez (§9) ✗ |
| K2 | 16/17 | — |
| Yanlış pozitif | **6/19 (%31,6)** | ≤ %20 ✗ |

Dört sebep, dördü de kapatıldı:
1. **Çıkarıcı kiranın `price` olduğunu bilmiyordu** — "aylık kira 45.000 TL" dayanaksız sayılıyordu. Kiralık eklenirken `claim-extraction.md`'ye yazılmamıştı; üç hatayı birden üretti.
2. **Kullanım şartları `unverified_claim` dönüyordu.** Standart v3 bunların bulgu olmadığını söylüyor ama o kural §6.2'nin kategorilerine yazılı; **K2'nin modelsiz doğrulayıcısının böyle bir kavramı yoktu.** Çözüm çıkarıcıda: kullanım şartı mülkü değil anlaşmayı anlatır, `verifiable: false`. Şartın içindeki rakam iddia olarak kalır.
3. **`edge-ist-quiet-street` iki koşuda da kaçtı** — varyans değil. `standard.md`'nin steering bölümündeki "işaretleme" satırı genel bir muafiyet gibi okunuyordu. **Standart v5**: muafiyet kendi kategorisiyle sınırlı, ve sakini tarif etmeyen bir cümle bu yüzden dayanaklı olmaz.
4. **Karşılaştırma koşusunun fikstür anahtarı** ilan türünü içermiyordu; Kadıköy'ün satılık ve kiralık dairesi çakışıyordu.

Beş kiralık vakanın beşi de ilk koşuda doğru okundu — evcil hayvan şartlı temiz vaka dahil.

**Doğrulama yarım kaldı:** ikinci koşu 36 testten sonra Anthropic kredisi bittiği için durdu (117 × 400 `credit balance is too low`). Kredi yüklendikten sonra `npm run test:golden` baştan koşulmalı; yukarıdaki dört düzeltmenin hiçbiri tam sette ölçülmedi.

---

### Faz 10 — Derinlik ve kolaylıklar (2026-12-08)

Rakip taraması yeni bir çıktı tipi göstermedi; eksik olan, var olan şeylere **ulaşılamamasıydı**. Bu fazın maddelerinin yarısı yeni özellik değil, yazılmış ama hiçbir ekranın okumadığı veriyi ya da erişilemeyen bir sütunu açıyor.

- [x] **İlan arama / filtre / sıralama** — `lib/listings/browse.ts`, 5 ilandan sonra görünür. Arama diakritiği katlar (`foldTr`), kartta okunan etiketleri ve portal referansını tarar, her kelimeyi ister. Filtre SQL'de değil: sayfa zaten her satırı okuyor (`loadDashboard`), WHERE bir gidiş dönüş kazandırmazdı ve SQL diakritiği bir collation kararı almadan katlayamaz
- [x] **Özellik kataloğunda arama** — 118 özellik dört kapalı grubun arkasındaydı. Arama **hiçbir checkbox'ı unmount etmez** (gizli checkbox gönderilir, unmount edilen kaydedilmiş özelliği sessizce düşürürdü) ve işaretli özellik ne yazılırsa yazılsın ekranda kalır
- [x] **Çıktı sürüm geçmişi** — `assets` ilk günden beri her sürümü tutuyordu (§5) ve hiçbir şey okumuyordu; düzenleyici "Kaydetmek önceki sürümü silmez" diye yazıyordu bile. Kart başına kapalı bir panel. **Dönmek undo değil:** metin aynı düzenleme yolundan geçer, yeni denetim koşar, yeni sürüm olarak düşer (K11) — bir üretim harcar ve düğme bunu söyler
- [x] **Hepsini kopyala / dosya olarak indir** — `lib/ai/bundle.ts`, Türkçe ve İngilizce bölümlerde aynı üreticiden. Her gövde K6/K7 satırlarını taşır; bloğu düşüren bir paket, emlakçının onsuz yapıştırdığı tek metin olurdu. İndirilen dosya BOM'lu: eski Windows araçları düz `.txt`'yi sistem kod sayfasıyla okuyor
- [x] **İlan bazında metin uzunluğu (0028)** — `listings.description_limit`, nullable. §7.2 bunu ilk migration'dan beri vaat ediyordu ve hiçbir ekran yapamıyordu. Null = hesabı takip et, **varsayılanın kopyası değil**: kopya yazsaydık "kendi uzunluğu var" ile "hesabı takip ediyor" ayırt edilemezdi. Tek çözüm noktası `descriptionLimitFor`
- [x] **Kalan kota göstergesi (A16.9)** — sınır her model çağrısından önce zorlanıyordu ve hiçbir yerde görünmüyordu; emlakçı onu ilk kez bir ret olarak duyuyordu. İki tam setin altına düşünce söylenir. Yanında iki hata kapandı: **kota mesajları İngilizceydi** (A16.11) ve A16.9'un "70 (10 tam set)" ifadesi Faz 9'da WhatsApp eklenince çelişmişti — sınır artık `TEXT_OUTPUT_TYPES.length × 10` olarak türetiliyor
- [x] **Kiralıkta "/ ay"** — broşür ve public sayfa söylüyordu, emlakçının kendi listesi söylemiyordu: satılıkların arasında "₺45.000" çok ucuz bir daire gibi okunuyordu. `formatListingPrice` tek yerde
- [x] **Profil ayarları** — beş sütun (ad, telefon, ülke, para birimi, birim) onboarding'de bir kez yazılıyor ve donuyordu, çünkü hiçbir ekran onlara ulaşamıyordu. **Telefon canını yakan:** broşürde, mülk sayfasında ve metinlerde basılıyor. Zod şeması `lib/agents/profile.ts`'e taşındı, iki yazıcı aynı şemayı kullanıyor. Kayıtlı hiçbir şey yeniden yazılmaz (§5)
- [x] **Mülk sayfası bağlantısını kopyala** — sayfa bir tık ötedeydi, bağlantısı değildi. Origin tarayıcıdan okunur: bağlantı ancak emlakçının gerçekten baktığı adres olursa işe yarar
- [x] **3+1 form alanı** — `lib/listings/rooms.ts`. Faz 6'nın açık bıraktığı tek pazar maddesi. **Kaydedilmeyen bir kısayol:** iki kutuyu doldurur, iki sütun doğruluğun kaynağı kalır (§5) ve aritmetik çıkarıcıyla doğrulayıcının zaten yaptığıyla aynı (`readRoomPattern`: beds 3, rooms 4). Çıplak sayıyı reddeder — "3" hangi kutu olduğu belirsizdir; oda kalıbı olmayan bir çifti (stüdyo, yalnız toplam girilmiş ilan) boş bırakır, kimsenin girmediği bir sayı uydurmaz
- [x] **Tek tıkla durum değişimi** — `setListingStatus`, ilan sayfasının başlığında dört düğme. "Satıldı" demek tüm formu yeniden göndermek, her alanı yeniden doğrulatmak ve her özelliği yeniden yazdırmak demekti. **Form artık durumu hiç yazmıyor:** iki yazıcı varken satılmış bir ilanda yazım hatası düzeltmek onu sessizce yeniden yayına alabiliyordu. Sonucu da yazıyor, çünkü sonuç herkese açık (A16.4)
- [x] **Fotoğrafın oda adı düzenlenebilir** — etiket yükleme sırasında bir kez soruluyor ve donuyordu; 25 fotoğrafı yüklerken kimse hepsini etiketlemiyor. Dekoratif değil: reel senaryosunun çekim listesinin elindeki tek bilgi bu. Boş bırakmak sütunu temizler, boş string yazmaz (K2)
- [x] **Veri indirme** — `/settings/data` + `/api/export/data`. Gizlilik metni kopyasını alabileceğini söylüyordu, alması bizden istemek demekti. Profil, ifşa bloğu, ilanlar (özellik slug'larıyla), fotoğraf meta verisi ve **her çıktının her sürümü** (İngilizce dahil). Dışarıda bıraktığı iki şey: fotoğraf baytları (set set indiriliyor, §7.4; aynı dosyada yüz megabayt olurdu, ve aylarca saklanan bir dosyada imzalı URL ölü link demek) ve denetim kayıtları (K4 kanıtı, emlakçının yazdığı bir şey değil). Yetkilendirme RLS. **K3 testi bu sayfada kendi uyarı yorumumu yakaladı** — grep yorum ayırt etmiyor, ki doğrusu bu
- [x] **Eskimiş metin uyarısı (0029)** — ilan bilgisi değişince yazılmış metin yanlış kalıyordu ve hiçbir yer söylemiyordu: düzeltilmiş bir fiyat, eski fiyatı tekrarlayan bir ilan metni bırakıyor ve metin bitmiş görünmeye devam ediyor. `updated_at` bu soruyu cevaplayamaz — satılık işaretlemek ve metin uzunluğu ayarlamak da onu kımıldatıyor, ikisi de tek cümleyi yanlış yapmıyor; durum değişiminde öten bir uyarı, öğrenilip görmezden gelinen bir uyarıdır. Bu yüzden ikinci bir damga: **`listings.facts_updated_at`, yalnız üreticinin okuduğu bir sütun değişince** kımıldar ve bunu veritabanı zorlar (bu tabloya yazan dört kod yolu var, beşincisi unuturdu). Özellikler de bilgidir ve başka tablodadır; `listing_features` tetikleyicisi karşıya uzanır. Geri doldurma `created_at`'e: mevcut bir ilanın bilgisinin ne zaman değiştiğini bilmiyoruz ve iki hata eşit değil — erken olmak eski bir düzenlemeyi kaçırır, geç olmak bugünden önce yazılmış her metni eskimiş ilan eder. İngilizcede iki ayrı hâl, çünkü çaresi ayrı (§7.2.1 İngilizceyi düzenlemeyi yasaklıyor): kaynak değiştiyse yeniden çevir, bilgi değiştiyse önce Türkçeyi yazdır. Fotoğraflar sinyale bilerek dahil değil: oda etiketi reel çekim listesine giriyor ama metinleri yazdıktan sonra 25 fotoğraf yükleyen emlakçı sekizini birden uyarılı görürdü, ve fotoğraf yüklemede öten bir uyarı fiyatta ötmeden çoktan görmezden gelinir. Göremediği tek yol: zincir koşarken yapılan düzenleme — satır sonradan yazıldığı için yeni görünür
- [x] **Sosyal medya görseli** — rakiplerin hepsinde var, bizde yoktu: §4 `lib/render/social` dizinini ilk günden beri yazıyor ve dosya hiç açılmamıştı. Sekiz çıktı metin; Instagram ve WhatsApp durumu görsel istiyor ve emlakçı onu elle yapıyordu. Kare (1080×1080) ve hikâye (1080×1920), fotoğraf + marka renginde bant: fiyat, konum, oda/alan, iletişim ve K7 bloğu. **Tarayıcıda çiziliyor, sunucuda değil** — ve sebebi yazı tipi: sunucu tarafı bir kompozit metni ana makinenin taşıdığı yüzle dizerdi, ki broşürün "0stanbul"u tam olarak buydu (§3). K1 yerinde: fotoğrafın baytlarına dokunulmuyor, çizilen şey pazarlama render'ı — yani K5'in bindirmeye izin verdiği tek set, ve sanal döşeme etiketi zaten içinde (K6). Üç ayrıntı kodda: kanvas CSS değişkenini çözmediği için yazı ailesi `getComputedStyle`'dan okunuyor; bant yüksekliği ölçülerek bulunuyor çünkü K7 bloğu bir satır da olabilir dört de, ve kesilmiş bir yetki belgesi numarası görselsizlikten kötü; bant mürekkebi iki kontrast oranı karşılaştırılarak seçiliyor — parlaklığı ikiye bölmek ürünün kendi turuncusunda (#e0813f) beyaz diyor ve o 2,9:1. Sokak adresi **bilerek yok**: kart yabancılara gidiyor, mülk sayfası bir tık ötede ve adresi o taşıyor
- [x] **Broşürün etiketleri Türkçeleşti** — `flyerSpecs` "Bedrooms", "Bathrooms", "Interior", "Built" basıyordu. Faz 6 arayüzü çevirdi, basılı belgeyi atladı; müşteriye elden verilen tek kâğıt buydu. Sosyal kart aynı ölçüleri kullanıyor, yani İngilizce etiketlerin üstüne Türkçe kart kurulamazdı
- [ ] **Canlı koşu** — bu fazda hiçbir madde model çağırmıyor; §9'un altın seti hâlâ kredi bekliyor (Faz 9'un son maddesi)

---

## 12. Yayın öncesi kontrol listesi

Genel duyurudan önce hepsi tamamlanmalı:

- [x] Kullanım şartlarında: "Outputs are drafts. Review before publishing is the user's responsibility." — `lib/legal/content.test.ts` harfiyen arıyor
- [x] Kullanım şartlarında: "This product does not provide legal advice and does not assess compliance with the law of any country." — aynı test
- [x] Hiçbir yerde "guarantee" / "compliant" / "ensure compliance" geçmiyor (K3) — repo grep'i 2026-09-22: kalan eşleşmeler yalnız kod yorumu ve yasak listesinin kendisi. Test artık flyer'ı ve ifşa şablonlarını da tarıyor (önce yalnız `app/`)
- [x] Hiçbir yerde bir ülke adı bir uygunluk iddiasıyla birlikte geçmiyor (K3)
- [x] Standart kayıtları gerçekten append-only — UPDATE, DELETE **ve TRUNCATE** denemesi **`authenticated` ve `service_role` rolleriyle** test edildi (K4). Migration rolüyle test etmek geçer ve hiçbir şey kanıtlamaz (§5) — 2026-09-22 canlıda: iki tabloda, iki rolde 12/12 deneme `42501 permission denied`. Yetki düzeyinde, RLS değil
- [x] `assets.review_id` NOT NULL ve bypass edilemiyor (K11) — review'sız insert denemesi test edildi — `authenticated` RLS'e, `service_role` yetkiye takılıyor; tablo sahibi bile `23502 not-null` alıyor
- [x] Portal setinde hiçbir bindirme yok (görsel olarak doğrula) — 2026-09-23: portal dosyası depodakiyle bayt bayt aynı; pazarlama setinde sanal döşenmiş fotoğrafta etiket var, gözle doğrulandı
- [x] K6 sorusu atlanamıyor — sunucu yalnız "yes"/"no" kabul ediyor; sütun NOT NULL ve varsayılansız (canlıda doğrulandı)
- [x] K7 ifşa bloğu boşken üretim başlamıyor — tek üretim girişi (`generateOutputs`) `buildListingContext`'ten geçiyor, boş/boşluk blok modelden önce reddediliyor, birim testli
- [ ] Supabase Site URL gerçek alan adı, ve "Confirm signup" şablonu `token_hash` akışına geçirildi (§5) — cihaz değiştiren kullanıcı doğrulama yapabiliyor, gerçek bir e-posta ile test edildi
- [x] Anthropic anahtarı istemci bundle'ında yok (build çıktısında grep) — anahtar boş olduğu için sahte bir işaret anahtarıyla build alındı; `.next/static`'te işaret, değişken adı, `sk-ant` ve API adresi yok
- [ ] **Supabase Pro plan — ilk gerçek kullanıcı verisinden önce. Artık sunum tarihi de bir sebep:** proje iki kez duraklandı (2026-09-22 ve 2026-11-17 sonrası; ikincisinde şablon modu tarayıcıda doğrulanamadı). Geliştirme arası 7 günü geçerse sunum sabahı aynı duvara çarpılır. Sebep duraklatma değil: ücretsiz plan yalnız 7 gün **hiç** işlem görmeyen projeyi durduruyor (2026-09-22'de geliştirme arasında oldu, geri açılış veri kaybetmedi); aktif beta projeyi uyanık tutar. Asıl sebepler: (1) ücretsiz depolama 1 GB ≈ **30 ilan** (2560 px JPEG q90, ilan başına ~25 foto — §7.4'teki kalite kararı bu sayıyı 50'den buraya çekti), (2) gerçek kullanıcı verisi için yedek — plan sayfasında doğrula
- [x] Altın test seti geçiyor, onarım oranı ≥ %90 — 2026-09-23, standart v2 + nitelikler (`b758745`): **85/85, onarım 20/20 (%100)**, yanlış pozitif 2/16. Dönem düzeltmesinden sonra (`01c0bfe`) temiz yarı yeniden: **1/16**. Kalan tek yanlış pozitif koşudan koşuya değişiyor (Haiku çıkarma varyansı), bütçenin (%20) altında. Her standart değişikliğinden sonra yeniden koşulur
- [ ] En az bir avukat kullanım şartlarını ve ürün metnini okudu (ABD + İngiltere/AB perspektifi)

**2026-09-23 yayın öncesi denetiminden eklenenler:**
- [ ] **Özel SMTP (yayın engelleyici).** Supabase'in yerleşik e-postası yalnız proje ekibine gönderir ve saatte birkaç e-postayla sınırlıdır; gerçek kullanıcıya doğrulama e-postası gitmez. Auth → SMTP Settings'e bir sağlayıcı (Resend, Postmark, SES…) girilmeli ve gerçek bir kayıtla denenmeli
- [ ] **Paddle ödeme akışı (ödeme açılmadan önce engelleyici).** "Subscribe" sabit bir ödeme linkine gidiyor ve `agent_id` taşımıyor; webhook `custom_data.agent_id` olmadan olayı reddediyor — gerçek bir ödeme hiçbir hesaba bağlanmaz. Sunucu, Paddle API'siyle `custom_data.agent_id` içeren bir işlem açıp onun ödeme adresine yönlendirmeli. Webhook ayrıca olay sırasını gözetmeli (`occurred_at`): eski bir "canceled" yeni bir "active"in üstüne yazılabiliyor. İkisi de Paddle hesabı gerektirir
- [ ] **Abonelik şartı (A16.9):** ödeme açılınca üretim aktif/deneme aboneliği ister
- [ ] Sızdırılmış şifre koruması (Auth → Password security; HaveIBeenPwned) — Pro plana geçince açılmalı
- [ ] Site ikonu hâlâ Next.js'in varsayılanı (`app/favicon.ico`) — ürün logosu gelince değişmeli
- [x] Vercel ortam değişkenleri `.env.example` adlarıyla girildi — 2026-12-08, canlı: **https://listing-suite-five.vercel.app**. `.env.local`'daki `SUPABASE_SERVICE_ROLE_KEY`, Vercel'e kodun okuduğu adla (`SUPABASE_SECRET_KEY`) yazıldı. `NEXT_PUBLIC_SITE_URL` sitemap'ten doğrulandı. Not: `NEXT_PUBLIC_` önekli bir değişken Vercel'de "Secret" tipinde kaydedilemiyor (önek değeri tarayıcıya açıyor), "Config" olmalı — kaydedilmiş bir secret sonradan çevrilemediği için silip yeniden eklemek gerekti
- [x] Güvenlik başlıkları, robots.txt, sitemap.xml, Open Graph, markalı 404/hata sayfaları, WCAG AA kontrast — `de172c5`
- [x] K7: ifşa bloğu çıktı ekranında görünmüyor ve Copy'ye girmiyordu — `8c88cb3`
- [x] Haiku önbelleği hiç çalışmıyordu (eşik 4096) — `ae84c9b`
- [x] Davet atlatma, kiracılar arası ifşa sızıntısı, public sayfa birim hatası, eski sayfa sürümleri, günlük kullanım sınırı — `2420c8f` (0018, 0019)
- [x] İlan silinince fotoğraflar depoda kalıyordu; silme onaysızdı — `8c01bcf`

---

## 13. Çalışma protokolü

1. Oturum başında bu dosyayı oku.
2. Hangi fazda ve hangi görevde olduğunu söyle, sonra başla.
3. Aynı anda tek görev. Görev bitmeden diğerine geçme.
4. Görev bitince: typecheck + lint çalıştır, §11'deki kutucuğu işaretle, dosyayı commit et.
5. §2'deki kurallardan biriyle çelişen bir istek gelirse: **dur, kuralı belirt, sor.** Kendi başına çözüm üretme.
6. Şema değişikliği için önce onay al.
7. Kapsam dışı bir talep gelirse §10'a işaret et.
8. Bir şeyi bilmiyorsan tahmin etme; sor.
9. §15'teki listede olmayan paket için onay iste; listede olan için isteme.
10. Bir görev §16'daki açık bir karara dayanıyorsa önce o kararı sor. Karar verilince §16'dan çıkar, ilgili bölüme yaz.
11. Bu dosyada bir çelişki veya boşluk bulursan sessizce etrafından dolaşma — dosyayı düzelt veya §16'ya yaz.
12. Tek bir ülkeye özgü bir varsayım koda girmek üzereyse (birim, para, adres, portal, hukuk) dur — §5'teki kanonik kurallara bak.

---

## 14. Ürün konumlandırma (metin yazarken referans al)

Tek cümle: **"Bir ilan girin, yayına hazır her şey çıksın."**

Öne çıkan değer sıralaması:
1. Bir kez girin, dokuz çıktıyı alın
2. Her çıktı yayına hazır — evi anlatır, evde kimin oturacağını değil
3. Portal ve pazarlama için doğru iki foto seti
4. İlanı yazmak yerine mülkü gezdirin

**Söylenmeyecekler:**
- "Yapay zekâ ile ilan yazıyoruz" — artık ayırt edici değil
- "Mevzuata uygunluğu garanti ediyoruz" / herhangi bir kanun adı + uygunluk (K3)
- "Fotoğraflarınızı iyileştiriyoruz" (K1)
- "Metninizi denetliyoruz" — standart katmanı görünmez, ürün onun üzerinden konuşmuyor (§6.3)

---

## 15. Onaylı bağımlılıklar (K10)

Aşağıdakiler onaylandı; ayrıca sormaya gerek yok. Listede olmayan **her** paket için K10 geçerlidir.

| Faz | Paket | Ne için | Sınır |
|---|---|---|---|
| 0 | `@anthropic-ai/sdk` | LLM çağrıları | Yalnız `/lib/ai/client.ts` içinden (§8) |
| 0 | `@supabase/supabase-js`, `@supabase/ssr` | DB / auth / storage | — |
| 0 | `zod` | Server Action girdi doğrulaması | — |
| 0 | `server-only` | K9'u build zamanında zorlar | Sıfır bağımlılık. `/lib/ai/client.ts` ve sunucuya ait her modülün **ilk** import'u olur. Bir client component onu import ederse build patlar — test edildi |
| 1 | `sharp` | Resize, format dönüştürme, kompozit | **Yalnız K1'in izin verdiği işlemler.** Piksel içeriğini değiştiren hiçbir çağrı (blur, sharpen, renk düzeltme, nesne kaldırma) kullanılmaz |
| 1 | `vitest` | Test runner | Faz 2 için planlanmıştı, ifşa şablonlarını doğrulamak için öne alındı. `npm test` saf birim testi — API çağrısı yok |
| 3 | `@react-pdf/renderer` | PDF flyer | — |

**Kalıcı yasak:** görsel üretim/düzenleme modeli veya kütüphanesi (K1). Bu, K10'un onay mekanizmasıyla aşılamaz — K1 pazarlığa kapalıdır.

---

## 16. Açık kararlar

Karara bağlanmamış maddeler. Karar verilince bu bölümden ilgili §'ye taşınır.

Şu an açık karar yok.

---

### Karara bağlananlar

Kayıt olarak duruyor; bir daha tartışılmaz, değişmesi gerekirse yeni bir madde açılır.

| # | Karar | Nereye taşındı |
|---|---|---|
| A16.1 | `team` planı v1'de **yalnız koltuk faturalaması**. Takım içi paylaşım yok — gerçek takım her RLS politikasının yeniden yazılması demekti | §5 `subscriptions`, §10 |
| A16.2 | İfşa şablonu olan ülkeler: **US, GB, CA, AU, IE, NZ**. Diğer her ülke ilk günden serbest blokla çalışır | K7, Faz 1 |
| A16.3 | Auth: **e-posta + şifre, doğrulamalı**. Magic link değil | §3, Faz 1 |
| A16.4 | Public sayfa `active` iken indekslenir; `sold` olunca `noindex` + "no longer on the market" bandı, sayfa silinmez | §5 |
| A16.5 | Fiyatlandırma **tek para birimi (USD)**. Bölgesel fiyat beta verisinden sonra. (Sağlayıcı A16.8 ile Paddle'a değişti. **Para birimi kararı A16.12 ile düştü: artık TRY.**) | Faz 3 |
| A16.8 | Ödeme sağlayıcısı **Stripe değil Paddle**. Paddle *merchant of record*: satıcı o, faturayı o keser, satış vergisini emlakçının ülkesinde o kaydeder, toplar ve öder. Ürün küresel olduğu için (§1) bu, "her tutan pazarda ayrı vergi kaydı" ile "tek ticari ilişki" arasındaki fark. Yeni npm paketi eklenmedi: webhook imzası `node:crypto` ile doğrulanıyor | §3, §5, Faz 3 |
| A16.6 | Model ID'leri canlı API'ye karşı doğrulandı (2026-09-22, `models.list()`): `MODELS`'teki üçü de hesapta var, tarihli `claude-haiku-4-5-20251001` dahil. Değişiklik gerekmedi. Model tablosu her değiştiğinde `tests/golden/models.live.ts` yeniden koşulur | §3 |
| A16.9 | **Kullanım sınırı:** hesap başına kayan 24 saatte en fazla **10 tam set** çıktı zinciri; round-0 review'lardan sayılır, model çağrısından önce kontrol edilir, sayılamazsa reddeder. Karar "70 (10 tam set)" diye yazılmıştı ve tam set yedi çıktıyken iki ifade aynı sayıydı; Faz 9 WhatsApp'ı ekleyince 70 artık 8,75 set demeye başladı. Taşıyan ifade **set sayısı**: sınır `TEXT_OUTPUT_TYPES.length × 10` olarak türetiliyor (bugün 80), yani bir çıktı tipi daha eklenince kendiliğinden doğru kalır. Kalan hak, iki tam setin altına düşünce ilan sayfasında söylenir — her gün görünen bir sayaç okunmaz hale gelir. Ödeme açılınca ayrıca aktif abonelik şartı gelir (Gökhan, 2026-09-23) | `lib/ai/quota.ts`, §12 |
| A16.10 | **Davet, profil oluşturulurken harcanır**, kayıtta değil: kod kayıt metadata'sında taşınır, `agents` INSERT tetikleyicisi atomik harcar (0018). Kayıt Supabase'in herkese açık uç noktası olduğu için sunucu eylemindeki kontrol kapı değildi | §5, 0018 |
| A16.7 | `server-only` eklendi. K9 artık build zamanında zorlanıyor — client component'ten import build'i patlatıyor, test edildi | §15 |
| A16.12 | **Fiyatlandırma TRY** (Gökhan, 2026-12-08). A16.5'in tek-USD kuralı, ürün İngilizceyken alınmıştı; pazar Türkiye olunca alıcı düşündüğü para birimini görmeli. Planlar: Solo ₺990/ay, **Ofis** ₺2.490/ay (3 koltuk) — "team" kelimesi arayüzde "Ofis" oldu, Türk emlak ofisinin kendi adı budur; kodda `team` kalır. **Şema değişmez:** `subscriptions` zaten para birimi saklamıyor, satıcı Paddle ve faturayı o keser. Sayfadaki rakam yalnız gösterimdir; Paddle fiyatıyla birlikte değiştirilir, yoksa sayfa ile ödeme ekranı çelişir. §5'in kanonik kuralları (ISO 4217, minor unit) **ilan fiyatları için aynen durur** — bu karar yalnız aboneliği ilgilendirir | §5, Faz 3, `app/page.tsx` |
| A16.13 | **İngilizce çıktı eklendi, çeviriyle** (Gökhan, 2026-12-08). Türkiye'deki Türkçe okumayan alıcı ve kiracılara ulaşmak için. **Native üretim değil, çeviri:** Türkçe metin zaten iddia iddia doğrulanmış ve denetlenmiş, onu aşmayan bir İngilizce metin ikisini de devralır; sıfırdan üretim İngilizce bir doğrulayıcı, çıkarıcı ve altın set isterdi. **Arayüz Türkçe kalır** — A16.11 değişmedi, bu bir i18n katmanı değil bir çıktı. Türkçe tarafa dokunulmadı: her yeni parametrenin varsayılanı `'tr'`, broşür/public sayfa/pano Türkçeye sabitlendi | §1, §5, §7.2.1, §10, Faz 8 |
| A16.11 | **Ürün Türkçeleşiyor, hedef pazar Türkiye** (Gökhan, 2026-11-17). Kapsam: arayüz + üretilen sekiz çıktı. **Tek dilli** — i18n katmanı yok, İngilizce sürüm `34d9c81`'de kalıyor. Kod, şema ve yorumlar İngilizce kalır; §5'in kanonik kuralları gevşetilmez. §6.2'nin standardı aynen durur ve Türk piyasa alışkanlığının tersine çalışır — bilinçli karar, gerekçesi §6.2'de | §1, §6.2, §6.3, §8, §10, §14, Faz 6 |

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
