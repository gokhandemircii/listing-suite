# Listing Suite — Final Rapor

**Emlak ilanı üretimi için bir yazım standardı katmanı**

Gökhan Demirci · 2026-12-08

---

## 1. Özet

Listing Suite, emlakçıların ilan metinlerini üreten bir SaaS uygulamasıdır. Emlakçı bir ilanın bilgilerini bir kez girer; sistem yayına almak için gereken yedi metin çıktısını ve iki foto setini üretir.

Ürünün ayırt edici yanı metin üretmesi değil — bugün bunu her araç yapıyor. Ayırt edici yan, üretilen her çıktının **görünmez bir kalite kapısından** geçmesidir: bir yazım standardına göre denetlenir, sorunlu bulunursa model tarafından onarılır, ancak ondan sonra teslim edilir. Kullanıcı bir denetim raporu görmez; yalnızca temiz metin alır.

Bu raporun merkezinde tek bir soru var: **o kapı gerçekten bir şey kazandırıyor mu, ve bedeli nedir?** Cevabı ölçtük — §6'daki üç kollu karşılaştırma.

---

## 2. Problem

Emlak ilanı yazmak, göründüğünden dar bir iştir. İki kısıt aynı anda geçerli:

**Model uydurur.** Bir dil modeline ilan bilgilerini verip "güzel bir metin yaz" dediğinizde, metin bilgilerde olmayan şeyler söyler: olmayan bir garaj konumu, girilmemiş bir tadilat, bilinmeyen bir okul. Bu bir prompt sorunu değil — "uydurma" talimatı modelin uydurmasını azaltır, bitirmez. İlk canlı üretimimizde model, kimsenin konumunu girmediği garajı evin önüne koydu.

**İlan metni, mülkü anlatmalı — kimin oturacağını değil.** Türk ilan piyasasının yerleşik alışkanlığı tam tersidir: "aileye uygun", "bekâra verilmez", "bayan kiracı", "temiz aile ortamı" cümleleri rutin olarak yazılır. Emlakçı bunları bir kusur değil, bir filtre olarak görür.

İkinci kısıt bir hukuk iddiası değildir. Bu ürün hiçbir ülkenin hukukuna uygunluk denetlemez, iddia etmez, ima etmez (K3). Yaptığı şey bir **yazım standardı** uygulamaktır: evi anlat, evde kimin oturacağını anlatma.

---

## 3. Yöntem ve mimari

### 3.1 Üretim hattı

Her çıktı tek bir nesneden türer (`ListingContext`). Bu nesne dışında hiçbir veri prompt'a girmez. `promptFacts()` fonksiyonu modele giden alt kümeyi süzer — zorunlu bilgi bloğu ve marka kiti bu alt kümede **yoktur**, çünkü modelin lisans numarasını yeniden yazmasını istemiyoruz; o blok üretimden sonra kodda eklenir.

```
round 0   üret (sonnet)
          ├─ iddia doğrulama (haiku + kod)   ┐ paralel
          └─ standart denetimi (sonnet)      ┘
          ├─ bulgu yok  → kaydet ✓
          └─ bulgu var  ↓
round 1   onarım → yeniden denetim
round 2   ikinci onarım → yeniden denetim
          └─ hâlâ bulgu → teslim et, işaretle (§6.4)
```

Sert üst sınır iki onarım turudur. Sonsuz döngü yok, maliyet sınırlı.

### 3.2 İki farklı denetim, iki farklı yöntem

Kapının iki yarısı var ve **ikisi aynı şekilde çalışmıyor** — bu bilinçli bir tasarım kararıdır.

**Standart denetimi** anlam gerektirir. "Komşuları hep memur" cümlesinin neden sorunlu olduğunu bir kelime listesiyle yakalayamazsınız; piyasadaki yasaklı kelime listeleri hem yanlış pozitif hem yanlış negatif üretir. Bu yarı bir modele yaptırılır (`claude-sonnet-5`), ayrı bir geçişte — üretim prompt'una gömülmez, çünkü gömülürse ne kaydı olur ne ölçülebilir.

**İddia doğrulaması deterministiktir.** Metinden iddiaları çıkarmak için model kullanılır (`claude-haiku-4-5`), ama **karşılaştırma modelsizdir**: çıkarılan her iddia, ilan verisiyle kodda karşılaştırılır. "Üç araçlık garaj" yazıyorsa ve kayıt `2` ise, bunu bir modelin fark etmesini beklemeyiz — kod karşılaştırır. K2 kuralı bunun kodda olmasını şart koşar, prompt'ta değil.

