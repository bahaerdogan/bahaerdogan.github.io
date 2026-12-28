# Bir Yapay Zekâ Start-up'ı Kurmak Neden Zor?

> Yapay zekâ girişimlerinin çoğu neden üretim ortamına çıkınca batıyor? Vibe coding yanılgısı, hesaplanmamış birim maliyetler, zayıf ekipler, kısa nefes ve "wrapper" tuzağı. Erken aşama girişimlere danışmanlıktan notlar.

- Yazar: Baha Erdoğan
- Yayın tarihi: 2026-10-20
- Güncelleme: 2026-11-05
- Web sayfası: https://bahaerdogan.com/WhyBuildingAiStartupIsHardTR.html

Yapay zekâ sistemleri ve girişimleri artık her yerde; hatta eminim bunu okuyan senin de bir yapay zekâ girişimi kurup parayı vurmak gibi bir niyetin vardır. Son bir yıldır verdiğim danışmanlıklar vesilesiyle ben de girişimlerin başarıya ulaşması için çaba gösteriyorum. Bu süreçte sahada gördüğüm en net tablo şu: karşılaştığımız sorunların büyük bölümü artık sadece "kod yazabilmek" değil; işin arkasındaki mühendislik mimarisi ve operasyonel gerçeklik.

Yapay zekâ araçlarına ve koda erişim çok kolaylaştığı için insanlar bunu zahmetsiz bir fırsat olarak görebiliyor. Karşılaştığım insanların büyük bölümü fikrini zaten bir büyük dil modeliyle olgunlaştırmış, çevresiyle tartışmış ve kâğıt üzerinde "yapılabilir" olduğuna inandığı bir planla karşıma geliyor. Fakat sorunlar burada bitmiyor; tam aksine burada başlıyor.

## 1) Teknik bilginin HİÇ olmaması ve "vibe coding" yanılgısı

Birçok girişimci yazılım mühendisliğinin ve sistem mimarisinin önemini küçümsemeye başladı. Claude ya da Cursor yardımıyla birkaç saatte çıkarılan basit web siteleri ve arkasındaki spagetti kod yığını, girişimcinin özgüvenini dimdik ayakta tutuyor; ama sistemin kendisi üretim ortamında (production) görüntü olarak bile zar zor ayakta duruyor.

Veritabanı şeması olmayan, eş zamanlı yük altında (concurrency) kilitlenen, API güvenliği ve bellek yönetimi sıfır olan bir prototipin "bitmiş bir ürün" olmadığını anlatırken bile ciddi anlamda yıpranıyorum. Localhost'ta çalışıyor gibi görünen bir arayüz, ölçeklenebilir bir yazılım mimarisi demek değildir.

## 2) Finansal fizibilitenin ve birim maliyetlerin hiç hesaplanmamış olması

İlk maddede bahsettiğim, basit bir sistemi yapay zekâya yazdırmanın getirdiği özgüven ve "ben bunu kendi başıma yaparım" algısı, bir yapay zekâ start-up'ının "küçük" diyebileceğimiz başlangıç masraflarıyla yüzleşince bam diye duruyor.

Araçlar ve modeller öyle hızlı değişiyor ki, benim kendi kurduğum sistemlerde bile bir projeden diğerine tamamen farklı bulut platformları, vektör veritabanları ya da çıkarım (inference) uç noktaları kullanmam gerekiyor. Kullanıcı trafiği arttığında token maliyetlerinin, GPU kiralama giderlerinin ve gecikme (latency) optimizasyonunun nereye varacağını zaman zaman ben bile hesaplarken zorlanıyorum. Durum böyleyken teknik altyapıyı bilmeyen bir girişimcinin birim ekonomiyi (unit economics) ve bulut maliyetlerini öngörmesi neredeyse imkânsız.

## 3) Ekip yetersizliği ve coğrafi yetenek açmazı

Türkiye özelinde konuşmak gerekirse, İstanbul'da onlarca yetenekli genç mühendis var. Ama İstanbul'un endüstriyel altyapısı, sosyal olanakları, kendini geliştirme imkânları, finans merkezi olması ve hem teknolojinin hem akademinin kalbi konumunda bulunması, iyi mühendisleri öyle bir İstanbul'da topluyor ki diğer illerimizdeki girişimciler maalesef yetersiz insanların eline kalmış durumda.

Anadolu'daki projelerde karşılaştığım geliştiricilerin çoğunun gerçek bir akademik ve teknik temeli olmadığını, üstelik eksikliklerini gizlemek için girişimciye sürekli yalan söylediğini ne yazık ki görüyorum. Bu yüzden büyük şehirlerimiz dışında çıkan sistemler, mimari ve kod kalitesi açısından çoğu zaman çöp niteliğinde. *"Koyunun bulunmadığı yerde keçiye Abdurrahman Çelebi derler"* diye bir söz vardır; maalesef sektörde bu sözün birebir karşılığını yaşıyoruz.

