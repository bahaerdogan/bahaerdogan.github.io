# Ana sayfa klasörleri: kısa tasarım

Tarih: 28 Aralık 2026. Görünüm, tıklanabilir deneme üzerinden seçildi: **cam klasör**.

## Niyet

Yapılan işler (uygulamalar, oyunlar, siteler) ana sayfada yalnızca dönen logolarıyla dursun, tıklanınca mağazası ya da sitesi açılsın. İşler, yazılar, hakkımda ve iletişim klasörlerin içine girsin, ana sayfa kısalsın.

## Hedefler

- Dört klasör: İşlerim, Yazılarım, Hakkımda, İletişim. Tıklanan klasör altında açılır, aynı anda bir tanesi açık kalır.
- İşlerim: yedi logo yerinde, sırayla döner. Üzerine gelince ve "Durdur" düğmesiyle durur. Altlarında yalnızca ad ve bağlantı vardır.
- diKey ve Bumerang iki mağazayı da gösterir; logoya basınca Android'de Google Play, başka yerde App Store açılır. Wolf and Ibex, Ibex Tower ve Baahem App Store'a, Bebeji Design ve MarisAI kendi sitelerine gider.
- Logoların köşeleri hafif yuvarlak, hem klasörün içinde hem listede.
- Üç dil: İngilizce, Türkçe, Almanca. Menüde İşler / Work / Projekte.

## Hedef olmayanlar

- Wise Ibex (App Store'a çıkınca `tools/home-folders.js` içindeki listeye bir satır eklenir).
- Yeni kütüphane, yeni yazı tipi, sitenin geri kalanında cam görünüm.

## Kısıtlar

- Site `index.html`'den üretilir; Türkçe ve Almanca ana sayfalar onun kopyasıdır. Derleme tekrar tekrar çalışınca aynı sonucu vermelidir.
- Satır içi olay kodu yok (CSP engelliyor). Hareketi kapatan ziyaretçide hiçbir şey dönmez.
- `#about`, `#contact`, `#blog` adresleri başka sayfalardan kullanılıyor, çalışmaya devam eder ve ilgili klasörü açar.
- Betik yüklenmese de içerik açılabilir kalır.

## Yaklaşımlar

| Yol | Artısı | Eksisi |
|---|---|---|
| Kâğıt klasör | Sitenin sade diline en yakın | Daha az gösterişli |
| **Cam klasör (seçilen)** | En dikkat çekici, gönderilen örneğe en yakın | Sitenin geri kalanından farklı duruyor |
| Klasörsüz İşlerim bölümü | Yazılar ana sayfada açıkta kalır | Sayfa uzar |

## Nasıl çalışır

- Her klasör `<a href="#work">` gibi gerçek bir bağlantıdır, içeriği hemen arkasındaki bölümdür. Adres çubuğu durumu taşır: geri tuşu klasörü kapatır, bağlantı paylaşılabilir.
- Açık bölüm betik olmadan CSS `:target` ile, betik varken `is-open` sınıfıyla görünür.
- Klasörün arkası ana sayfa resminden dört ayrı kesittir, önü buzlu camdır. Buzlu camı desteklemeyen tarayıcı düz açık renk görür.
- Geniş ekranda resim tanıtım yazısının yanındadır, klasörler ilk ekrana sığar.

## Yapana kalan kararlar

- Klasörler kapalıyken de logolar döndüğü için sıranın altına küçük bir "Logoları durdur" düğmesi konur (WCAG 2.2.2). Başka bir klasör açıkken logolar beklemededir.
- Kısa sayfada altbilgi ekranın altına yaslanır.
- "Aç / Kapat" yazısı yalnızca geniş ekranda görünür; dar klasörde bilgi satırına değiyor.

## Bitti sayılması için

Üç dilde dört klasör, doğru bağlantılar, açık ve koyu tema, 320 px'ten geniş ekrana kadar taşma yok, klavyeyle kullanım, betiksiz ve hareketsiz kullanım, Safari'de de cam görünüm, denetimlerin tamamı temiz.