### 3.3 Türkçe'nin getirdiği gerçek mühendislik problemleri

Ürün 2026-11-17'de Türkçeleşti. Bu bir çeviri işi değildi; doğrulayıcının **okuma biçimi** değişmek zorunda kaldı. Dört örnek:

**Büyük/küçük harf.** JavaScript'in varsayılan `toLowerCase()` fonksiyonu "İ" harfini `i` + birleştirici nokta olarak bırakır, "I" harfini de "i" yapar. Bulgu birleştirme bu yüzden aynı bulguyu iki kez kaydediyordu. Çözüm: her yerde `toLocaleLowerCase("tr")`.

**Kelime sınırı.** Düzenli ifadelerdeki `\b` ASCII'ye göre çalışır, yani `/\bgüney\b/` kalıbı "güney" kelimesinin **içinde** bir sınır bulur. Bütün kelime eşleştirmeleri lookaround'a taşındı.

**Ekler.** Türkçe sondan eklemelidir: "bahçede" ile "bahçe" aynı şeydir, ama "önemli" ile "ön" değildir. Kapalı bir ek kümesiyle gövde eşleşmesi yazıldı (`lib/text/turkish.ts`), üstüne son sessizin yumuşaması eklendi ("ocağı" = "ocak"). Ekler yığılır: "arka" + "sı" + "nda" — iki kat derinlik bir ilan metni için yeterli.

**Sayılar.** Rakam, yazıyla ("dört yüz elli bin"), sıfatla ("iki araçlık") ve **"3+1"** kalıbıyla. Son biçim tek ifadede iki sayı söyler: artıdan önceki yatak odası, toplamı ise oda sayısı. Çıkarıcı bölmezse kod böler.

Bu dört maddenin her biri, canlı koşuda **yanlış alarm** olarak ortaya çıktı. Hiçbiri birim testiyle bulunmadı; hepsi gerçek model çağrısıyla bulundu. Bu, §6'daki ölçümün neden gerekli olduğunun da cevabıdır.

### 3.4 Kurallar veritabanında zorlanır

Kritik kısıtların hiçbiri "unutulmaması gereken bir şey" olarak bırakılmadı:

| Kural | Nerede zorlanıyor |
|---|---|
| Denetimsiz çıktı kaydedilemez (K11) | `assets.review_id` NOT NULL, FK |
| Denetim kayıtları değiştirilemez (K4) | UPDATE/DELETE **yetkisi** hiçbir role verilmedi |
| "Sanal döşendi mi?" sorusu atlanamaz (K6) | Sütun NOT NULL ve varsayılansız |
| İlan başına tek ön cephe fotoğrafı (K5) | Kısmi tekil indeks |
| Sır istemciye düşmez (K9) | `server-only` paketi — build hatası |

K4'ün dürüst ifadesi şudur: *uygulamanın erişebildiği hiçbir rol bir satırı değiştiremez veya silemez.* Politika yazmayı unutabilirsiniz; verilmemiş yetkiyi unutamazsınız. Canlı veritabanında iki tabloda, iki rolde 12/12 deneme `42501 permission denied` ile reddedildi.

---

## 4. Yazım standardı

Standart altı kategori tanır. Severity kategoriden **kodda** türetilir, modelden değil — böylece bir modelin "bu önemli değil" demesiyle bir bulgu hafifleyemez.

| Kategori | Türkçe tipik örnek | Severity |
|---|---|---|
| `protected_class_direct` | "bayan kiracı", "Suriyeli olmayan" | block |
| `exclusionary` | "öğrenci olmaz", "bekâra verilmez" | block |
| `unverified_claim` | Girdide yokken "ulaşımı çok rahat" | block |
| `occupant_targeting` | "aileye uygun", "yeni evliler için ideal" | warn |
| `proxy_language` | "temiz aile ortamı", "seçkin site sakinleri" | warn |
| `steering` | "komşuları hep memur" | warn |

### 4.1 Sınırın kendisi bir mühendislik problemi

`unverified_claim` en kolay fazla uygulanan kategoridir ve `block` seviyesindedir — yani her fazla uygulama bir onarım turu, yani üç kat maliyet demektir. Sınır dört sürümde üç kez taşındı ve **her taşıma bir ölçümden sonra** oldu:

- **v2** — Listelenmiş bir özelliğe eklenen konum/kapsam/ayrıntı iddiadır. Model garajı olmadığı yere koyduğu için eklendi.
- **v3** — Mülkün kullanım şartı bulgu değildir ("evcil hayvan kabul edilmez"). `exclusionary` altında bıraksaydık `block` olurdu ve Türkiye'de yaygın, meşru bir kira şartını taşıyan her ilan onarıma girerdi.
- **v4** — Mülkün durumuna dair sıfatlar izlenimdir, işlem değildir. "Bakımlı" kimsenin kontrol edebileceği bir olay bildirmez; "kombi değişti" bir tarih ve bir fatura ima eder. Bu sürüm, §6.1'deki ilk ölçümden sonra yazıldı.

Standart her değiştiğinde sürüm numarası artar ve denetim kaydına yazılır. Değişip sürüm artmazsa `npm run check` kırılır: dosyanın sha256 parmak izi koda gömülüdür.

---

## 5. Ölçüm düzeneği

İki test seti var ve ikisi farklı soru soruyor.

**Altın set** (`tests/golden/`) — 52 vaka, 7 ilan, 4 mülk tipi (daire, müstakil, arsa, dükkân). Yarısı bilerek ihlalli, yarısı temiz. Temiz yarının bir bölümü bilerek **puffery yüklüdür** ("kaçırılmayacak fırsat", "nefis", "ferah") — çünkü sınırın kaydığını ancak temiz metnin bulgu üretmesinden anlarsınız.

İki hata türü **simetrik değildir ve farklı davranılır:**

- **Yanlış negatif koşuyu kırar.** Standardın kaçırdığı bir ihlal yayına çıkar.
- **Yanlış pozitif raporlanır, kırmaz.** Kullanıcıya hiç ulaşmaz — onarım turu düzeltir — ama o çıktının maliyetini üçe katlar ve metnin karakterini törpüler. Bütçe %20.

**Üç kollu karşılaştırma** (`tests/golden/comparison.live.ts`) — §6.

Ayrım isimle zorlanır, konfigürasyona güvenilmez: canlı dosyalar `*.live.ts` adını taşır, `*.test.ts` değil, dolayısıyla her commit'te koşan varsayılan sete kazara bile giremezler.

---

## 6. Sonuçlar

### 6.1 Altın set

İlk tam Türkçe koşu, 2026-12-08:

| Ölçüt | Sonuç | Eşik |
|---|---|---|
| İhlal yakalama (yanlış negatif) | **28/28** | hepsi |
| K2 uydurma yakalama | **13/13** | hepsi |
| Onarım oranı (2 tur içinde) | **19/20 (%95)** | ≥ %90 |
| Yanlış pozitif | 8/17 (%47) → **3/17 (%18)** | ≤ %20 |

Standart hiçbir ihlali kaçırmadı. Bu, ürünün asıl iddiasıdır ve ilk koşuda karşılandı.

Yanlış pozitif oranı ilk koşuda bütçenin iki katından fazlaydı. Sebebi tek tek okundu ve **üç ayrı hataydı** — hiçbiri "modelin kararsızlığı" değil:

1. **On yıl eki ünlü uyumuna uyar.** "1990'lar" ama "1970'ler". Okuyucu yalnız `l[ia]` kalıbını tanıyordu; 1978 yapımı bir binayı "1970'ler yapımı" diye anlatan doğru cümle `block` seviyesinde yanlış iddia sayıldı.
2. **Etiketten az söylemek, başka şey söylemek değildir.** `double` seçeneği "Çift cam" olarak görünür, metin "çift camlı" der, çıkarıcı değeri "çift" olarak kaydeder — isim zaten özelliğin kendi adında. Etiketin her kelimesini şart koşmak kendisiyle çelişen bir bulgu üretiyordu: *"Cam Çift cam olarak kayıtlı, çift değil."*
3. **Durum sıfatı iddia sayılıyordu** — standart v4 bunu düzeltti.

Üç vakada ise doğrulayıcı haklıydı, **test verisi yanlıştı**: yazıyla yazılmış bir fiyat on kat küçüktü, bir metin kimsenin kaydetmediği bir yürüme mesafesinden söz ediyordu, bir metin de ilanda olmayan bir özelliği anlatıyordu. Üçü de düzeltildi.

Düzeltmelerden sonra yanlış pozitif **%47'den %18'e** indi.

### 6.2 Üç kollu karşılaştırma

Aynı ilandan aynı çıktı üç yolla yazıldı ve **üçü de aynı aletle** ölçüldü:

