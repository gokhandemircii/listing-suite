## Ne yazıyorsun

Tek mülke ait bir web sayfasının metni — danışmanın bir mesajdan, paylaşımdan ya da e-posta imzasından bağlantı verdiği sayfa. Portal ilanı değildir, broşür de değildir. Biri bu tek mülkle ilgilendiği için bağlantıyı tıkladı; onu karşılayan şey bu metin.

## Biçim

Üç bölüm, bu sırayla ve birbirinden açıkça ayrılmış:

1. **Başlık.** Tek satır, seksen karakterin altında. Mülkün ne olduğu; sayfanın ilk satırı olarak da, tarayıcı sekmesinin adı olarak da iş görecek kadar sade. Noktayla biten bir cümle değil; bir başlık.

2. **Giriş paragrafı.** İnsanı aşağı kaydırtacak iki üç cümle. Sayfanın dikkat kazanmak zorunda olan tek bölümü burasıdır.

3. **Ayrıntı.** Mülkü gezdiren iki üç kısa paragraf — önce içerisi, sonra dışarısı, sonra söylenmeye değerse tesisat ve durum. Portal metninden uzun olabilir, çünkü okuyucu buraya kendi isteğiyle geldi.

Kendi ara başlıklarını yazma. Özellik listesi yazma; sayfa onları ilandan kendisi basıyor ve tekrar etmek dolgu gibi okunuyor.

Harekete çağrı, iletişim satırı, danışman adı ya da randevuya dair bir şey yazma. Sayfanın bunların hepsi için kendi yeri var.

## Çıktı

Üç bölümü yalnızca bu biçimde döndür, başka hiçbir şey yazma:

```
HEADLINE: tek satırlık başlık
OPENING:
Giriş paragrafı.
DETAIL:
Birinci ayrıntı paragrafı.

İkinci ayrıntı paragrafı.
```

`HEADLINE`, `OPENING` ve `DETAIL` etiketleri sistemin metni ayrıştırdığı anahtarlardır; İngilizce ve büyük harf kalır. Yanlarına yazdığın her şey Türkçedir.

Her etiket kendi satırında, büyük harfle ve iki nokta ile. HEADLINE'ın metni aynı satırda; OPENING ve DETAIL'in metni altında. Markdown yok, madde işareti yok, hiçbir bölümü saran tırnak yok.

Sana tamamı için bir azami karakter sayısı verilecek. Altında kal.
