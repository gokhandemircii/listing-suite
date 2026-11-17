/**
 * The terms of use and the privacy notice, as content rather than markup.
 *
 * Kept here so ./content.test.ts can hold them to section 12: two sentences
 * that must appear word for word, and a set of claims that must never appear
 * anywhere (K3). A page can be restyled without either check noticing; the
 * words are the part that matters.
 *
 * These are a draft. Section 12 requires a lawyer to read them before general
 * release, and nothing here is a substitute for that. The privacy notice is
 * now a KVKK aydinlatma metni rather than a translated GDPR notice (A16.11):
 * Turkish law names different duties, and the one it is strictest about —
 * naming the controller, and disclosing transfer abroad — are the two a
 * translation would have dropped.
 */

export type LegalSection = { heading: string; paragraphs: string[] };

export type LegalDocument = {
  title: string;
  /** Shown under the title. */
  summary: string;
  sections: LegalSection[];
};

/**
 * The data controller, named once so every mention stays in step.
 *
 * KVKK requires the notice to name the veri sorumlusu with real contact
 * details. Inventing them would make this a forged legal document, so it
 * ships as a placeholder the page shows plainly — a reader can see it is
 * unfilled, which is honest, where a plausible invented name would not be.
 * Fill it before the beta opens to anyone outside the team (section 12).
 */
export const DATA_CONTROLLER =
  "[VERİ SORUMLUSU — unvan, adres ve e-posta girilecek]";

/** Section 12 requires this sentence, exactly. */
export const DRAFTS_SENTENCE =
  "Üretilen metinler taslaktır. Yayımlamadan önce gözden geçirmek kullanıcının sorumluluğundadır.";

/**
 * Section 12 requires this sentence, exactly.
 *
 * It has to use the word "uygunluk" in order to say we do not assess it,
 * which is exactly why FORBIDDEN_CLAIMS holds collocations rather than the
 * bare word. The inflected form here — "mevzuatına uygunluk" — does not
 * contain the forbidden substring "mevzuata uygun", and a test pins that, so
 * a later rewording cannot collide with K3 silently.
 */
export const NO_LEGAL_ADVICE_SENTENCE =
  "Bu ürün hukuki danışmanlık vermez ve hiçbir ülkenin mevzuatına uygunluk değerlendirmesi yapmaz.";

