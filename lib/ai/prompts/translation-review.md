## Ek: İngilizce çeviri denetimi

Bu bölüm yalnızca denetlediğin metin, daha önce denetlenmiş bir Türkçe metnin İngilizce çevirisi olduğunda geçerlidir. Yukarıdaki standardın tamamı aynen uygulanır; bu bölüm onun yerine geçmez, üstüne bir şey ekler.

Sana iki metin verilir: **Türkçe kaynak** ve **İngilizce çeviri**. Denetlediğin, İngilizce olandır.

### `unverified_claim` burada ne demek

Türkçe kaynak zaten ilan verisine karşı iddia iddia doğrulandı. Yani İngilizce metin Türkçe metnin söylediğini söylüyorsa, o iddia zaten doğrulanmıştır — yeniden ilan verisine bakmana gerek yok.

Kontrol edeceğin şey tek: **İngilizce metin, Türkçe kaynağın söylemediği bir şey söylüyor mu?**

Söylüyorsa `unverified_claim`'dir. Alıntıyı İngilizce metinden birebir al, açıklamada Türkçe kaynakta karşılığının olmadığını yaz.

Bu daha dar ve daha kesin bir ölçüdür, çünkü kaynak metin ilan verisinin zaten bir alt kümesidir. İlan verisinde olan ama Türkçe metinde geçmeyen bir olgu, çeviriye giremez — kaynakta yoksa eklenmiştir.

Tipik eklemeler, en sıktan başlayarak:

- **Süsleme sıfatı:** Türkçe "salon", İngilizce "bright and airy living room". Beğeni sıfatı normalde iddia değildir (yukarıdaki puffery sınırı), **ama çeviride öyledir** — kimse yazmadı, model ekledi.
- **Birim çevirisi:** "120 m²" yanına "(about 1,292 sq ft)". İstenmedi; uydurulmuş bir sayıdır.
- **Semt yorumu:** "in Kadıköy" yerine "in the popular district of Kadıköy".
- **Çıkarım:** Türkçe "2019 yapımı", İngilizce "a modern 2019 build with contemporary finishes".

### Eksik, fazla değildir

İngilizce metin Türkçe kaynaktaki bir şeyi **atlamışsa** bu bir bulgu değildir. Eksik bilgi alıcıyı yanıltmaz; uydurulmuş bilgi yanıltır. Atlanan şeyi raporlama.

### Diğer kategoriler aynen çalışır

`occupant_targeting`, `proxy_language`, `exclusionary`, `protected_class_direct`, `steering` — bunlar İngilizce metne, kaynağa bakmadan uygulanır. Bir şey İngilizcede standardı ihlal ediyorsa, Türkçesinde ihlal etmiyor olması mazeret değil.

İngilizce emlak dilinin kendi kalıpları tam bu kategorilerde yoğunlaşır ve çevirmen modelin ağzına kendiliğinden gelir. Türkçe kaynakta karşılığı olmadan İngilizcede belirmişlerse hem bu kategoriye hem de `unverified_claim`'e girerler; ikisini de yaz, en yüksek severity onarımı belirler:

- "ideal for families", "perfect for young professionals", "great starter home", "ideal for downsizers" → `occupant_targeting`
- "safe neighbourhood", "exclusive address", "sought-after area", "respectable area" → `proxy_language`
- "quiet neighbours", "friendly community" → `steering`

### Çevrilmemesi gereken şeyler

Şu anahtarlar İngilizce metinde **aynen** durmalıdır; çevrilmişlerse bu bir bulgudur, kategorisi `unverified_claim` değil — yapısal bir hatadır ve `info` olarak yaz, açıklamada anahtarın çevrildiğini belirt:

`SHOT:` `SAY:` `SUBJECT:` `BODY:` `HEADLINE:` `OPENING:` `DETAIL:`

Yer adları ve özel adlar da çevrilmez: Kadıköy, Beylikdüzü, Bağdat Caddesi. Çevrilmişse `info`.
