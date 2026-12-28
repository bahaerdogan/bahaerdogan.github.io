# Agentic AI ve Üretken Yapay Zekâ: Mimari Farklar ve Sohbet Botlarına Etkisi

> Üretken yapay zekâ bir cevap yazar; agentic AI ise iş bitene kadar bir döngü çalıştırır. Mimari farklar, üretim ortamındaki bedeller ve sohbet botları için değişenler.

- Yazar: Baha Erdoğan
- Yayın tarihi: 2025-07-27
- Güncelleme: 2026-11-05
- Web sayfası: https://bahaerdogan.com/AgenticAivsGenAiTR.html

Agentic sistemlerin çoğu, sıradan üretken yapay zekâyı çalıştıran büyük dil modellerinin aynısıyla çalışır. Ağırlıklar aynıdır; değişen, modelin nasıl kullanıldığıdır.

Üretken bir model bir fonksiyon gibi davranır. Ona bir bağlam gönderirsiniz, en olası devamı döndürür ve sonra konuşmanın tamamını unutur. Ajan ise aynı fonksiyonu bir döngünün içine koyar: durumu saklar, araç çağırır, sonuçları kontrol eder ve bir tur daha gerekip gerekmediğine karar verir.

## Üretken yapay zekâ neyi iyi yapar, nerede durur?

Üretken yapay zekâ içerik üretmede çok başarılı: metin taslağı yazmak, çeviri yapmak, özetlemek, küçük bir kod parçası yazmak, soru cevaplamak. Gündelik işlerin büyük kısmı için bu kadarı yeterli.

Sınırları, iş birden fazla adım gerektirdiği anda ortaya çıkar. Modelin kendine ait bir hafızası yoktur; bilmesi gereken her şey her istekle yeniden gönderilmeli ve hepsi bağlam penceresine sığmalıdır. Kendi başına veritabanı sorgulayamaz, API çağıramaz, az önce yazdığı kodu çalıştıramaz. Tek bir cevap üretir ve bu cevabın doğru olup olmadığını bilmez; dolayısıyla yanlışsa yeniden denemesi için bir sebep de yoktur.

## Agentic AI neler ekler?

Agentic bir sistemde model, daha büyük bir programın içindeki karar verici olur. Bu program hedefi küçük görevlere böler ve sıraya koyar. Modele araçlar verir; model böylece API çağırabilir, SQL sorgusu çalıştırabilir ya da izole bir ortamda kod yürütebilir. O anki oturumun durumunu ve kullanıcı tercihleri gibi daha kalıcı bilgileri hatırlar. Her sonucu da örneğin bir şemaya ya da teste göre kontrol eder ve bir şey ters gittiğinde yön değiştirir.

Bir seyahat isteğini düşünün. Üretken bir asistan birkaç uçuş önerir. Bir ajan ise uçuşları arar, vize gerekliliklerini kontrol eder, seçenekleri takviminizle karşılaştırır, siz onay verince bileti alır ve uçuş iptal olursa sizi başka bir uçuşa aktarır.

## Üretim ortamında ödenen bedel

Bu ek yeteneklerin hiçbiri bedava değil. Aşağıdaki tablo, birinden diğerine geçerken genellikle neyin değiştiğini özetliyor. Kesin rakamlar modele ve göreve göre değişir.

|  | Üretken Yapay Zekâ | Agentic AI |
| --- | --- | --- |
| **Gecikme** | Tek model çağrısı, genellikle bir iki saniye | Döngü içinde birkaç çağrı, çoğu zaman 5 ila 30 saniye ya da daha fazla |
| **Durum** | Yok; bağlam her seferinde yeniden gönderilir | Oturum durumu ve uzun süreli bellek |
| **Hatalar** | Tek bir cevapla sınırlı kalır | Birikebilir: baştaki yanlış bir adım sonraki her adımı yanıltır |
| **Maliyet** | İstek başına öngörülebilir | Görevin kaç adım sürdüğüne bağlı |
| **Hata ayıklama** | Girdiyi ve çıktıyı loglamak yeterli | Her adımı ve her araç çağrısını izlemek gerekir |

## Sohbet botları için ne değişiyor?

Sohbet botları açısından bu, dil modellerini kullanmaya başladıklarından beri yaşanan en büyük değişim. Üretken bir sohbet botu siparişinizle ilgili soruları cevaplar. Agentic bir bot ise siparişi bulur, gümrükte beklediğini görür, kargo firmasıyla bir kayıt açar ve paket yeniden yola çıktığında size haber verir.

Bu da botun nasıl kurulması gerektiğini değiştiriyor. Konuşma artık cevap gönderilince bitmediği için bot açık görevleri takip etmek zorunda. Hesabınızda işlem yapmadan önce kim olduğunuzu doğrulaması gerekiyor. Ve belli bir tutarın üzerindeki iadeler gibi karar yetkisi olmayan her konuda bir insana temiz bir şekilde devretmesi şart.

## Üretimdeki sistemler genellikle nasıl kurulur?

Büyük ölçekli kurulumlarda model, yan etkileri olan işlerden uzak tutulur. Yaygın bir yapı üç katmandan oluşur:

- Tek görevi bir sonraki aracı seçmek ve parametrelerini yapılandırılmış JSON olarak üretmek olan bir model uç noktası.
- Bu çağrıları modelin istek akışının dışında gerçekten çalıştıran ayrı bir iş kuyruğu (örneğin Redis ile Celery).
- Aradaki doğrulama katmanı: geri dönüşü olmayan herhangi bir işlem çalışmadan önce her çağrıyı bir şemaya ve yetki listesine göre kontrol eder.

Böyle bir sistem kuruyorsanız prompt yazmaya planladığınızdan daha az zaman ayıracağınızı bilin. Zamanın çoğu durumu takip etmeye, adımları izlemeye ve tek bir başarısız adımın bütün işi bozmamasını sağlamaya gidiyor.

**Serinin devamı:** [3. bölümde](https://bahaerdogan.com/AgenticAiTechDepthTR.html) ajanların içeriden nasıl kurulduğuna bakıyorum: planlama modelleri, bellek ve orkestrasyon.