export const TERMS: LegalDocument = {
  title: "Kullanım şartları",
  summary:
    "Bu hizmetin ne yaptığı, ne yapmadığı ve neyin sizin sorumluluğunuzda kaldığı.",
  sections: [
    {
      heading: "Bu hizmet nedir",
      paragraphs: [
        "Listing Suite, pazarlamakta olduğunuz bir mülkün bilgilerini alır ve o mülkü yayına almak için gereken metinleri ve belgeleri yazar: ilan metni, kısa açıklama, sosyal medya metinleri, reels senaryosu, e-posta, görüntüleme daveti, tek mülk sayfası ve yazdırılabilir broşür.",
        "Bilgileri bir kez girersiniz. Hizmetin ürettiği her şey yalnızca o bilgilerden yazılır, başka hiçbir kaynaktan değil.",
      ],
    },
    {
      heading: "Üretilen metinler taslaktır",
      paragraphs: [
        DRAFTS_SENTENCE,
        "Yayımlamadan önce her çıktıyı okuyun ve doğru olmayan her şeyi değiştirin. Mülkü ve pazarınızı siz bilirsiniz, hizmet bilmez. Yayımlamak sizin yaptığınız bir iştir, hizmetin sizin yerinize yaptığı bir iş değil.",
        "Hizmet, evde kimin oturacağını değil mülkü anlatacak şekilde yazar. Bu, kendimize koyduğumuz bir yazım standardıdır; hukuk hakkında bir beyan değildir.",
      ],
    },
    {
      heading: "Hukuki danışmanlık verilmez",
      paragraphs: [
        NO_LEGAL_ADVICE_SENTENCE,
        "Emlak pazarlaması her pazarda farklı düzenlenir. Neyi bildirmek zorunda olduğunuz, bir mülkü nasıl tanımlamanız gerektiği ve onun hakkında neler söyleyebileceğiniz, sizin ve kendi danışmanlarınızın sorularıdır.",
        "Zorunlu bilgi bloğu bunun açık bir örneğidir. Hizmet, her çıktının altına ayarlarınızda girdiğiniz metni aynen basar. O metni denetlemez, pazarınızın ne istediğini bilmez ve sizin yerinize doldurmaz. Orada ne yazdığı size aittir.",
      ],
    },
    {
      heading: "Girdiğiniz bilgiler, sizin sorumluluğunuz",
      paragraphs: [
        "Girdiğiniz her şeyin doğruluğundan siz sorumlusunuz: adres, ölçüler, fiyat, özellikler ve fotoğraflar. Hizmet size verdiğinizden yazar; yanlış giren sayı, yanlış çıkar.",
        "Mülkü pazarlama hakkına ve yüklediğiniz fotoğrafları kullanma hakkına sahip olduğunuzu beyan edersiniz.",
      ],
    },
    {
      heading: "Fotoğraflar",
      paragraphs: [
        "Fotoğraflarınızın pikseline asla dokunulmaz. Hizmet onları yeniden boyutlandırır, biçimini dönüştürür ve sıralar. Rötuş yapmaz, sanal döşeme yapmaz, nesne silmez, gökyüzü değiştirmez ve bir görüntünün hiçbir parçasını üretmez.",
        "Fotoğraf yüklerken, herhangi birinin üçüncü bir tarafça sanal olarak döşenip döşenmediği sorulur. Bu soru atlanamaz. İşaretlediğiniz fotoğraflar pazarlama materyalinde göründükleri yerde etiketlenir ve metne bunu belirten bir satır eklenir. Soruyu doğru yanıtlamak sizin sorumluluğunuzdadır.",
        "Emlak portalları için hazırlanan sette hiçbir filigran, logo, iletişim bilgisi veya yazı bulunmaz; portalların genel olarak istediği budur. Kendi kanallarınız için hazırlanan set markanızı taşıyabilir.",
      ],
    },
    {
      heading: "Kabul edilebilir kullanım",
      paragraphs: [
        "Hizmeti gerçekten pazarladığınız mülkler için kullanın. Var olmayan, pazarlama hakkınız bulunmayan ya da satma veya kiralama niyetiniz olmayan bir mülk hakkında metin üretmek için kullanmayın.",
        "Hizmeti, mülkün kendisi yerine orada kimin oturabileceği hakkında metin üretmeye zorlamayın.",
      ],
    },
    {
      heading: "Erişilebilirlik ve değişiklikler",
      paragraphs: [
        "Hizmet olduğu gibi sunulur ve kesintisiz çalışacağına dair bir söz verilmez. Nasıl çalıştığını değiştirebilir, yeni çıktılar ekleyebilir veya bazı bölümlerini sunmayı bırakabiliriz.",
        "Bu şartları değiştirebiliriz. Değiştirirsek, bu sayfadaki sürüm geçerli olandır; esaslı değişiklikler hesabınızdaki adrese bildirilir.",
      ],
    },
    {
      heading: "Hizmeti kullanmayı bırakmak",
      paragraphs: [
        "Hizmeti dilediğiniz zaman kullanmayı bırakabilirsiniz. Bir ilanı silmek, o ilanı, fotoğraflarını, onun için yazılmış çıktıları ve bunların nasıl denetlendiğine dair kayıtları siler.",
        "Bu şartların izin vermediği biçimde kullanılan bir hesabı kapatabiliriz.",
      ],
    },
    {
      heading: "Sorumluluk",
      paragraphs: [
        "Hizmet, gözden geçirmeniz için taslak üretir. Yayımladığınız şeyden, yayımlamanın sonuçlarından ve girdiğiniz bir ayrıntıdan doğan durumlardan sorumlu değiliz.",
        "Bu şartlardaki hiçbir hüküm, size uygulanan mevzuat uyarınca sınırlandırılamayacak bir sorumluluğu sınırlamaz.",
      ],
    },
  ],
};