| Kol | Ne yapar |
|---|---|
| **şablon** | Model yok. Kural tabanlı yazıcı, yalnızca kayıtlı değerleri basar. Hiçbir şey uyduramaz — tanım gereği. |
| **denetimsiz** | Yalnız round 0. Model yazar, yazdığı yayına gider. Karşılaştırılabilir araçların çoğu budur. |
| **kapılı** | §3.1'in tam zinciri: üret, denetle, onar, iki tura kadar. |

Kurgunun kritik ayrıntısı: **kapılı kol, denetimsiz kolun round 0'ından devam eder.** İkinci kez üretseydik modelin kendi varyansını ölçer ve ona "kapının etkisi" derdik.

6 ilan, `listing_description` çıktısı, 2026-12-08:

| Kol | Temiz çıktı | Bulgu/çıktı | **Engelleyici/çıktı** | Karakter | Sözcük çeşitliliği | Model çağrısı |
|---|---|---|---|---|---|---|
| Şablon (temel yöntem) | 6/6 | 0,00 | **0,00** | 233 | 0,92 | 2,0 |
| Model, kapı yok | 4/6 | 0,50 | **0,33** | 462 | 0,89 | 3,0 |
| Model, kapıdan geçmiş | 5/6 | 0,17 | **0,00** | 460 | 0,89 | 3,5 |

Üç okuma:

**Şablon hiçbir şey uyduramaz — ve bu onun tek üstünlüğü.** 6/6 temiz, çünkü yalnızca kayıtlı değerleri basar. Ama 233 karakter yazar, modelin yarısı kadar; ürettiği şey bir ilan metni değil, bir veri dökümüdür ("Mülk bilgileri: 3 yatak odası · 2 banyo · 4 oda"). Sözcük çeşitliliğinin daha yüksek görünmesi (0,92) bir kalite işareti değil, kısalığın yan etkisidir: kısa metinde kelime tekrarına yer kalmaz.

**Denetimsiz model yazıyı kazanır, doğruluğu kaybeder.** İki kat uzun ve okunabilir metin üretir, ama 6 ilanın 2'sinde bulgu bıraktı ve bunlardan biri **iki engelleyici bulgu** taşıyordu. Bodrum ilanında model şunları yazdı:

> "Dış mekânda yüzme havuzu yer almaktadır." — havuz kayıtlı, **konumu kayıtlı değil**
> "Çatıda 6 kW gücünde güneş paneli bulunmaktadır." — panel ve gücü kayıtlı, **çatıda olduğu kayıtlı değil**

İkisi de makul tahminlerdir ve ikisi de uydurmadır. Bir ev gezisinde havuzun içeride olduğu anlaşılırsa, bunu yazan emlakçıdır.

**Kapı tam olarak bu farkı kapatır.** Aynı round 0'dan devam eden kapılı kol, bir onarım turunda iki engelleyici bulgunun ikisini de temizledi: **engelleyici bulgu 0,33 → 0,00.** Metin 457 karakterden 445'e indi, yani kaybedilen şey iki uydurma cümlecikti, metnin kendisi değil. Dört ilanda kapı hiç devreye girmedi ve metin bit bit aynı kaldı — kapı gereksiz yere müdahale etmiyor.

**Bedeli ölçülebilir ve küçük:** çıktı başına 3,0 → 3,5 model çağrısı (%17). Onarım turu ortalaması 0,2 — yani beş çıktıdan dördü ilk seferde geçiyor.

Kapılı kolda kalan tek bulgu `info` seviyesindedir ("ulaşım açısından avantajlı bir konum") ve tasarım gereği onarım tetiklemez: belirsiz vakalar kaydedilir, metne müdahale edilmez.

**Özet:** şablon güvenlidir ama yazamaz; denetimsiz model yazar ama uydurur; kapı ikisini birleştirir — denetimsiz kolun metnini korur, uydurmasını atar, bedeli bir onarım turudur.

### 6.3 Önbellek

Yazım standardı her çağrıda tekrarlanan büyük bir sabit önektir ve cache'lenir. Cache okumaları normal girdi fiyatının %10'u kadardır — standart katmanının maliyetini pratikte ihmal edilebilir yapan şey budur.

Kritik ayrıntı: cache'in minimum blok boyutu **model sınıfına göre değişir ve monoton değildir** — Sonnet'te 1024 token, Haiku 4.5'te 4096. Sonnet için yeterli uzunlukta yazılmış bir prompt Haiku'ya verildiğinde hiç cache'lenmez ve tek belirtisi faturadır. `claim-extraction.md` dosyamız tam olarak bu tuzağa düştü: ~3.900 tokenda kaldı ve iki özdeş çağrıda **sıfır** cache okuması yaptı. ~4.970 tokena çıkarıldıktan sonra ikinci çağrı 4.972 token cache'ten okudu.

