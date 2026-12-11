// Kontrol listesi şablonları.
// Yeni bir mevzuat listesi (ör. gastronomi tesisleri, marinalar) eklemek için
// bu diziye aynı yapıda yeni bir nesne eklemeniz yeterli.
window.CHECKLISTS = [
  {
    id: 'genel-asgari',
    ad: 'Turizm Tesislerinin Genel Asgari Nitelikleri',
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
  }
];