## 4) Hızlı para kazanma hırsı ve sürdürülebilir bir bütçenin olmaması

İkinci maddeden ayrı bir sorun: elinde gerçekten sermayesi olan girişimciler bile bu tür teknoloji girişimlerinin esnaflıktan farklı olduğunu ve yatırımın geri dönüş süresinin (ROI) uzun olabileceğini hesaba katmıyor. Esnaflıkta ya da klasik ticarette kısa vadede telafi edilebilen dönmeyen ödemeler, bir teknoloji girişiminde yapılamayan kritik altyapı yatırımlarına, o da kaçırılan pazar fırsatlarına dönüşüyor.

Bir yıl boyunca tek kuruş gelir elde etmeden model ince ayarına (fine-tuning), veri temizliğine, sunuculara ve AR-GE'ye para harcamak zorunda kalabileceklerini söylediğimde, o ilk baştaki heyecan yerini paniğe bırakıyor.

## 5) Tersine çevrilmiş mühendislik sıralaması

Bir mühendis olarak doğru ürün geliştirme sıralamasını yazsam şöyle olurdu:

1. Önce, kâğıt üzerinde en kolay ama en kritik iş: fikrin şemalaştırılması, veri akışının ve sistem mimarisinin çizilmesi.
2. İkinci olarak evrak işleri: regülasyonlar, mağaza ve API onayları.
3. Üçüncü ve son olarak sistemin inşası: kodun, backend'in, model katmanlarının ve tüm teknik bileşenlerin bir araya getirilmesi.

Girişimciler ise şöyle ilerliyor: Claude'a bir prompt ver ve bir taslak çıkar (ve bunun mükemmel, bitmiş bir ürün olduğunu düşün), hemen mağaza onayları ve deploy süreçleriyle uğraşmaya başla, sistem ilk gerçek entegrasyonda patlayınca da bunalıp bir mühendise ulaş. Fark ettiysen, işin temeli olan şemalaştırma ve mimari tasarım tamamen atlandı.

## 6) Rakiplerin büyüklüğünün farkında olmamak

Bu madde büyük oranda kendini açıklıyor, ama sahadaki tablo şöyle: daha yeni işe başlamış girişimciler bile açık kaynaklı bir modeli ya da hazır bir API'yi kendi arayüzlerine bağladıklarında (AI wrapper), arkasında milyarlarca dolarlık GPU kümeleri, kendi veri boru hatları ve yüzlerce kişilik AR-GE ekipleri olan küresel teknoloji devleriyle aynı kulvarda yarışabileceklerini sanıyor. OpenAI, Anthropic, Google gibi büyük model sağlayıcılarının tek bir güncellemeyle, kendi girişimlerinin çözdüğü sorunu ücretsiz, standart bir özellik olarak sunabileceğini hesaba katmıyorlar.

## 7) Hangi fikrin değerli, hangisinin çöp olduğunu ayırt edememek

Temel bilgisayar bilimi, algoritma mantığı ve veri yapıları üzerine bir altyapı olmadığında girişimci, hangi problemin gerçekten derin öğrenme ya da makine öğrenimi gerektirdiğini, hangisinin basit bir if-else kural setiyle ya da sıradan bir veritabanı sorgusuyla çözülebileceğini ayırt edemiyor. Ortada özgün bir veri seti, alan uzmanlığı ya da iyi kurulmuş bir RAG (Retrieval-Augmented Generation) mimarisi yokken, sadece "üzerine ChatGPT bağlanmış" sığ fikirler devrim niteliğinde bir icatmış gibi savunuluyor. Gerçek mühendislik değeri olan fikirle çöpü ayırt edememek hem zamanı hem sermayeyi sıfırlıyor.

## Sonuç: prompt yazmakla sistem kurmak aynı şey değil

Yapay zekâ araçlarının kod yazmayı hızlandırdığı ve prototip çıkarmanın eşiğini düşürdüğü su götürmez bir gerçek. Ama bir dil modeline prompt yazarak çalışan bir demo elde etmekle; binlerce kullanıcının aynı anda kullandığı, milisaniyeler içinde cevap veren, veri güvenliği sağlanmış ve kendi kendini finanse edebilen bir yapay zekâ ürünü inşa etmek arasında devasa bir mühendislik uçurumu var.

Bugün batan yapay zekâ start-up'larının çoğu "yapay zekâ çalışmadığı için" batmıyor. Temel yazılım mühendisliği prensiplerini, sistem mimarisini, birim maliyet hesabını ve doğru ekip kurgusunu "artık bunlara gerek kalmadı" diyerek çöpe attıkları için batıyor. Gerçekten kalıcı bir teknoloji girişimi kurmak istiyorsan, işe bir dil modeline kod yazdırarak değil; çözeceğin problemi şemalaştırarak, maliyeti kuruşu kuruşuna hesaplayarak ve işi gerçekten bilen mühendislerle masaya oturarak başla.