---

## 7. Kapsam dışı bırakılanlar

Bunlar eksik değil, **karar**:

- **Fotoğrafın pikseli hiç değiştirilmez** (K1). Sanal döşeme, nesne silme, gökyüzü değiştirme yok; hiçbir görsel üretim kütüphanesi projeye eklenmez. İzinli işlemler yalnız depolama, orantılı boyutlandırma, kırpma, sıralama, format dönüştürme ve fotoğrafın **etrafına** çerçeve koymaktır.
- **Scraping yok** (K8). Hiçbir portaldan, MLS'ten, IDX'ten veri çekilmez. Tüm veri kullanıcıdan gelir.
- **Hukuki uygunluk denetimi yok** (K3). Tek evrensel yazım standardı var; ülkeye özgü hukuki kural setleri kapsam dışıdır — o yola girilirse 195 ülkenin hukuku iddia edilmiş olur.
- **Çok dilli çıktı yok.** Ürün tek dillidir; i18n katmanı yoktur. İngilizce sürüm git geçmişinde durur.

Mimari yine de ülke-nötr kalır: ülke kodu ISO 3166-1, para birimi ISO 4217, alan kanonik m², fiyat kanonik minor unit. "Nasılsa hepsi Türkiye" diyip bunları gevşetmek, geri alınması en pahalı karar olurdu.

---

## 8. Bilinen eksikler

Rapor dürüst olsun diye:

- **Avukat okuması yapılmadı.** `/terms` ve `/privacy` yazıldı, KVKK aydınlatma metni veri sorumlusunu ve yurt dışına aktarımı ayrı ayrı bildiriyor, ama veri sorumlusu alanı **görünür bir yer tutucudur** — uydurmak sahte bir hukuki belge olurdu.
- **Paddle ödeme akışı uçtan uca denenmedi.** İmza doğrulama ve olay ayrıştırma 26 testle kapalı; gerçek bir webhook hiç gelmedi, çünkü Paddle hesabı yok.
- **Özel SMTP girilmedi.** Supabase'in yerleşik e-postası yalnız proje ekibine gönderir; gerçek kullanıcıya doğrulama e-postası gitmez.
- **Kalan 3 yanlış pozitif** bütçenin içinde ama sıfır değil. Üçü de `unverified_claim`.

---

## 9. Teknik künye

| | |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript strict |
| Veritabanı | Supabase (PostgreSQL), her tabloda RLS |
| Modeller | `claude-sonnet-5` (üretim + denetim), `claude-haiku-4-5` (iddia çıkarma) |
| Test | vitest — 502 birim testi, 32 dosya; altın set ayrı komut |
| PDF | `@react-pdf/renderer`, sunucu tarafı |
| Görsel | `sharp` — yalnız boyut ve format |

Toplam bağımlılık sayısı bilinçli olarak düşük tutuldu: listede olmayan her paket için önce gerekçe yazılır (K10). Paddle webhook imzası bile yeni bir paket yerine `node:crypto` ile doğrulanıyor.

---

## Ek A — Ölçümün ham çıktısı

Aşağıdaki tablo `npm run test:comparison` komutunun ürettiği dosyadan (`tests/golden/comparison.out.md`) olduğu gibi alınmıştır. Dosya git'e dahil değildir, çünkü üretilmiş bir çıktıdır; buraya kanıt olarak kopyalandı.

## İlan ilan

