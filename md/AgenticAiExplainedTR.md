# Yapay Zekâ Ajanları (Agentic AI) Nedir?

> Yapay zekâ ajanı yalnızca soruya cevap vermez; plan yapar, araç kullanır ve kendi işini kontrol eder. Agentic AI nasıl çalışır, nerede işe yarar, nerede tökezler?

- Yazar: Baha Erdoğan
- Yayın tarihi: 2025-07-27
- Güncelleme: 2026-12-28
- Web sayfası: https://bahaerdogan.com/AgenticAiExplainedTR.html

Bir sohbet botundan toplantı odası ayırtmasını isterseniz size toplantı odasının nasıl ayırtılacağını anlatır. Aynı şeyi bir ajandan isterseniz takvime bakar, boş bir saat bulur, odayı ayırtır ve davetleri gönderir. Bir iş hakkında metin üretmekle o işi gerçekten yapmak arasındaki bu fark, "agentic AI" denince kastedilen şeyin ta kendisi.

İki durumda da arkadaki dil modeli aynı olabilir. Değişen, modelin etrafına kurulan yazılım: modelin bir adıma karar vermesine, o adımı atmasına, sonuca bakmasına ve yeniden karar vermesine izin veren bir döngü.

## Yapay zekâ ajanı tam olarak nedir?

Yapay zekâ ajanı, tek bir soru yerine bir hedef verilen programdır. Bu hedefe ulaşmak için işi adımlara böler, kendisine tanınan araçları (bir arama API'si, bir veritabanı, kod çalıştırma ortamı, e-posta istemcisi) kullanır ve hedefe ulaşana ya da seçenekleri tükenene kadar devam eder.

Sıradan bir dil modeli çağrısı, metin geri geldiğinde biter. Ajan ise devam eder. "Geçen çeyreğin destek taleplerini özetle, acil olanları işaretle" gibi bir istek birkaç küçük göreve dönüşür: talepleri çek, grupla, acil olanları oku, özeti yaz. Ajan bunların her biri için bir araç çağırır ve bir çağrının sonucu bir sonraki adımı değiştirir. Bir sorgu hata verirse ya da işe yarar bir şey döndürmezse, hatayı size iletmek yerine başka bir yol dener.

## Döngünün bir turu

Hangi framework ile kurulmuş olursa olsun, bugünkü ajanların çoğu aynı temel döngüyü izler. Model hedefi okur ve önce ne yapacağına karar verir. Bazı sistemler en baştan eksiksiz bir plan çıkarır, bazıları her seferinde yalnızca bir sonraki adıma karar verir. Ardından model bir araç seçer ve parametrelerini doldurur. Çağrıyı model değil, etrafındaki kod çalıştırır; güvenlik açısından bu ayrıntı çok önemlidir.

Aracın çıktısı modelin bağlamına geri döner ve model ona bakar: Beklediği sonuç bu muydu, iş bitti mi? Uzun görevlerde ajan neyi denediğini, neyin işe yaradığını ve kullanıcının neyi tercih ettiğini de not eder. Bu bellek basit bir kayıt dosyası da olabilir, bir vektör veritabanı da.

Döngü, model işin bittiğine karar verene kadar tekrarlanır. Her adım bir öncekine bağlı olduğu için ajanın ne yapacağı ancak çalışma anında belli olur. Koda bakıp ne yapacağını tam olarak bilemezsiniz. Mühendislik emeğinin büyük kısmı da bu gerçekle yaşamayı öğrenmeye gider.

## Ajanlar bugün nerede işe yarıyor?

Şimdiye kadarki en başarılı kullanımların ortak bir yanı var: iş çok sayıda küçük adımdan oluşuyor ve her adımın doğru olup olmadığı kolayca kontrol edilebiliyor. En net örnek yazılım geliştirme. Kodlama ajanı bir depoyu okur, değişikliği yapar, testleri çalıştırır ve bozulanı düzeltir; başarıp başaramadığını da test paketinden öğrenir.

Operasyon tarafında bir ajan metrikleri izleyebilir, bir anormallik fark ettiğinde ilgili logları toplayabilir ve nöbetçi mühendis için bir ön teşhis hazırlayabilir. Analiz işleri de ajanlara uygun. Veri ambarını sorgulamak, rakamları karşılaştırmak ve neyin değiştiğini yazmak bir insan için sıkıcıdır; ama sonuçları yine de birinin kontrol etmesi gerekir.

## Özerkliğin sınırları olmalı

E-posta gönderebilen bir ajan yanlış e-postayı da gönderebilir. Modelin harekete geçmesine izin verdiğiniz anda hata, kötü bir cevaptan fazlasıdır; çünkü siz fark ettiğinizde iş çoktan olmuştur. Bu yüzden ajan ihtiyaç duyduğu en küçük araç setini almalı, mümkün olan her yerde salt okunur erişimle; riskli kod da izole bir ortamda (sandbox) çalışmalı. Her araç çağrısı parametreleriyle birlikte loglanır ki biri sonradan ajanın neden öyle davrandığını görebilsin. Veri silen, para harcayan ya da müşteriye ulaşan her işlem ise biri onaylayana kadar bekler.

Modeller pek çok ajan görevi için zaten yeterince yetenekli. Asıl zorluk artık etraflarındaki mühendislikte: uzun görevleri raydan çıkarmadan yürütmek, her çalıştırmada farklı davranan sistemleri test etmek ve onlara ne kadar serbestlik tanınacağına karar vermek. Ajanı akıllı bir asistan gibi düşünmeyi bırakıp içinde güvenilmez bir bileşen olan dağıtık bir sistem gibi ele almak işe yarıyor.

**Serinin devamı:** [2. bölümde](https://bahaerdogan.com/AgenticAivsGenAiTR.html) agentic AI ile üretken yapay zekâyı karşılaştırıyor ve bu farkın sohbet botları için ne anlama geldiğine bakıyorum.
