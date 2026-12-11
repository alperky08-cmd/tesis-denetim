// Kontrol listesi şablonları. Her liste denetim ekranında ayrı bir sekme (ana başlık) olur.
// Yeni bir mevzuat listesi (ör. gastronomi tesisleri, marinalar) eklemek için
// bu diziye aynı yapıda yeni bir nesne eklemeniz yeterli.
//   id      : değişmemeli (kayıtlı denetimler buna bağlı)
//   idOnek  : madde kimliklerinin başına eklenir; listeler arası çakışmayı önler
//   bolumler: madde = numara öneki (ör. 18, 'T21'), kod = bölüm kimliği (aynı maddeyi
//             birden çok bölüme ayırırken), etiket = başlıkta görünen madde adı.
//             Aynı madde önekli bölümlerde numaralar kaldığı yerden devam eder.
window.CHECKLISTS = [
  {
    id: 'genel-asgari',
    ad: 'Turizm Tesislerinin Genel Asgari Nitelikleri',
    kisaAd: 'Genel asgari nitelikler',
    idOnek: '',
    bolumler: [
      {
        madde: 13,
        baslik: 'Yerleşme özellikleri ve konaklama birimlerinin düzenlenmesi',
        sartlar: [
          'Tesisler; bu Yönetmelikte öngörülen ve kullanım amacına uygun ölçülerde, kaliteli ve nitelikli tefriş ve donanım elemanları ile fonksiyonuna uygun dekore edilmiş ve kullanım amacına uygun büyüklüğe sahip mahallerde ve yapılarda gerçekleştirilir.',
          'Turizm tesisinin dış cephe, iç duvar, zemin, tavan, çatı kaplama malzemelerinin bakımlı ve nitelikli olması gerekir.',
          'Yapının tamamı belge kapsamında değil ise; belge kapsamı dışındaki yerlerin müşteriyi rahatsız etmeyen bir kullanımda olması ve görünüşü bozmaması gerekir.',
          'Tesise ait ünitelerin aralarında yol, akarsu veya benzeri ayrımlar bulunan farklı parsellerde yer alması durumunda, hizmet ve işletme birliği ile fonksiyonel bağlantı sağlanması kaydıyla, tüm üniteler tek belge kapsamında değerlendirilir.',
          'Turizm belgesi, bu Yönetmeliğe göre belgelendirilebilen birden fazla tür veya sınıfın bir araya gelerek oluşturdukları tesislere de verilebilir. Aynı turizm belgesi altında faaliyet gösteren bu tür tesislerde verilen hizmetin aksamaması kaydıyla müşteri kullanımında olmayan mahaller ortak olarak düzenlenebilir.',
          'Bitişik parsellerde yer alan ve müstakilen belgelendirilen tesislerin tesisat mahalleri ve personel mahalleri, fonksiyonel kullanım imkânının sağlanması ve verilen hizmetin aksamaması kaydıyla ortak olarak düzenlenebilir.',
          'Bahçesi olan tesislerde, bahçe özenle düzenlenir, aydınlatılır ve sürekli bakımı sağlanır.',
          'Tesislerde çevre aydınlatması sağlanır.',
          'Konaklama hizmeti verilen tesisler, tek bir bağımsız bölüm olarak değerlendirilir ve bu tesislerin konaklama birimleri üzerinde şahsi hak sağlayan devre tatil hakkı tesis edilebilir. Ancak bu tesislerin konaklama birimleri üzerinde devre mülk, kat irtifakı ve kat mülkiyeti gibi şerhe konu haklar tesis edilemez, yararlanma, kullanma ve yönetime ilişkin anlaşmalar tapu siciline şerh edilemez.',
          'Apart odaların toplam yatak sayısı, içinde yer aldıkları ve beraber işletildikleri konaklama hizmeti veren tesislerin apart odalar dahil toplam yatak sayısının yüzde yirmi beşini, dört ve beş yıldızlı otellerde yüzde kırkını aşamaz.'
        ]
      },
      {
        madde: 14,
        baslik: 'Mahallerin düzenlenmesi',
        sartlar: [
          'Bir ve iki yıldızlı oteller, apart oteller ve pansiyonlar hariç olmak üzere, genel mahallere hizmet verecek şekilde, kadın ve erkek müşteriler için ayrı tuvalet ve lavabo düzenlenir.',
          'Tesislerde ısıtma, merkezi sistem veya klima ile sağlanır.',
          'Tesisin bütün mekanlarında yeterli doğal veya mekanik havalandırma sağlanır.',
          'Tesislerde devamlı sıcak ve soğuk su bulunur.',
          'Kapasitesi yüz kişinin veya yatağın üzerinde olan tesislerde jeneratör bulundurulur.',
          'Müşterilerin yeme-içme, spor, eğlence gibi ihtiyaçlarını karşılayan ve bu maddenin beşinci fıkrasında belirtilmeyen bir mahal düzenlenmesi halinde, ünitenin niteliğine göre ayrıca değerlendirme yapılır.',
          'Bu maddenin beşinci fıkrasında belirtilen mahallerin tesis kapasitesinde değerlendirilebilmesi için aynı fıkrada belirtilen nitelikleri sağlamaları zorunludur.'
        ]
      },
      {
        madde: 15,
        baslik: 'Personelin nitelikleri ve personele yönelik düzenlemeler',
        sartlar: [
          'Bakanlık tarafından belgelendirilen veya belge talebinde bulunulan tesislerde turizm alanında tecrübeli, eğitimli veya sertifikalı personel istihdam edilir.',
          'Tesislerde sağlık, güzellik ve bakım, çocuk oyun merkezi veya ünitesi, masaj, su sporları ve eğlenceleri, okçuluk, atıcılık, binicilik gibi üniteler bulunması durumunda, bu ünitelerde alanında sertifikalı veya eğitimli personel çalıştırılır.',
          'Lunapark, eğlence havuzu gibi ünitelerde güvenlikten sorumlu personel bulundurulur.',
          'Tesislerin tesisat, mekanik, elektrik, elektronik sistemlerinin bakımı sertifikalı veya eğitimli kişilere yaptırılır veya bu niteliklere sahip personel istihdam edilir.',
          'Turizm işletmelerinde görevli personelin hizmet standardını yükseltmek amacıyla eğitim için gerekli önlemler işveren tarafından alınır ve uygulanır.',
          'Dört ve beş yıldızlı oteller, butik oteller, tatil köyleri ile yirmi oda ve üzeri kapasiteye sahip diğer konaklama tesislerinde kadın ve erkek personel için ayrı soyunma yerleri, dolapları, duş ve tuvalet ile oda sayısı altmış ve üzerinde olan tesislerde ayrıca personelin ortak oturma, dinlenme ve yemek ihtiyaçları için ayrı bir mahal düzenlenir.',
          'Dört ve beş yıldızlı oteller, butik oteller, tatil köyleri hariç, kapasitesi yirmi odanın altında olan konaklama tesislerinde ise personel için tuvalet ve lavabo düzenlenir. (Pansiyon ve apart otellerde, personel mahallinin düzenlenmesi zorunlu değildir.)',
          'Tesis bünyesinde personel lojmanı bulunması halinde kişi başı en az altı metrekare alan esas alınır.',
          'Tesisten ayrı parselde bulunan ve tahsisli kamu taşınmazında gerçekleştirilen personel lojmanlarında personelin konaklamasının yanı sıra, yeme-içme, eğlence, dinlenme, spor ve rekreasyon ihtiyaçlarının karşılanmasına yönelik kafeterya, lokanta, yüzme havuzu, açık spor alanları gibi düzenlemelere yer verilebilir. Bu lojmanlarda konaklama üniteleri ranzalı koğuş veya yatakhane sisteminde düzenlenemez, yatak odaları kişi başı en az altı metrekare olmak üzere en fazla iki kişilik olarak düzenlenir.',
          'Turizm işletmeleri personelinin, çalışmaları sırasında işlerine ve görev mahallerine uygun, özel ve temiz kıyafet giymeleri zorunludur.',
          'İşletmelerde ilk yardım konusunda sertifikalı personel çalıştırılır.'
        ]
      },
      {
        madde: 16,
        baslik: 'Tanıtım, bilgilendirme ve fiyat tarifeleri',
        sartlar: [
          'Bakanlık tarafından düzenlenen plaket, tesis girişinde müşterinin kolayca görebileceği bir yerde bulundurulur.',
          'Tesis tanıtımı Bakanlıktan alınan belgeye uygun olarak yapılır. Belgeli tesislerin işyeri açma ve çalışma ruhsatında belirtilen isim ve türden farklı olarak belgelendirilmeleri halinde turizm belgesinde belirtilen isim ve tür esas alınarak tanıtım yapılması zorunludur.',
          'Tesis tanıtımında tüketici hakları açısından doğru bilgilere yer verilir; yanıltıcı olabilecek veya ülke turizmini zedeleyecek tanıtımlarda bulunulamaz.',
          'Tesis tanıtımında, belgelendirildiği sınıfın dışında algı yaratacak şekilde yıldız simgesini çağrıştıracak semboller kullanılamaz.',
          'Tesis isminde, kapasitesinde yer almayan ünitelere ilişkin terimler kullanılamaz.',
          'Belgeli tesisler, Bakanlık tarafından istenen her tür bilgi ve belgeyi zamanında ibraz etmekle yükümlüdür.',
          'Belgeli işletmelerin uygulayacakları fiyat tarifeleri Bakanlık tarafından onaylanır.'
        ]
      },
      {
        madde: 17,
        baslik: 'Sağlık, temizlik, güvenlik ve çevre korunmasına yönelik önlemler',
        sartlar: [
          'Turizm tesislerinde, her türlü tesisatın tasarımında, kullanılan yapı malzemelerinin seçiminde, suyun temizliğinde ve dezenfekte edilmesinde, yiyecek ve içecek maddelerinin hazırlanmasında, depolanmasında ve saklanmasında insan ve çevre sağlığının korunması ve geliştirilmesine yönelik hijyen ve sağlık kurallarına uyulur.',
          'Yiyecek ve içecekler, saklama ve servis anında bozulmalarını önleyecek biçimde, uygun ısıda muhafaza edilir.',
          'Tesislerde insan sağlığını tehdit eden hastalıkların oluşmasını önleyecek gerekli önlemler alınır.',
          'Bulaşıcı hastalıkların tespit edilmesi halinde gerekli tedbirler alınarak yetkili makamlara derhal bilgi verilir.',
          'Turizm tesislerinde, ilkyardım malzemeleri bulundurulur.',
          'Turizm tesislerinin hijyen, temizlik ve bakımları düzenli olarak sağlanır.',
          'Haşere ile periyodik mücadele yürütülür.',
          'Meydana gelebilecek arızaların en kısa zamanda giderilmesi için gerekli önlemler alınır.',
          'Sürdürülebilir turizm kapsamında turizm tesislerinde, çevrenin korunması ve çevreye olan olumsuz etkilerin ortadan kaldırılmasına yönelik gerekli önlemler alınır. Turizm tesisleri; doğal varlıklar, biyolojik çeşitlilik, sosyal, kültürel ve tarihi değerler ile yöresel değerlerin koruma ve kullanma dengeleri ile kaynakların sürdürülebilirliği gözetilerek işletilir. Atık oluşumunun önlenmesi, önlemenin mümkün olmaması durumunda atığın en aza indirilmesi sağlanır ve çevreye zarar vermesini önleyecek gerekli önlemler alınır. Atık sular ilgili mevzuatta belirtilen standartlara uygun olarak arıtılmadan hiçbir şekilde açığa, akarsulara, göllere veya denize akıtılamaz. Atıklar; akarsular, göller, denizler ve benzeri ortamlar ile çevrenin olumsuz yönde etkilenmesine neden olacak yerlere bırakılamaz.',
          'Atıkların, toplanmasına kadar geçecek süre içinde koku, pislik ve haşarat yapmayacak biçimde muhafazası veya sağlıklı yöntemlerle bertarafı için gerekli önlemler alınır.',
          'Geri dönüşümünün sağlanması amacıyla kağıt-karton, cam, metal, plastik, organik, pil, elektronik atıklar, tıbbi atık, bitkisel veya mekanik yağlar ile diğer geri kazanılabilir atık, türlerine göre ayrıştırılır.',
          'Müşteri konforu ve hijyen kuralları gözetilerek, kaynakların verimli kullanılmasının sağlanması amacıyla su, enerji ve kimyasal madde tüketiminin asgari düzeyde tutulmasına yönelik önlemler alınır ve sistemler kullanılır. Bu konularda personele gerekli eğitim verilir.',
          'Turizm tesislerinin çevresinde, tesis girişlerinde ve genel kullanım alanlarında müşterilerin ve personelin güvenliğinin sağlanmasına yönelik elektronik ve fiziki güvenlik önlemleri alınır.',
          'Her türlü tesisat, elektrik ve mekanik donanımlarının standartlara uygun ve nitelikli olması ve ayrıca bakımının düzenli yapılması zorunludur.',
          'Teras, balkon, merdiven, açık koridorlar gibi dolaşım alanlarında; uygun malzeme ve ölçülerde korkuluk düzenlenir, pencerelerde düşmeyi önleyecek önlemler alınır.',
          'Cam ve kaygan yüzeyler ile kot farkı olan yerlerde uyarı işaretleri bulundurulur.'
        ]
      }
    ]
  },
  {
    id: 'konaklama-asgari',
    ad: 'Konaklama Tesislerinin Genel Asgari Nitelikleri',
    kisaAd: 'Konaklama tesisleri',
    idOnek: 'k',
    bolumler: [
      {
        madde: 18, kod: 'k18a',
        baslik: 'Yatak odaları',
        sartlar: [
          'Yatak odaları; doğal ışık alacak şekilde ve banyolu olarak düzenlenir.',
          'Yatak odaları, uygun tefriş elemanlarıyla rahat kullanım imkânı verebilecek şekilde dekore edilir.',
          {
            text: 'Odalarda aşağıdakiler bulunur. Her biri için var / yok işaretleyin.',
            kalemler: [
              'Teknik normlara uygun yatak',
              'Kişi başı bir yastık',
              'Yastık kılıfı',
              'Çarşaf',
              'İklim koşullarına göre pike veya yorgan',
              'Yatak başucu sehpası veya benzeri düzenleme',
              'Genel aydınlatma',
              'Priz',
              'Gece lambası',
              'Çöp kutusu',
              'Elbise dolabı veya benzeri düzenleme',
              'Tül perde',
              'Kalın perde veya benzeri düzenleme',
              'Nitelikli zemin kaplaması'
            ]
          },
          'Odalarda iklim koşullarına göre klima bulunur. (Bir ve iki yıldızlı oteller ile pansiyonlar hariç. Ayrıca, sınırları içinde yer aldığı ilden farklı iklim koşullarına sahip olan dağ ve yayla gibi alanlarda yer alan tesislerde, türü veya sınıfının asgari nitelikleri arasında sayılmış olsa dahi klima aranmaz.)',
          'Odalarda telefon bulunur. (Bir ve iki yıldızlı oteller, pansiyonlar ve oda sayısı otuzun altındaki apart oteller hariç)',
          'Yatak odalarında mutfak ve mutfak nişi düzenlenemez.',
          'Oda kapılarında elektronik kilidin bulunmaması hâlinde ilave kilit sistemi yapılır.',
          'Odalarda duman dedektörü bulunur.'
        ]
      },
      {
        madde: 18, kod: 'k18b',
        baslik: 'Banyolar',
        sartlar: [
          'Banyolarda, suyun yayılımını engelleyici önlemler alınır.',
          'Banyolarda vitrifiye, armatür, batarya, duş donanımı, ayna, priz, çöp kutusu, sabun, şampuan ile el, banyo ve ayak havlusu bulundurulur.'
        ]
      },
      {
        madde: 18, kod: 'k18c',
        baslik: 'Oda büyüklükleri, suit ve aile odaları',
        sartlar: [
          'Banyo hariç; on metrekareye kadar olan odalar tek, daha büyük olanlar ise iki kişilik olarak düzenlenebilir ve sadece müşterilerin talebi halinde ilave yatak konulabilir.',
          'Korunması gerekli taşınmaz kültür varlığında yer alan tesisler hariç, odalar, beş yıldızlı oteller ve beş yıldızlı tatil köylerinde banyo dahil en az 25 metrekare, dört yıldızlı oteller ve dört yıldızlı tatil köylerinde ise banyo dahil en az 20 metrekare olarak düzenlenir.',
          'Suit odalar, bir adedi oturma bölümü olmak üzere, sabit malzeme ile fonksiyonel ayrımı yapılmış şekilde, en az iki bölümden oluşur. Suit odaların yatak kapasitelerinin hesabında, banyo alanı dâhil altmış metrekareye kadar olanlar iki yataklı, banyo alanı dâhil altmış metrekare üzerinde ve birden fazla yatak odası bulunanlar dört yataklı olarak değerlendirilir, ancak suit odalarda oturma bölümü dahil banyolu olarak düzenlenen her oda yatak sayısı hesabında yatak odası olarak dikkate alınır.',
          'Suit odaların oturma bölümlerinde içecek ve basit yiyecek ihtiyacını karşılayabilecek kapsamlı olmayan mutfak nişi düzenlenebilir.',
          'Suit ve apart odalarda oturma bölümü ile suit, apart ve aile odalarının en fazla bir yatak odası doğal aydınlatma olmaksızın düzenlenebilir.',
          'Apart oteller hariç, konaklama tesislerinde yatak odalarının tümü suit oda ya da aile odası şeklinde düzenlenebilir.',
          'Taban döşemesi mevcut arazi seviyesinin aşağısında kalan ve doğal ışık almayan katlarda müşteri yatak odası yapılamaz.',
          'Tesislerde aydınlığa bakan oda yapılabilir, ancak yatak odalarının pencereleri mutfak, tuvalet gibi mahallerle aynı aydınlığa açılamaz. Banyo ve tuvaletlerin havalandırmaları kapalı genel mahallere açılamaz.'
        ]
      },
      {
        madde: 18, kod: 'k18d',
        baslik: 'Asansör, mobil ev ve erişilebilirlik',
        sartlar: [
          'Müşterinin ineceği veya çıkacağı kat sayısının; pansiyonlar, moteller, apart oteller, bir, iki ve üç yıldızlı oteller ve özel konaklama tesisleri için üç kattan, dört yıldızlı oteller için iki kattan, beş yıldızlı oteller ile butik oteller için ise bir kattan fazla olması durumunda müşteri asansörü düzenlenir. Korunması gerekli taşınmaz kültür varlığı niteliğindeki yapılarda yer alan tesisler ile yatak odası içerisinde birden fazla kat düzenlemesi bulunması durumu bu hükmün dışındadır.',
          'Asansörlerde alarm tertibatı ile havalandırma düzeneği bulunur.',
          'Türün niteliklerinin belirtildiği maddede açık olarak izin verilenler hariç olmak üzere, konaklama tesislerinin konaklama birimleri, hareket kabiliyetinin ortadan kaldırılmış olup olmamasına bakılmaksızın, kısmen ya da tamamen mobil evlerden oluşturulamaz. Bu tesislere ilişkin belge talepleri reddedilir.',
          'Toplam kapasitesi seksen oda ve üzerinde olan tesisler ile dört ve beş yıldızlı oteller ve tatil köylerinde en az bir oda olmak üzere toplam oda kapasitesinin yüzde biri oranında odada, ayrıca tesis girişi, asansörler, genel tuvaletler ile en az bir adet yeme içme ünitesinde, günübirlik tesisler, mola noktaları ile eğlence merkezlerinde ise kendi türlerinin asgari niteliklerinde belirtilen şekilde erişilebilirlik düzenlemeleri yapılır. Bu düzenlemeler özel işaretlerle belirtilir.'
        ]
      },
      {
        madde: 'T21', kod: 'kT21a', etiket: 'Tebliğ Md. 21/a',
        baslik: 'Erişilebilirlik – Tesis girişi',
        sartlar: [
          'Farklı seviyedeki yerler bedensel engelli dolaşımına uygun olarak düzenlenir.',
          'Eşik bulunması halinde geçişi sağlamaya uygun yükseklikte ve pahlı olarak düzenleme yapılır.',
          'Tesis giriş kapısı temiz genişliği en az 100 cm olacak şekilde düzenlenir.'
        ]
      },
      {
        madde: 'T21', kod: 'kT21b', etiket: 'Tebliğ Md. 21/b',
        baslik: 'Erişilebilirlik – Genel tuvaletler',
        sartlar: [
          'Kapı genişliği en az 90 cm olacak şekilde düzenlenir.',
          'Eşik bulunması halinde geçişi sağlamaya uygun yükseklikte ve pahlı olarak düzenleme yapılır.',
          'Klozet, lavabo, sifon, batarya gibi donatılar bedensel engellinin kullanabileceği şekilde düzenlenir.',
          'Klozet yanlarında bedensel engelli kullanımına uygun olacak şekilde zemin döşemesinden 85-95 cm yükseklikte tutunma barı yerleştirilir.',
          'Aynalar, alt kenarı bitmiş döşemeden en fazla 90 cm yükseklikte olacak şekilde, göz hizasında veya inip çıkan ayarlı veya öne doğru 10-15 derece eğik düzenlenir.',
          'Tekerlekli sandalyenin tam bir dönüş yapmasına imkân sağlayacak kadar alan sağlanır.',
          'Zemini kaygan olmayan malzeme ile kaplanır.',
          'Sabunluk, havluluk ve kağıtlık gibi aksesuarlar bitmiş döşemeden 50-120 cm yüksekliğe monte edilir.',
          'Resepsiyonla bağlantı alarm sistemi veya telefon bulunur.'
        ]
      },
      {
        madde: 'T21', kod: 'kT21c', etiket: 'Tebliğ Md. 21/c',
        baslik: 'Erişilebilirlik – Yatak odaları',
        sartlar: [
          'Odalar, bedensel engellilerin rahatça hareket edip odayı kullanabileceği şekilde, uygun büyüklük ve konumdaki eşyalarla tefriş ve dekore edilir.',
          'Dengesiz duran, sivri köşeli eşyalar bulundurulmaz.',
          'Balkonlu odalarda balkona çıkış kapısında eşik bulunması halinde geçişi sağlamaya uygun yükseklikte ve pahlı olarak düzenleme yapılır.',
          'İşitsel engelliler için en az bir müşteri yatak odasında acil uyarı sistemi sağlanır.',
          'Oda giriş kapısı genişliği en az 90 cm olacak şekilde düzenlenir.',
          'Oda numarasını gösteren bilgilendirme levhaları görme engellilerin kullanımına uygun şekilde düzenlenir.',
          'Zemin kaplaması tekerlekli sandalye kullanımına uygun düzenlenir.',
          'Dolap kapıları sürgülü veya kapı olmayacak şekilde düzenlenir.',
          'Dolap askı yüksekliği en fazla 140 cm olacak şekilde düzenlenir.',
          'Elektrik düğme ve prizleri ile odada bulunan tefriş-donanım elemanlarına ilişkin tüm kumanda ve kontrol panelleri zemin döşemesinden en fazla 120 cm, en az 40 cm yükseklikte olacak şekilde düzenlenir.',
          'Yatak başucunda merkezi aydınlatma düğmesi bulunur.',
          'Oda banyolarında; genel tuvaletlerde yapılan düzenlemelere ilave olarak bedensel engelli kullanımına uygun şekilde duş düzenlemesi yapılır. Bu bölümlerde oturma yeri ile uygun yerlerde tutunma barları sağlanır. Banyo kapısı açılımı rahat hareket imkânı verecek şekilde düzenlenir. Eşik yapılması halinde geçişi sağlamaya uygun yükseklikte ve pahlı olarak düzenleme yapılır.'
        ]
      },
      {
        madde: 'T21', kod: 'kT21d', etiket: 'Tebliğ Md. 21/d',
        baslik: 'Erişilebilirlik – Diğer hususlar',
        sartlar: [
          'Tesis girişinden itibaren engelli müşteri odası ile genel tuvalete ve en az bir yeme-içme ünitesine (tesiste lokanta mevcut ise lokantaya, birden fazla lokanta varsa en az bir tanesine) engelsiz erişim sağlanır.',
          'Engelsiz erişim asansörle sağlanıyorsa: kapı, kapanma aralığı beş saniyeden kısa olmayacak şekilde fotoselli olarak düzenlenir.',
          'Engelsiz erişim asansörle sağlanıyorsa: kumanda düğmeleri zemin döşemesinden 90 cm-120 cm yükseklikte ve görme engellilerin kullanımına uygun şekilde düzenlenir.',
          'Engelsiz erişim asansörle sağlanıyorsa: kabin içinde yüksekliği zemin döşemesinden 85-95 cm aralığında olacak şekilde tutunma barları sağlanır.',
          'Engelsiz erişim asansörle sağlanıyorsa: kabin içi zemin kaplaması tekerlekli sandalye kullanımına uygun düzenlenir.',
          'Engelsiz erişim asansörle sağlanıyorsa: kabinde sesli bilgilendirme bulunur.',
          'Yeme-içme ünitelerinde en az 70 cm yüksekliğinde ve en az 50 cm genişliğinde diz boşluğu bırakılan masa düzenlemesi yapılır.',
          'Erişilebilirlik düzenlemesi yapılması zorunlu konaklama tesislerinde açık ve kapalı yüzme havuzlarının en az birer adedinde bedensel engelli müşterilerin havuzu kullanmasına olanak sağlayan havuz asansörü yapılır.',
          'Erişilebilirlik düzenlemesi yapılması zorunlu konaklama tesislerinden denize kıyısı bulunan ve iskele ve benzeri düzenlemeler olmaksızın denize doğrudan kumsaldan girilenlerde, oda sayısının yüzde biri oranında bedensel engelli müşterilerin denize ulaşmasını ve denize girmesini sağlayacak özelliklere sahip engelli plaj sandalyesi bulundurulur.'
        ]
      },
      {
        madde: 'T20', kod: 'kT20', etiket: 'Tebliğ Md. 20',
        baslik: 'Servis merdiveni ve müşteri/servis asansörü',
        sartlar: [
          'Beş yıldızlı otellerde ve butik otellerde servis alanlarıyla bağlantılı olan korunaklı ve servise uygun ölçülerdeki kaçış merdiveni servis merdiveni olarak değerlendirilir.',
          'Kademeli katlar şeklinde düzenlenmiş tesislerde servis/müşteri asansörü veya servis merdiveninin, hizmetin aksamaması kaydıyla her farklı kademedeki bölüme ulaşması zorunlu değildir.',
          'Müşteri ve/veya servis asansörünün tesisin tüm katlarına ulaşmaması, ulaşılamayan kat sayısının, Yönetmelikte tesisin türü ve/veya sınıfı için getirilmiş olan asansör zorunluluğu kat sayısını aşmadığı sürece uygun görülür.',
          'Ayrık ve yaygın yerleşimler şeklinde düzenlenmiş beş yıldızlı oteller ve butik otellerin, sadece müşteri yatak odası bulunan bloklarında; müşterinin inip çıkacağı kat sayısının en fazla iki kat olması durumunda müşteri asansörü ve servis asansörü/merdiveni aranmaz.'
        ]
      }
    ]
  },
  {
    id: 'oteller',
    ad: 'Oteller',
    kisaAd: 'Oteller',
    idOnek: 'o',
    // Sekme açılınca sınıf sorulur; seçilen sınıf ve altındaki bölümler gösterilir.
    secim: { soru: 'Otel kaç yıldızlı?', etiket: 'Otel sınıfı', secenekler: [[1, '1 yıldızlı', '1★'], [2, '2 yıldızlı', '2★'], [3, '3 yıldızlı', '3★'], [4, '4 yıldızlı', '4★'], [5, '5 yıldızlı', '5★']] },
    bolumler: [
      {
        madde: 19, kod: 'o19-1', seviye: 1,
        baslik: 'Bir yıldızlı otel nitelikleri',
        sartlar: [
          'En az beş oda.',
          'Resepsiyon ile bekleme bölümünden oluşan lobi.',
          'Oturma alanı ve bu alanda sıcak ve soğuk içecek hizmeti.'
        ]
      },
      {
        madde: 19, kod: 'o19-2', seviye: 2,
        baslik: 'İki yıldızlı otel nitelikleri',
        sartlar: [
          'En az 10 oda.',
          'Yönetim odası.',
          'Odalarda televizyon.',
          'Odalarda saç kurutma makinesi.',
          'Yatak katlarında kat hizmetleri ofisi veya dolap.'
        ]
      },
      {
        madde: 19, kod: 'o19-3', seviye: 3,
        baslik: 'Üç yıldızlı otel nitelikleri',
        sartlar: [
          'Kahvaltı salonu (yeterli büyüklükte oturma alanı ve servis mutfağı veya lokanta bulunması durumunda bu mahaller kahvaltı verme amaçlı da kullanılabilir, yazlık tesislerde bu amaçla kullanılan salonun bir kısmı açık olabilir).',
          'İklim koşullarına göre genel mahallerde klima.',
          'Odalarda en az bir sandalye veya koltuk.',
          'Odalarda valizlik.',
          'Odalarda kıymetli eşya kasası.',
          'Genel mahallerde internet hizmeti.',
          'Çamaşır yıkama ve ütüleme hizmeti ile bu hizmete ilişkin çamaşır torbası ve fiyat listesi.',
          'Girişte rüzgarlık, hava perdesi, döner kapı veya benzeri düzenleme.'
        ]
      },
      {
        madde: 19, kod: 'o19-4', seviye: 4,
        baslik: 'Dört yıldızlı otel nitelikleri',
        sartlar: [
          'İlave bir yönetim odası.',
          'Tesis yatak kapasitesinin aynı anda en az %30’una hizmet veren lokanta veya lokantalar.',
          'Yatak katlarında kat hizmetleri ofisi (ayrık, yaygın ve az katlı yerleşimler şeklinde düzenlenmiş tesislerde hizmetin aksamaması kaydıyla kat ofisinin her katta bulunması zorunlu değildir).',
          'Bagaj odası ve bu mahalde emanet hizmeti ile bagaj taşıma hizmeti.',
          'Odalarda ve genel mahallerde klima, odalarda internet hizmeti.',
          'Odalarda ve banyolarda; bornoz, diş temizlik kiti, traş kiti, tırnak törpüsü, cımbız, tırnak makası, tek kullanımlık terlik, dikiş kiti, ayakkabı sileceği, ayakkabı cilası, duş bonesi, duş köpüğü, duş jeli, vücut losyonu, saç kremi, makyaj temizleme pamuğu, kulak temizliği pamuğu, hijyen poşeti, kutu kâğıt mendil, bloknot-kalem, uyku gözlüğü, şemsiye gibi toplam en az on çeşit buklet malzemesi.',
          'Kuru temizleme hizmeti ve bu hizmete ilişkin fiyat listesi.',
          'Toplam personelin en az %15’i oranında konusunda eğitim almış veya sertifikalı personel.',
          'Konusunda eğitimli veya en az beş yıl deneyim sahibi idari personel.'
        ]
      },
      {
        madde: 19, kod: 'o19-5', seviye: 5,
        baslik: 'Beş yıldızlı otel nitelikleri',
        sartlar: [
          'En az altmış oda.',
          'Kat sayısı itibarıyla müşteri asansörü zorunlu olanlarda servis alanları ile bağlantılı servis asansörü (Müşteri asansörü zorunlu olmayan tesislerde servis merdiveni yeterli görülür, konaklama üniteleri ayrık, yaygın ve az katlı yerleşimler şeklinde düzenlenen tesislerde servis merdiveni veya asansörü ile ilgili esaslar tebliğ ile belirlenir).',
          'Odalarda mini bar ile içecek türlerine uygun servis malzemesi.',
          'Odalarda sehpa.',
          'Odalarda sofa veya kanepe ya da kişi başına bir koltuktan oluşan oturma grubu.',
          'Odalarda uluslararası kanal erişimi olan panel televizyon.',
          'Odalarda ve banyolarda ilave en az beş çeşit buklet malzemesi.',
          'Odalarda müşterinin sıcak içecek hazırlamasına imkân sağlayan donanım ve servis malzemesi.',
          'Odalarda boy aynası.',
          'Yatak başucunda priz.',
          'Yatak başucunda banyo hariç oda aydınlatmasının kontrolü imkânı.',
          'Banyolarda resepsiyonla bağlantılı telefon veya odalarda telsiz telefon.',
          'Oda servisi hizmeti ve bu hizmete ilişkin bilgilendirme ile menü.',
          'Yatak kat koridorlarında resepsiyonla bağlantılı telefon.',
          'Toplam personelin en az %30’u oranında konusunda eğitim almış veya sertifikalı personel.',
          'Resepsiyondan ayrı bir mahalde konusunda eğitimli ve deneyimli personel tarafından verilen müşteri ilişkileri ve danışmanlık hizmetleri.',
          'Oda sayısının %10’u oranında otopark hizmetinin görevli personel aracılığıyla sağlanmasına yönelik hizmet.',
          'Müşteri girişinden ayrı personel ve malzeme girişi.'
        ]
      }
    ]
  },
  {
    id: 'gastronomi',
    ad: 'Gastronomi Tesisleri',
    kisaAd: 'Gastronomi tesisleri',
    idOnek: 'g',
    bolumler: [
      {
        madde: 26, kod: 'g26a', etiket: 'Madde 26/2-a',
        baslik: 'Aranan niteliklerden en az biri',
        sartlar: [
          {
            text: 'Aşağıdaki niteliklerden en az birinin sağlanması gerekir. Tesiste sağlanan niteliklerin tümünü işaretleyin.',
            secenekler: [
              'İşletmenin, seri üretim ve hazır yemek haricinde, yeme-içme alanında yerel, bölgesel, ulusal ya da uluslararası yazılı ve görsel basında marka bilinirliği veya ün sahibi olması.',
              'İşletmenin (1) numaralı alt bentteki nitelikleri sağlayan bir işletmenin kullanım hakkını içeren franchise, işletmecilik anlaşması veya benzeri sözleşmeye dayanan bir hakka sahip olması.',
              'Başvuru sahibi gerçek kişinin veya başvuru sahibi tüzel kişi ise hâkim ortağının veya ortaklarının hisselerinin yüzde ellibirinden fazlasına sahip olduğu diğer şirketin; belge talebinde bulunulan işletme haricinde (1) veya (2) numaralı alt bentte sayılan niteliklere sahip ayrı bir işletmesinin olması.',
              'Başvuru sahibi gerçek kişinin veya tüzel kişinin hâkim ortağının veya hisselerin çoğunluğuna sahip ortaklarının gastronomi dalında; ulusal veya uluslararası örgün eğitim kurumlarından diplomasının veya Mesleki Yeterlilik Kurumu tarafından yetkilendirilmiş belgelendirme kuruluşlarınca düzenlenen mesleki yeterlilik belgesinin bulunması.',
              'Tesisin, yoğun turizm faaliyetlerinin bulunduğu bir bölgede yer alması.'
            ]
          }
        ]
      },
      {
        madde: 26, kod: 'g26b', etiket: 'Madde 26/2-b',
        baslik: 'Tesiste ayrıca aranan nitelikler',
        sartlar: [
          'Mutfak alanı en az yirmibeş metrekare olmak kaydıyla, 14 üncü maddenin beşinci fıkrasının (f) bendinde belirtilen niteliklere sahip alakart hizmeti verilen lokantanın bulunması.',
          'Yemek salonunun taban döşemesinin mevcut arazi seviyesi üzerinde yer alması ve en az bir cepheden yeterli doğal aydınlatma imkânı sağlanması.',
          'Kadın ve erkek müşteriler için ayrı tuvalet ve lavabo düzenlemesinin bulunması.',
          'Yemek salonunda klima sisteminin bulunması.',
          'Nitelikli tefriş, dekorasyon, donanım ve servis malzemeleri, başka uluslara ait mutfaklara yönelik olarak faaliyet gösterilmesi durumunda o ülkenin kültürünü yansıtacak şekilde kaliteli ve nitelikli olması veya bu kültüre ait unsurların bulundurulması.',
          'Mutfak şefinin gastronomi alanında; ulusal veya uluslararası örgün eğitim kurumlarından diplomasının veya Mesleki Yeterlilik Kurumu tarafından yetkilendirilmiş belgelendirme kuruluşlarınca düzenlenen mesleki yeterlilik belgesinin veya ödülünün bulunması ya da yerel, ulusal veya uluslararası tanınırlığının olması; başka bir ulusa ait mutfağa yönelik olarak faaliyet gösterilmesi durumunda, bu alanda eğitimli mutfak şefinin istihdam edilmesi.',
          'Çalışan personelin en az yüzde yirmisinin konusunda deneyimli veya eğitim almış olması.',
          'Menüdeki ürünlerin içeriklerinin ve bu içeriklerin alerjen özelliklerinin, vejetaryen veya vegan tüketimine uygunluklarının, inanç hassasiyetine yönelik içerik taşıyıp taşımadığı hususlarının, biri Türkçe olmak üzere en az iki dilde belirtilmesi.',
          'Ulusal, yöresel ve geleneksel mutfakla hizmet verilmesi durumunda; yiyecek malzemelerinin en az beş çeşidinin yöresel ürünlerden seçilmesi, geleneksel usul veya geleneksel usulün modern yöntemlerle yorumlanarak pişirilmesi ve sunumu, anlatımı ve menüde açıklanması.',
          'Başka bir ulusa ait mutfağa yönelik olarak faaliyet gösterilmesi durumunda, yiyecek malzemelerinin sunumu yapılan mutfağa özgü ürünlerle geleneksel usul veya geleneksel usulün modern yöntemlerle yorumlanarak pişirilmesi ve sunumu, anlatımı ve menüde açıklanması.',
          'Dünya mutfağına yönelik olarak faaliyet gösterilmesi durumunda; başlangıç, ara sıcak, ana yemek ve tatlı çeşitlerinden en az üçer adet olacak şekilde kaliteli malzemelerle ürünlerin hazırlanması ve uygun servis malzemeleriyle müşteriye sunulması, anlatımı ve menüde açıklanması.',
          'Sunulan yiyecek ürünlerinin işletme tarafından hazırlanması.'
        ]
      },
      {
        madde: 26, kod: 'g26-4', etiket: 'Madde 26/4',
        baslik: 'Korunması gerekli taşınmaz kültür varlıkları',
        sartlar: [
          'Korunması gerekli taşınmaz kültür varlığında yer alan işletmelerde, 14 üncü maddenin beşinci fıkrasının (f) bendinde belirtilen mahallerin metrik ölçüleri ve mutfak ile yemek salonu arasında servis bağlantısı hususlarında, yapının niteliğine göre değerlendirme yapılır.'
        ]
      }
    ]
  },
  {
    id: 'evraklar',
    ad: 'İstenilecek Evraklar',
    kisaAd: 'Evraklar',
    idOnek: 'e',
    bolumler: [
      {
        madde: 'E', kod: 'eE', etiket: 'Evraklar',
        baslik: 'Tesisten istenecek belgeler',
        sartlar: [
          'İş yeri açma ve çalışma ruhsatı.',
          'Vergi levhası.',
          'İlkyardım sertifikalı personel.',
          'Can kurtaran sertifikaları (en az 2 adet).',
          'Haşere ilaçlamasına ilişkin periyodik bakım sözleşmesi ya da fatura.',
          'GSTC sertifikası (4-5 yıldızlı oteller, tatil köyleri, butik oteller ve özel konaklama tesisleri; belge talebi ve yenilenmesini gerektiren durumlarda 3. aşama doğrulama belgesini almak zorunda).',
          'Müzik lisans belgesi.',
          'UETS.',
          'Tapu.',
          'SGK hizmet dökümü (son ay).',
          'Asansör, klima, havalandırma gibi tesisat mahallerinin periyodik bakımlarına ilişkin sözleşmeler veya son bakımlarına ilişkin faturalar. (Bakımlar tesiste görevli personel tarafından yapılıyorsa ilgili personelin sertifikaları.)',
          'Masaj, sağlık, güzellik merkezleri, bakım, çocuk oyun üniteleri, su sporları, okçuluk, binicilik ünitelerinde çalışan personelin sertifikaları.',
          'Personelin işbaşı ve diğer eğitimlerine ilişkin tutanaklar.',
          'İl müdürlüğünce onaylı fiyat tarifesi.',
          'Kat vaziyet planı.',
          'Sağlık hizmeti alınıyorsa bu hizmete ilişkin doktor veya sağlık kuruluşu ile imzalanan sözleşme.',
          'Turizm katkı payının ödenmesine ilişkin belge (DTİP\'lerde istenmez).',
          'Diğer gerekli görülen belgeler.'
        ]
      }
    ]
  }
];