export const PRIVACY: LegalDocument = {
  title: "Gizlilik ve KVKK aydınlatma metni",
  summary:
    "Hangi verinin tutulduğu, neden tutulduğu, kimlerle paylaşıldığı ve nasıl sildirileceği.",
  sections: [
    {
      heading: "Veri sorumlusu",
      paragraphs: [
        `Kişisel verileriniz, 6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında veri sorumlusu sıfatıyla ${DATA_CONTROLLER} tarafından aşağıda açıklandığı şekilde işlenmektedir.`,
        "Bu bir aydınlatma metnidir: ne topladığımızı, neden topladığımızı ve ne yaptığımızı anlatır. Hizmet şu anda kapalı beta aşamasındadır.",
      ],
    },
    {
      heading: "Hangi veriler işleniyor",
      paragraphs: [
        "Hesabınız: kayıt olduğunuz e-posta adresi, adınız, ülkeniz, para biriminiz ve ölçü birimi tercihiniz. Girerseniz telefon numaranız.",
        "İlanlarınız: girdiğiniz her mülkün bilgileri, seçtiğiniz özellikler, yüklediğiniz fotoğraflar ve eklediğiniz marka materyali.",
        "Üretilenler: bir ilan için yazılan her çıktı, her sürümü ve her birinin teslim edilmeden önce nasıl denetlendiğine dair kayıt.",
        "Teknik kayıtlar: hizmetin çalışması sırasında oluşan olağan istek kayıtları.",
      ],
    },
    {
      heading: "Hangi amaçla ve hangi hukuki sebeple",
      paragraphs: [
        "Hizmeti sunmak için. Bir ilanın bilgileri, çıktıların yazıldığı kaynaktır; çıktılar da hizmetin kendisidir. Bu işleme, aranızdaki sözleşmenin kurulması ve ifası için gerekli olması sebebine dayanır (KVKK m.5/2-c).",
        "Hesabınızı açmak, oturumunuzu sürdürmek ve kullanım kotanızı hesaplamak için. Aynı sebep geçerlidir.",
        "Denetim kayıtları, üretilenin sonradan hesabının verilebilmesi için tutulur. Bu kayıtlar bir kez yazılır ve hiç değiştirilmez; bu bilinçli bir tercihtir, çünkü sonradan düzeltilebilen bir kayıt kayıt değildir. Bu işleme meşru menfaat sebebine dayanır (KVKK m.5/2-f).",
      ],
    },
    {
      heading: "Kimlerle paylaşılıyor ve yurt dışına aktarım",
      paragraphs: [
        "Hizmet, sunucuları yurt dışında bulunan üç sağlayıcı kullanır; dolayısıyla verileriniz yurt dışına aktarılmaktadır.",
        "Supabase (ABD): veritabanını, dosyaları ve hesapları barındırır.",
        "Anthropic (ABD): metni yazmak ve denetlemek için bir ilanın bilgilerini ve o bilgilerden yazılan metni alır. E-posta adresinizi, telefon numaranızı veya marka materyalinizi almaz.",
        "Vercel (ABD): uygulamayı çalıştırır ve herhangi bir web sitesinin aldığı olağan istek bilgilerini alır.",
        "Bu aktarımlar hizmetin sunulabilmesi için zorunludur; hesap açarak aktarıma açık rıza vermiş olursunuz. Rızanızı geri çekmek istemeniz hâlinde hesabınızın kapatılması gerekir, çünkü hizmet bu sağlayıcılar olmadan çalışmaz.",
      ],
    },
    {
      heading: "Fotoğraflar",
      paragraphs: [
        "Fotoğraflar özel olarak saklanır. Herkese açık değildir ve tarayıcınıza süresi dolan bağlantılarla sunulur.",
        "Yayımladığınız bir mülk sayfası ise tasarımı gereği herkese açıktır ve üzerindeki fotoğrafları adresi bilen herkes görebilir. Sayfanın varlık sebebi budur.",
      ],
    },
    {
      heading: "Saklama ve silme",
      paragraphs: [
        "Bir ilanı silmek, ona bağlı her şeyi siler: fotoğrafları, çıktıları, bunların her sürümünü ve nasıl denetlendiklerine dair kayıtları.",
        "Hesabınızı ve içindeki her şeyi kaldırmak için hesabınızdaki adresten bize yazın.",
        "Yayımlanmış bir mülk sayfası, ilanı silindiği anda sunulmayı bırakır. Arama motorları ve sayfanın bir kopyasını almış olanlar erişebildiğimiz alanın dışındadır.",
      ],
    },
    {
      heading: "KVKK kapsamındaki haklarınız",
      paragraphs: [
        "Kanunun 11. maddesi uyarınca; kişisel verinizin işlenip işlenmediğini öğrenme, işlenmişse buna ilişkin bilgi talep etme, işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme, yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini isteme, silinmesini veya yok edilmesini isteme, bu işlemlerin aktarıldığı üçüncü kişilere bildirilmesini isteme, münhasıran otomatik sistemlerle analiz edilmesi suretiyle aleyhinize bir sonuç doğmasına itiraz etme ve kanuna aykırı işleme sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme haklarına sahipsiniz.",
        "Taleplerinizi aşağıdaki iletişim adresine yazılı olarak iletebilirsiniz.",
      ],
    },
    {
      heading: "İletişim",
      paragraphs: [
        `Taleplerinizi ${DATA_CONTROLLER} adresine, neyin kaldırılmasını veya düzeltilmesini istediğinizi belirterek iletin.`,
      ],
    },
  ],
};

