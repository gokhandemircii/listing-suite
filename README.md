# Listing Suite

Emlak danışmanları için, tek bir yapılandırılmış ilan kaydından yayına hazır sekiz çıktı üreten
web uygulaması. Üretilen her çıktı, teslim edilmeden önce iki bağımsız denetimden geçer: iddia
doğrulaması (modelsiz, deterministik) ve yazım standardı denetimi.

İstanbul Arel Üniversitesi, Bilgisayar Mühendisliği Bölümü — Özel Proje dersi final projesi.
Gökhan Demirci · Arda Yiğitaslan (230309013).

Bu depo, final raporunun (`ogrencino.pdf`) Bölüm IX'unda anlatılan sistemin kaynak kodudur:
<https://github.com/gokhandemircii/listing-suite>

## Gereksinimler

- Node.js 24 veya üzeri
- Bir Supabase projesi (PostgreSQL + Auth + Storage)
- Bir Anthropic API anahtarı

## Kurulum

```bash
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
```

`.env.local` dosyasını kendi değerlerinizle doldurun:

| Değişken | Açıklama |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase proje adresi |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Tarayıcıya düşmesi güvenli olan anahtar |
| `SUPABASE_SECRET_KEY` | Yalnızca sunucu tarafı; webhook işleyicisi kullanır |
| `ANTHROPIC_API_KEY` | Model çağrıları; istemciye asla düşmez |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3001` (e-posta doğrulama bağlantısı buradan kurulur) |

Gizli anahtarlar yalnızca ortam değişkeni olarak okunur; `.env.local` sürüm kontrolüne dâhil
değildir.

## Veritabanı

Şema, `supabase/migrations` altındaki numaralı SQL dosyalarıyla yönetilir. Dosyalar sırayla
uygulanmalıdır; her göç dosyası kendi yetki (`grant`) satırlarını içerir. Panelden elle şema
değişikliği yapılmaz.

## Çalıştırma

```bash
npm run dev     # http://localhost:3001
npm run build
npm start
```

Geliştirme portu bilinçli olarak 3001'dir. Supabase panelindeki **Site URL** değeri de
`NEXT_PUBLIC_SITE_URL` ile aynı olmalıdır; aksi hâlde e-posta doğrulama bağlantısı sessizce bozulur.

## Test

```bash
npm run check          # typecheck + lint + birim testleri (502 test, ağ çağrısı yok)
npm test               # yalnız birim testleri
npm run test:golden    # altın test seti — GERÇEK model çağrısı yapar, ücretlidir
npm run test:comparison# üç kollu başarım karşılaştırması — GERÇEK model çağrısı yapar
```

`npm run check` komutunu bir boru hattına (`| tail` vb.) sokmayın: çıkış kodu son komuta ait olur
ve hata sessizce yutulur.

Anthropic anahtarı tanımlı değilse uygulama şablon moduna düşer; bu modda yedi çıktı kural tabanlı
olarak yazılır ve **kaydedilmez**, yalnızca etiketli bir önizleme olarak gösterilir. Denetimden
geçmemiş metnin çıktı olarak saklanması veritabanı kısıtıyla engellenmiştir.

## Dizin yapısı

```
app/                 Next.js App Router — sayfalar, sunucu eylemleri, yol işleyicileri
lib/ai/              üretim, iddia doğrulama, standart denetimi, onarım, orkestrasyon
lib/ai/prompts/      tüm istem metinleri (koda gömülü istem yoktur)
lib/text/turkish.ts  Türkçe metin katmanı (gövde eşleşmesi, ek toleransı, sayı okuması)
lib/supabase/        tarayıcı, sunucu ve oturum yenileme istemcileri
lib/render/          PDF broşür ve mülk sayfası bileşenleri
supabase/migrations/ numaralı şema göç dosyaları
tests/golden/        altın test seti ve karşılaştırma koşucusu
CLAUDE.md            projenin tasarım kuralları ve değiştirilemez kısıtları
```

## Lisans

Ders projesi olarak hazırlanmıştır; üçüncü kişilerce kullanımı için bir lisans tanımlanmamıştır.