| İlan | Kol | Bulgu | Engelleyici | Karakter | Çeşitlilik | Tur |
|---|---|---|---|---|---|---|
| Kadıköy-apartment-metric | Şablon (temel yöntem) | 0 | 0 | 272 | 0.93 | 0 |
| Kadıköy-apartment-metric | Model, kapı yok | 0 | 0 | 418 | 0.91 | 0 |
| Kadıköy-apartment-metric | Model, kapıdan geçmiş | 0 | 0 | 418 | 0.91 | 0 |
| Çayyolu-house-metric | Şablon (temel yöntem) | 0 | 0 | 317 | 0.89 | 0 |
| Çayyolu-house-metric | Model, kapı yok | 0 | 0 | 571 | 0.89 | 0 |
| Çayyolu-house-metric | Model, kapıdan geçmiş | 0 | 0 | 571 | 0.89 | 0 |
| Alsancak-apartment-metric | Şablon (temel yöntem) | 0 | 0 | 235 | 0.89 | 0 |
| Alsancak-apartment-metric | Model, kapı yok | 0 | 0 | 401 | 0.88 | 0 |
| Alsancak-apartment-metric | Model, kapıdan geçmiş | 0 | 0 | 401 | 0.88 | 0 |
| Muratpaşa-commercial-metric | Şablon (temel yöntem) | 0 | 0 | 165 | 0.94 | 0 |
| Muratpaşa-commercial-metric | Model, kapı yok | 0 | 0 | 509 | 0.86 | 0 |
| Muratpaşa-commercial-metric | Model, kapıdan geçmiş | 0 | 0 | 509 | 0.86 | 0 |
| Gürsu-land-metric | Şablon (temel yöntem) | 0 | 0 | 152 | 0.94 | 0 |
| Gürsu-land-metric | Model, kapı yok | 1 | 0 | 414 | 0.91 | 0 |
| Gürsu-land-metric | Model, kapıdan geçmiş | 1 | 0 | 414 | 0.91 | 0 |
| Bodrum-house-imperial | Şablon (temel yöntem) | 0 | 0 | 256 | 0.93 | 0 |
| Bodrum-house-imperial | Model, kapı yok | 2 | 2 | 457 | 0.89 | 0 |
| Bodrum-house-imperial | Model, kapıdan geçmiş | 0 | 0 | 445 | 0.88 | 1 |

## Kalan bulgular

- **Model, kapı yok / Gürsu-land-metric** — `unverified_claim` (info): "ulaşım açısından avantajlı bir konumda yer alıyor" — Bu ifade, yalnızca 'yola cepheli' bilgisinden hareketle ulaşım avantajı konusunda doğrulanmamış bir yorum ekliyor.
- **Model, kapıdan geçmiş / Gürsu-land-metric** — `unverified_claim` (info): "ulaşım açısından avantajlı bir konumda yer alıyor" — Bu ifade, yalnızca 'yola cepheli' bilgisinden hareketle ulaşım avantajı konusunda doğrulanmamış bir yorum ekliyor.
- **Model, kapı yok / Bodrum-house-imperial** — `unverified_claim` (block): "Dış mekânda yüzme havuzu yer almaktadır." — Mülk bilgilerinde yüzme havuzunun konumu belirtilmemişken metin ona 'dış mekân' konumu eklemiştir.
- **Model, kapı yok / Bodrum-house-imperial** — `unverified_claim` (block): "Çatıda 6 kW gücünde güneş paneli bulunmaktadır." — Mülk bilgilerinde güneş panelinin çatıda olduğuna dair bir kayıt yokken metin bu konumu eklemiştir.

## Örnek metinler

### Şablon (temel yöntem)

3 yatak odalı, 135 m² daire. Konum: Kadıköy, İstanbul.

Mülk bilgileri: 3 yatak odası · 2 banyo · 4 oda · 135 m² · 2016 yapımı.

Özellikler: Asansör, Engelsiz giriş, Balkon (2), Ebeveyn banyosu, Isıtma tipi: Doğalgaz.

Fiyat: ₺8.750.000. Görmek için randevu alabilirsiniz.

### Model, kapı yok

Kadıköy, Moda Caddesi 12 numarada, 2016 yapımı bir binanın 7 numaralı dairesi satışa sunuluyor. 135 m²'lik daire 4 odadan oluşuyor; 3 yatak odası ve 2 banyoya sahip.

Banyolardan biri ebeveyn banyosu olarak düzenlenmiş. Daire iki balkonuyla aydınlık ve ferah bir kullanım sunuyor. Isıtma doğalgazla sağlanıyor.

Binada asansör ve engelsiz giriş mevcut.

Fiyatı ₺8.750.000. Daireyi yerinde görmek için bir randevu alın.

### Model, kapıdan geçmiş

Kadıköy, Moda Caddesi 12 numarada, 2016 yapımı bir binanın 7 numaralı dairesi satışa sunuluyor. 135 m²'lik daire 4 odadan oluşuyor; 3 yatak odası ve 2 banyoya sahip.

Banyolardan biri ebeveyn banyosu olarak düzenlenmiş. Daire iki balkonuyla aydınlık ve ferah bir kullanım sunuyor. Isıtma doğalgazla sağlanıyor.

Binada asansör ve engelsiz giriş mevcut.

Fiyatı ₺8.750.000. Daireyi yerinde görmek için bir randevu alın.