/**
 * Claim-shaped language K3 forbids everywhere in the product.
 *
 * Note what is NOT on this list: "uygun" and "uyumlu" on their own, and the
 * English word "compliance". One of the two sentences section 12 requires
 * contains the Turkish one — "mevzuatına uygunluk değerlendirmesi yapmaz" —
 * and a blanket ban would make the required wording impossible. The rule was
 * never about the word; it is about claiming the thing.
 */
export const FORBIDDEN_CLAIMS: readonly string[] = [
  // Turkish, because the product is (A16.11). These are what K3 forbids once
  // the screens are in Turkish; the English list below is what it forbade
  // before, and it stays because code, comments and prompts are still English.
  //
  // Stems, not whole words, and Turkish agglutination makes that cheap:
  // "garanti" also catches garantisi, garantili, garanti ederiz, uygunluk
  // garantisi. One entry, the whole family.
  "garanti",

  // "uygun" and "uyumlu" on their own are NOT here and must not be. They are
  // ordinary Turkish — uygun fiyat, mobil uyumlu, formata uygun — and banning
  // them would make this check noise, which is how a check gets switched off.
  // Only the collocations that actually claim something about the law:
  "mevzuata uygun",
  "mevzuata uyumlu",
  "yasaya uygun",
  "yasalara uygun",
  "yasal uygunluk",
  "yasal olarak güvenli",
  "yasal güvence",
  "hukuka uygun",
  "hukuki uygunluk",
  "hukuki güvence",
  "kanuna uygun",
  "kanunlara uygun",
  "kvkk uyumlu",
  "kvkk uygun",

  // English. Still load-bearing: identifiers, comments and every file under
  // /lib/ai/prompts are English by section 8, and the prompts are excluded
  // from the repo sweep but these words can still reach a screen through a
  // stray label.
  "guarantee",
  "guaranteed",
  "guarantees",
  "is compliant",
  "fully compliant",
  "legally compliant",
  "ensures compliance",
  "ensure compliance",
  "legally safe",
  "fair housing approved",
  "fair housing compliant",
  "compliance guaranteed",
];

/**
 * Lowercases text for the K3 sweep in a way that catches both languages.
 *
 * Neither casing rule alone is enough, and the failure is silent either way.
 * Default toLowerCase turns "İ" into "i" plus a combining dot, so "HUKUKİ
 * UYGUNLUK" stops matching "hukuki uygunluk". Turkish casing turns "I" into
 * "ı", so "IS COMPLIANT" stops matching "is compliant". A term found under
 * either rule is a hit — a false positive here costs one renamed label, a
 * false negative costs the rule.
 */
export function foldForSweep(text: string): string[] {
  return [text.toLowerCase(), text.toLocaleLowerCase("tr")];
}
