# Savunma Teknolojilerinde Yapay Zekânın Rolü

> Savunma yazılımları dünyanın en iyi korunan sistemleri arasında. Saldıranın da savunanın da elinde yapay zekâ olduğunda bu koruma ne olur? Parolalar, şifreleme ve değişen güç dengesi.

- Yazar: Baha Erdoğan
- Yayın tarihi: 2024-07-25
- Güncelleme: 2026-11-05
- Web sayfası: https://bahaerdogan.com/AI-DefenseTR.html

Bir bilgisayar mühendisi olarak şunu rahatlıkla söyleyebilirim: savunma sistemleri, yazılım dünyasının en sağlam ve en sıkı korunan yapıları arasında. Katman katman şifreleme, dış dünyadan yalıtılmış ağlar ve sıkı denetlenen donanımlarla dışarıdan bakınca neredeyse aşılmaz görünürler. Asıl soru şu: Gerçekten öyleler mi ve yapay zekâ işin içine girdiğinde öyle kalacaklar mı?

## Temelden başlayalım: parolalar ve anahtarlar

Teknik olarak parola, harf, rakam ve sembollerden oluşan bir bileşimden ibarettir. 17 karakterlik bir kümeden 3 karakterlik bir parola seçtiğinizi düşünün: A, B, C, D, E, 0, 1, 2, 3, 4, 5, \*, ?, !, #, % ve &. Bu 17 × 17 × 17 = 4.913 olasılık eder ve bir bilgisayar hepsini saniyenin çok küçük bir kesrinde dener. Örnek çok küçük, ama ilkeyi gösteriyor: bir sırrın gücü uzunluğundan ve içerebileceği farklı karakter sayısından gelir.

Ciddi sistemlerde bu sayılar patlar. 256 bitlik bir AES anahtarının 2^256 olası değeri vardır; bu 78 basamaklı bir sayı. Dünyadaki bütün bilgisayarlar başka hiçbir şey yapmadan yalnızca anahtar tahmin etse, Güneş sönmeden önce bu değerlerin anlamlı bir kısmını bile deneyemezler. Bu yüzden kimse güçlü modern şifrelemeye tahmin ederek saldırmaz.

## Sezar'dan AES'e

Şifrelemenin uzun bir geçmişi var. Hayatı olmayan mühendislerin hâlâ en sevdiği şaka dili olan Sezar şifresi, alfabedeki her harfi sabit sayıda kaydırır. Kökeni Roma dönemine uzanır ve elle birkaç dakikada kırılabilir. AES gibi modern simetrik algoritmalar ya da RSA ve eliptik eğri kriptografisi gibi açık anahtarlı sistemler ise bununla kıyaslanamaz. Yine de her koruma kuşağı eninde sonunda bir sonraki saldırı kuşağının gerisinde kaldı ve savunmalar da onunla birlikte evrilmek zorunda kaldı.

## Yapay zekâ neyi değiştiriyor?

Yapay zekâ 2^256'yı küçültmüyor. Değiştirdiği şey, matematiğin etrafındaki her şey. Gerçek sistemler nadiren şifrelemeleri üzerinden kırılır. Koddaki bir hata, yanlış yapılandırılmış bir sunucu, tekrar kullanılmış bir parola ya da yanlış bağlantıya tıklayan bir insan üzerinden kırılırlar. Bu zayıf noktaları bulmak eskiden yetenekli insanlar ve bolca zaman gerektiriyordu. Yapay zekâ bu aramayı hızlandırıyor ve ucuzlatıyor:

- Modeller büyük kod tabanlarını okuyup şüpheli kod yollarını bir insan incelemecisinden çok daha hızlı gösterebiliyor. 2024'ün sonunda Google'ın Big Sleep projesi, bir yapay zekâ ajanının dünyanın en yaygın kullanılan yazılımlarından biri olan SQLite'ta daha önce bilinmeyen, istismar edilebilir bir hata bulduğunu duyurdu.
- Otomatik sistemler yorulmadan milyonlarca saldırı simülasyonu çalıştırabiliyor ve hiçbir insan ekibinin zaman bulamayacağı varyasyonları deneyebiliyor.
- Dil modelleri oltalama (phishing) mesajlarını akıcı ve kişisel hâle getiriyor; bu da en eski uyarı işaretlerinden birini ortadan kaldırıyor.

Burada bir benzetme işe yarıyor. Hapishaneler sıradan bir insanı içeride tutmak için tasarlanır: beş metrelik duvarlar, demir parmaklıklar, gardiyanlar ve kameralar. Şimdi on metre zıplayabilen ya da hiçbir insanın sığamayacağı boşluklardan süzülebilen bir mahkûm düşünün. Duvarlar değişmedi, ama artık işlerini yapmıyorlar. Yazılımlar da aynı şekilde, tasarımcılarının hayal edebildiği saldırgana göre tasarlanır. Dijital dünyada yapay zekâ, saldırganlara on metre zıplama yeteneğine çok benzeyen bir şey veriyor.

## Savunan taraftaki yapay zekâ

Aynı yetenekler savunanların da işine yarıyor ve savunma kurumları bunları zaten kullanıyor. Otomatik kod analizi ve yapay zekâ destekli testler, açıkları bir rakipten önce ortaya çıkarabiliyor. DARPA'nın 2025'te sona eren AI Cyber Challenge yarışması tam da bu fikir üzerine kuruluydu: açık kaynak yazılımlardaki hataları kendi başına bulan ve yamayan sistemler.

Kodun dışında, bilgisayarlı görü ve derin öğrenme modelleri radar yansımalarını, uydu görüntülerini ve diğer sensör verilerini insan analistlerden çok daha hızlı sınıflandırıyor. Ağ tarafında anomali tespiti olağandışı trafiği yakalıyor; otomatik müdahale de ele geçirilmiş bir makineyi saatler yerine saniyeler içinde yalıtabiliyor.

## Değişen güç dengesi

Soru tam bu noktada salt teknik olmaktan çıkıp stratejik bir hâl alıyor. Yapay zekâ karmaşık savunma sistemlerini atlatabilir, alt edebilir ya da onlara sessizce sızabilirse güç dengesi değişir. Savunma mekanizmaları kendi aleyhine çevrilebilen bir ülke gerçek anlamda güçlü olduğunu iddia edemez. Böyle bir dünyada en yetenekli yapay zekâyı kontrol eden, en büyük orduya sahip olandan daha etkili olabilir.

Gelecek on metre zıplayan insanlar getirmeyebilir, ama hem saldıranın hem savunanın yapabileceklerini katlayan yapay zekâ sistemleri getirecek. O gün geldiğinde "aşılamaz yazılım duvarları" fikri, geçmişten kalma bir tesellinin ötesine geçmeyecek. Gerçek güvenlik, makine hızında fark edip karşılık verebilen sistemlere ve önemli kararların insanların elinde kalmasına bağlı olacak.
