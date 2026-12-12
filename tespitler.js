// Raporun "Tespit edilen eksiklikler" bölümü için olumsuz tespit kalıpları.
// Anahtar = madde kimliği (checklists.js'den üretilen, ör. '17-8', 'k18-1', 'o19-7').
// Değer, "…tespit edilmiştir." ile biten bir cümlenin yan cümlesidir (…-dığı / …-diği).
// Not yazılmışsa cümle şöyle kurulur: "<not> tespit edilmiş olup <kalıp> belirlenmiştir."
// Kalıbı olmayan madde için şart metninden genel bir cümle kurulur; raporda her cümle düzenlenebilir.
window.TESPIT = {
  // Madde 13
  '13-1': 'Tesisin, Yönetmelikte öngörülen ve kullanım amacına uygun ölçülerde, kaliteli ve nitelikli tefriş ve donanım elemanları ile fonksiyonuna uygun dekore edilmiş mahallerde ve yapılarda gerçekleştirilmediği',
  '13-2': 'Tesisin dış cephe, iç duvar, zemin, tavan ve çatı kaplama malzemelerinin bakımlı ve nitelikli olmadığı',
  '13-3': 'Yapıda belge kapsamı dışında kalan yerlerin müşteriyi rahatsız edecek şekilde kullanıldığı ve görünüşü bozduğu',
  '13-4': 'Farklı parsellerde yer alan tesis üniteleri arasında hizmet ve işletme birliği ile fonksiyonel bağlantının sağlanmadığı',
  '13-5': 'Aynı turizm belgesi altında faaliyet gösteren tesislerde ortak düzenlenen mahaller nedeniyle verilen hizmetin aksadığı',
  '13-6': 'Bitişik parsellerde ortak düzenlenen tesisat ve personel mahallerinde fonksiyonel kullanım imkânının sağlanmadığı ve verilen hizmetin aksadığı',
  '13-7': 'Tesisin bahçesinin özenle düzenlenmediği, aydınlatılmadığı ve sürekli bakımının sağlanmadığı',
  '13-8': 'Tesiste çevre aydınlatmasının sağlanmadığı',
  '13-9': 'Tesisin konaklama birimleri üzerinde devre mülk, kat irtifakı veya kat mülkiyeti gibi şerhe konu hakların tesis edildiği',
  '13-10': 'Apart odaların toplam yatak sayısının, tesisin toplam yatak sayısına göre Yönetmelikte belirtilen oranı aştığı',
  // Madde 14
  '14-1': 'Tesiste genel mahallere hizmet verecek şekilde kadın ve erkek müşteriler için ayrı tuvalet ve lavabo düzenlenmediği',
  '14-2': 'Tesiste ısıtmanın merkezi sistem veya klima ile sağlanmadığı',
  '14-3': 'Tesisin bütün mekânlarında yeterli doğal veya mekanik havalandırmanın sağlanmadığı',
  '14-4': 'Tesiste devamlı sıcak ve soğuk suyun bulunmadığı',
  '14-5': 'Kapasitesi yüz kişinin veya yatağın üzerinde olan tesiste jeneratör bulundurulmadığı',
  '14-6': 'Tesiste düzenlenen ve Yönetmelikte belirtilmeyen mahalin ünitenin niteliğine göre uygun olmadığı',
  '14-7': 'Tesis kapasitesinde değerlendirilen mahallerin Yönetmeliğin 14 üncü maddesinin beşinci fıkrasında belirtilen nitelikleri sağlamadığı',
  // Madde 15
  '15-1': 'Tesiste turizm alanında tecrübeli, eğitimli veya sertifikalı personel istihdam edilmediği',
  '15-2': 'Tesisteki sağlık, güzellik, bakım, çocuk oyun, masaj, su sporları ve benzeri ünitelerde alanında sertifikalı veya eğitimli personel çalıştırılmadığı',
  '15-3': 'Lunapark, eğlence havuzu gibi ünitelerde güvenlikten sorumlu personel bulundurulmadığı',
  '15-4': 'Tesisin tesisat, mekanik, elektrik ve elektronik sistemlerinin bakımının sertifikalı veya eğitimli kişilere yaptırılmadığı',
  '15-5': 'Tesiste görevli personelin hizmet standardını yükseltmek amacıyla eğitim için gerekli önlemlerin işveren tarafından alınmadığı',
  '15-6': 'Tesiste kadın ve erkek personel için ayrı soyunma yerleri, dolapları, duş ve tuvaletin düzenlenmediği',
  '15-7': 'Tesiste personel için tuvalet ve lavabonun düzenlenmediği',
  '15-8': 'Tesis bünyesindeki personel lojmanında kişi başına en az altı metrekare alanın sağlanmadığı',
  '15-9': 'Personel lojmanlarındaki konaklama ünitelerinin Yönetmelikte belirtilen şekilde düzenlenmediği',
  '15-10': 'Tesis personelinin çalışmaları sırasında işlerine ve görev mahallerine uygun, özel ve temiz kıyafet giymediği',
  '15-11': 'Tesiste ilk yardım konusunda sertifikalı personel çalıştırılmadığı',
  // Madde 16
  '16-1': 'Bakanlık tarafından düzenlenen plaketin tesis girişinde müşterinin kolayca görebileceği bir yerde bulundurulmadığı',
  '16-2': 'Tesis tanıtımının Bakanlıktan alınan belgeye uygun olarak yapılmadığı',
  '16-3': 'Tesis tanıtımında tüketici hakları açısından doğru bilgilere yer verilmediği',
  '16-4': 'Tesis tanıtımında belgelendirildiği sınıfın dışında algı yaratacak şekilde yıldız simgesini çağrıştıran semboller kullanıldığı',
  '16-5': 'Tesis isminde, kapasitesinde yer almayan ünitelere ilişkin terimler kullanıldığı',
  '16-6': 'Bakanlık tarafından istenen bilgi ve belgelerin zamanında ibraz edilmediği',
  '16-7': 'Tesiste uygulanan fiyat tarifesinin Bakanlık tarafından onaylanmadığı',
  // Madde 17
  '17-1': 'Tesiste insan ve çevre sağlığının korunması ve geliştirilmesine yönelik hijyen ve sağlık kurallarına uyulmadığı',
  '17-2': 'Yiyecek ve içeceklerin, saklama ve servis anında bozulmalarını önleyecek biçimde uygun ısıda muhafaza edilmediği',
  '17-3': 'Tesiste insan sağlığını tehdit eden hastalıkların oluşmasını önleyecek gerekli önlemlerin alınmadığı',
  '17-4': 'Tespit edilen bulaşıcı hastalık hakkında gerekli tedbirlerin alınmadığı ve yetkili makamlara bilgi verilmediği',
  '17-5': 'Tesiste ilkyardım malzemelerinin bulundurulmadığı',
  '17-6': 'Tesisin hijyen, temizlik ve bakımlarının düzenli olarak sağlanmadığı',
  '17-7': 'Tesiste haşere ile periyodik mücadele yürütülmediği',
  '17-8': 'Tesiste, meydana gelebilecek arızaların en kısa zamanda giderilmesi için gerekli önlemlerin alınmadığı',
  '17-9': 'Tesiste, sürdürülebilir turizm kapsamında çevrenin korunması ve çevreye olan olumsuz etkilerin ortadan kaldırılmasına yönelik gerekli önlemlerin alınmadığı',
  '17-10': 'Tesiste atıkların, toplanmasına kadar geçecek süre içinde koku, pislik ve haşarat yapmayacak biçimde muhafazası veya sağlıklı yöntemlerle bertarafı için gerekli önlemlerin alınmadığı',
  '17-11': 'Tesiste geri kazanılabilir atıkların türlerine göre ayrıştırılmadığı',
  '17-12': 'Tesiste su, enerji ve kimyasal madde tüketiminin asgari düzeyde tutulmasına yönelik önlemlerin alınmadığı',
  '17-13': 'Tesisin çevresinde, girişlerinde ve genel kullanım alanlarında müşterilerin ve personelin güvenliğinin sağlanmasına yönelik elektronik ve fiziki güvenlik önlemlerinin alınmadığı',
  '17-14': 'Tesisteki tesisat, elektrik ve mekanik donanımların standartlara uygun ve nitelikli olmadığı ve bakımlarının düzenli yapılmadığı',
  '17-15': 'Teras, balkon, merdiven ve açık koridor gibi dolaşım alanlarında uygun malzeme ve ölçülerde korkuluk düzenlenmediği ve pencerelerde düşmeyi önleyecek önlemlerin alınmadığı',
  '17-16': 'Cam ve kaygan yüzeyler ile kot farkı olan yerlerde uyarı işaretlerinin bulundurulmadığı',
  // Konaklama Madde 18
  'k18-1': 'Tesisteki yatak odalarının doğal ışık alacak şekilde ve banyolu olarak düzenlenmediği',
  'k18-2': 'Yatak odalarının uygun tefriş elemanlarıyla rahat kullanım imkânı verebilecek şekilde dekore edilmediği',
  'k18-3': 'Odalarda bulunması gereken aşağıdaki donanımların bulunmadığı',
  'k18-4': 'Odalarda iklim koşullarına göre klimanın bulunmadığı',
  'k18-5': 'Odalarda telefonun bulunmadığı',
  'k18-6': 'Yatak odalarında mutfak veya mutfak nişi düzenlendiği',
  'k18-7': 'Elektronik kilit bulunmayan oda kapılarında ilave kilit sisteminin yapılmadığı',
  'k18-8': 'Odalarda duman dedektörünün bulunmadığı',
  'k18-9': 'Banyolarda suyun yayılımını engelleyici önlemlerin alınmadığı',
  'k18-10': 'Banyolarda vitrifiye, armatür, batarya, duş donanımı, ayna, priz, çöp kutusu, sabun, şampuan ile el, banyo ve ayak havlusunun eksiksiz bulundurulmadığı',
  'k18-11': 'Odaların büyüklüklerine göre Yönetmelikte belirtilen kişi sayısını aşacak şekilde düzenlendiği',
  'k18-12': 'Odaların, tesisin sınıfı için Yönetmelikte öngörülen asgari büyüklükte düzenlenmediği',
  'k18-13': 'Suit odaların, bir adedi oturma bölümü olmak üzere sabit malzeme ile fonksiyonel ayrımı yapılmış en az iki bölümden oluşmadığı',
  'k18-14': 'Suit odaların oturma bölümlerinde düzenlenen mutfak nişinin içecek ve basit yiyecek ihtiyacını aşan kapsamda olduğu',
  'k18-15': 'Suit, apart veya aile odalarında birden fazla yatak odasının doğal aydınlatma olmaksızın düzenlendiği',
  'k18-16': 'Yatak odalarının düzenlenmesinin Yönetmeliğe uygun olmadığı',
  'k18-17': 'Taban döşemesi mevcut arazi seviyesinin aşağısında kalan ve doğal ışık almayan katta müşteri yatak odası yapıldığı',
  'k18-18': 'Yatak odası pencerelerinin mutfak, tuvalet gibi mahallerle aynı aydınlığa açıldığı veya banyo ve tuvalet havalandırmalarının kapalı genel mahallere açıldığı',
  'k18-19': 'Müşterinin ineceği veya çıkacağı kat sayısı Yönetmelikte belirtilen sınırı aştığı hâlde tesiste müşteri asansörünün düzenlenmediği',
  'k18-20': 'Asansörlerde alarm tertibatı ile havalandırma düzeneğinin bulunmadığı',
  'k18-21': 'Tesisin konaklama birimlerinin kısmen veya tamamen mobil evlerden oluşturulduğu',
  'k18-22': 'Tesiste Yönetmelikte belirtilen erişilebilirlik düzenlemelerinin yapılmadığı',
  // Tebliğ Md. 21 – erişilebilirlik
  'kT21-1': 'Tesisteki farklı seviyedeki yerlerin bedensel engelli dolaşımına uygun olarak düzenlenmediği',
  'kT21-2': 'Tesis girişindeki eşiğin geçişi sağlamaya uygun yükseklikte ve pahlı olarak düzenlenmediği',
  'kT21-3': 'Tesis giriş kapısının temiz genişliğinin en az 100 cm olmadığı',
  'kT21-4': 'Genel tuvalet kapı genişliğinin en az 90 cm olmadığı',
  'kT21-5': 'Genel tuvaletteki eşiğin geçişi sağlamaya uygun yükseklikte ve pahlı olarak düzenlenmediği',
  'kT21-6': 'Genel tuvaletteki klozet, lavabo, sifon ve batarya gibi donatıların bedensel engellinin kullanabileceği şekilde düzenlenmediği',
  'kT21-7': 'Genel tuvalette klozet yanlarında zemin döşemesinden 85-95 cm yükseklikte tutunma barının bulunmadığı',
  'kT21-8': 'Genel tuvaletteki aynaların bedensel engelli kullanımına uygun yükseklikte veya açıda düzenlenmediği',
  'kT21-9': 'Genel tuvalette tekerlekli sandalyenin tam bir dönüş yapmasına imkân sağlayacak alanın bulunmadığı',
  'kT21-10': 'Genel tuvaletin zemininin kaygan olmayan malzeme ile kaplanmadığı',
  'kT21-11': 'Genel tuvaletteki sabunluk, havluluk ve kâğıtlık gibi aksesuarların bitmiş döşemeden 50-120 cm yüksekliğe monte edilmediği',
  'kT21-12': 'Genel tuvalette resepsiyonla bağlantılı alarm sistemi veya telefonun bulunmadığı',
  'kT21-13': 'Engelli odasının, bedensel engellilerin rahatça hareket edip odayı kullanabileceği şekilde tefriş ve dekore edilmediği',
  'kT21-14': 'Engelli odasında dengesiz duran veya sivri köşeli eşyaların bulunduğu',
  'kT21-15': 'Engelli odasında balkona çıkış kapısındaki eşiğin geçişi sağlamaya uygun yükseklikte ve pahlı olarak düzenlenmediği',
  'kT21-16': 'İşitsel engelliler için en az bir müşteri yatak odasında acil uyarı sisteminin sağlanmadığı',
  'kT21-17': 'Engelli odası giriş kapısı genişliğinin en az 90 cm olmadığı',
  'kT21-18': 'Oda numarasını gösteren bilgilendirme levhalarının görme engellilerin kullanımına uygun şekilde düzenlenmediği',
  'kT21-19': 'Engelli odasının zemin kaplamasının tekerlekli sandalye kullanımına uygun olmadığı',
  'kT21-20': 'Engelli odasındaki dolap kapılarının sürgülü veya kapısız olarak düzenlenmediği',
  'kT21-21': 'Engelli odasındaki dolap askı yüksekliğinin en fazla 140 cm olacak şekilde düzenlenmediği',
  'kT21-22': 'Engelli odasındaki elektrik düğme ve prizleri ile kumanda ve kontrol panellerinin zemin döşemesinden 40-120 cm yükseklikte düzenlenmediği',
  'kT21-23': 'Engelli odasında yatak başucunda merkezi aydınlatma düğmesinin bulunmadığı',
  'kT21-24': 'Engelli odası banyosunda bedensel engelli kullanımına uygun duş düzenlemesinin, oturma yeri ve tutunma barlarının bulunmadığı',
  'kT21-25': 'Tesis girişinden itibaren engelli müşteri odası, genel tuvalet ve en az bir yeme-içme ünitesine engelsiz erişimin sağlanmadığı',
  'kT21-26': 'Engelsiz erişimin sağlandığı asansörün kapısının, kapanma aralığı beş saniyeden kısa olmayacak şekilde fotoselli olarak düzenlenmediği',
  'kT21-27': 'Engelsiz erişimin sağlandığı asansörün kumanda düğmelerinin zemin döşemesinden 90-120 cm yükseklikte ve görme engellilerin kullanımına uygun şekilde düzenlenmediği',
  'kT21-28': 'Engelsiz erişimin sağlandığı asansörün kabin içinde 85-95 cm yükseklikte tutunma barlarının bulunmadığı',
  'kT21-29': 'Engelsiz erişimin sağlandığı asansörün kabin içi zemin kaplamasının tekerlekli sandalye kullanımına uygun olmadığı',
  'kT21-30': 'Engelsiz erişimin sağlandığı asansörün kabininde sesli bilgilendirmenin bulunmadığı',
  'kT21-31': 'Yeme-içme ünitelerinde en az 70 cm yüksekliğinde ve 50 cm genişliğinde diz boşluğu bırakılan masa düzenlemesinin yapılmadığı',
  'kT21-32': 'Açık ve kapalı yüzme havuzlarının en az birer adedinde bedensel engelli müşterilerin kullanımına olanak sağlayan havuz asansörünün bulunmadığı',
  'kT21-33': 'Denize kumsaldan girilen tesiste, oda sayısının yüzde biri oranında engelli plaj sandalyesinin bulundurulmadığı',
  // Tebliğ Md. 20
  'kT20-1': 'Servis merdiveni olarak değerlendirilen kaçış merdiveninin servis alanlarıyla bağlantılı, korunaklı ve servise uygun ölçülerde olmadığı',
  'kT20-2': 'Kademeli katlar şeklinde düzenlenmiş tesiste servis/müşteri asansörü veya servis merdiveninin bulunmaması nedeniyle hizmetin aksadığı',
  'kT20-3': 'Müşteri ve/veya servis asansörünün ulaşmadığı kat sayısının, tesisin türü ve sınıfı için öngörülen asansör zorunluluğu kat sayısını aştığı',
  'kT20-4': 'Ayrık ve yaygın yerleşimli tesisin yatak odası bloklarında, müşterinin inip çıkacağı kat sayısı iki katı aştığı hâlde müşteri asansörü ve servis asansörü/merdiveninin bulunmadığı',
  // Oteller Madde 19 (yıldız sınıfları)
  'o19-1': 'Tesisin en az beş odaya sahip olmadığı',
  'o19-2': 'Tesiste resepsiyon ile bekleme bölümünden oluşan lobinin bulunmadığı',
  'o19-3': 'Tesiste oturma alanının ve bu alanda sıcak ve soğuk içecek hizmetinin bulunmadığı',
  'o19-4': 'Tesisin en az on odaya sahip olmadığı',
  'o19-5': 'Tesiste yönetim odasının bulunmadığı',
  'o19-6': 'Odalarda televizyonun bulunmadığı',
  'o19-7': 'Odalarda saç kurutma makinesinin bulunmadığı',
  'o19-8': 'Yatak katlarında kat hizmetleri ofisi veya dolabın bulunmadığı',
  'o19-9': 'Tesiste kahvaltı salonunun bulunmadığı',
  'o19-10': 'Genel mahallerde iklim koşullarına göre klimanın bulunmadığı',
  'o19-11': 'Odalarda en az bir sandalye veya koltuğun bulunmadığı',
  'o19-12': 'Odalarda valizliğin bulunmadığı',
  'o19-13': 'Odalarda kıymetli eşya kasasının bulunmadığı',
  'o19-14': 'Genel mahallerde internet hizmetinin verilmediği',
  'o19-15': 'Tesiste çamaşır yıkama ve ütüleme hizmeti ile bu hizmete ilişkin çamaşır torbası ve fiyat listesinin bulunmadığı',
  'o19-16': 'Tesis girişinde rüzgârlık, hava perdesi, döner kapı veya benzeri düzenlemenin bulunmadığı',
  'o19-17': 'Tesiste ilave bir yönetim odasının bulunmadığı',
  'o19-18': 'Tesiste, yatak kapasitesinin aynı anda en az %30’una hizmet veren lokanta veya lokantaların bulunmadığı',
  'o19-19': 'Yatak katlarında kat hizmetleri ofisinin bulunmadığı',
  'o19-20': 'Tesiste bagaj odası ile bu mahalde emanet hizmeti ve bagaj taşıma hizmetinin bulunmadığı',
  'o19-21': 'Odalarda ve genel mahallerde klimanın, odalarda internet hizmetinin bulunmadığı',
  'o19-22': 'Odalarda ve banyolarda toplam en az on çeşit buklet malzemesinin bulunmadığı',
  'o19-23': 'Tesiste kuru temizleme hizmeti ve bu hizmete ilişkin fiyat listesinin bulunmadığı',
  'o19-24': 'Tesiste toplam personelin en az %15’i oranında konusunda eğitim almış veya sertifikalı personelin bulunmadığı',
  'o19-25': 'Tesiste konusunda eğitimli veya en az beş yıl deneyim sahibi idari personelin bulunmadığı',
  'o19-26': 'Tesisin en az altmış odaya sahip olmadığı',
  'o19-27': 'Tesiste servis alanları ile bağlantılı servis asansörünün bulunmadığı',
  'o19-28': 'Odalarda mini bar ile içecek türlerine uygun servis malzemesinin bulunmadığı',
  'o19-29': 'Odalarda sehpanın bulunmadığı',
  'o19-30': 'Odalarda sofa veya kanepe ya da kişi başına bir koltuktan oluşan oturma grubunun bulunmadığı',
  'o19-31': 'Odalarda uluslararası kanal erişimi olan panel televizyonun bulunmadığı',
  'o19-32': 'Odalarda ve banyolarda ilave en az beş çeşit buklet malzemesinin bulunmadığı',
  'o19-33': 'Odalarda müşterinin sıcak içecek hazırlamasına imkân sağlayan donanım ve servis malzemesinin bulunmadığı',
  'o19-34': 'Odalarda boy aynasının bulunmadığı',
  'o19-35': 'Yatak başucunda prizin bulunmadığı',
  'o19-36': 'Yatak başucunda, banyo hariç oda aydınlatmasının kontrolü imkânının bulunmadığı',
  'o19-37': 'Banyolarda resepsiyonla bağlantılı telefonun veya odalarda telsiz telefonun bulunmadığı',
  'o19-38': 'Tesiste oda servisi hizmeti ile bu hizmete ilişkin bilgilendirme ve menünün bulunmadığı',
  'o19-39': 'Yatak katı koridorlarında resepsiyonla bağlantılı telefonun bulunmadığı',
  'o19-40': 'Tesiste toplam personelin en az %30’u oranında konusunda eğitim almış veya sertifikalı personelin bulunmadığı',
  'o19-41': 'Tesiste resepsiyondan ayrı bir mahalde, konusunda eğitimli ve deneyimli personel tarafından verilen müşteri ilişkileri ve danışmanlık hizmetinin bulunmadığı',
  'o19-42': 'Tesiste oda sayısının %10’u oranında otopark hizmetinin görevli personel aracılığıyla sağlanmadığı',
  'o19-43': 'Tesiste müşteri girişinden ayrı personel ve malzeme girişinin bulunmadığı',
  // Gastronomi Madde 26
  'g26-1': 'Tesisin, Yönetmeliğin 26 ncı maddesinin ikinci fıkrasının (a) bendinde sayılan niteliklerden hiçbirini taşımadığı',
  'g26-2': 'Tesiste, mutfak alanı en az yirmi beş metrekare olan ve Yönetmeliğin 14 üncü maddesinin beşinci fıkrasının (f) bendinde belirtilen niteliklere sahip alakart hizmeti verilen lokantanın bulunmadığı',
  'g26-3': 'Yemek salonunun taban döşemesinin mevcut arazi seviyesi üzerinde yer almadığı veya en az bir cepheden yeterli doğal aydınlatma imkânının sağlanmadığı',
  'g26-4': 'Tesiste kadın ve erkek müşteriler için ayrı tuvalet ve lavabo düzenlemesinin bulunmadığı',
  'g26-5': 'Yemek salonunda klima sisteminin bulunmadığı',
  'g26-6': 'Tesisin tefriş, dekorasyon, donanım ve servis malzemelerinin kaliteli ve nitelikli olmadığı',
  'g26-7': 'Mutfak şefinin gastronomi alanında diploma, mesleki yeterlilik belgesi, ödül veya tanınırlığının bulunmadığı',
  'g26-8': 'Çalışan personelin en az yüzde yirmisinin konusunda deneyimli veya eğitim almış olmadığı',
  'g26-9': 'Menüdeki ürünlerin içerikleri, alerjen özellikleri, vejetaryen veya vegan tüketimine uygunlukları ve inanç hassasiyetine yönelik içerik hususlarının, biri Türkçe olmak üzere en az iki dilde belirtilmediği',
  'g26-10': 'Ulusal, yöresel ve geleneksel mutfakla hizmet verilen tesiste yiyecek malzemelerinin en az beş çeşidinin yöresel ürünlerden seçilmediği veya geleneksel usulle pişirilip sunulmadığı ve menüde açıklanmadığı',
  'g26-11': 'Başka bir ulusa ait mutfağa yönelik faaliyet gösterilen tesiste yiyecek malzemelerinin o mutfağa özgü ürünlerle geleneksel usulde hazırlanıp sunulmadığı ve menüde açıklanmadığı',
  'g26-12': 'Dünya mutfağına yönelik faaliyet gösterilen tesiste başlangıç, ara sıcak, ana yemek ve tatlı çeşitlerinden en az üçer adet ürünün hazırlanıp uygun servis malzemeleriyle sunulmadığı ve menüde açıklanmadığı',
  'g26-13': 'Sunulan yiyecek ürünlerinin işletme tarafından hazırlanmadığı',
  'g26-14': 'Korunması gerekli taşınmaz kültür varlığında yer alan işletmenin mahallerinin, yapının niteliğine göre yapılan değerlendirmede uygun bulunmadığı',
  // Evraklar
  'eE-1': 'Tesise ait iş yeri açma ve çalışma ruhsatının denetimde ibraz edilmediği',
  'eE-2': 'Tesise ait vergi levhasının denetimde ibraz edilmediği',
  'eE-3': 'Tesiste ilkyardım sertifikalı personel çalıştırıldığına ilişkin belgenin denetimde ibraz edilmediği',
  'eE-4': 'Tesiste en az iki adet sertifikalı cankurtaran görev yaptığına ilişkin sertifikaların denetimde ibraz edilmediği',
  'eE-5': 'Haşere ile periyodik mücadele yürütüldüğüne ilişkin sözleşme veya faturanın denetimde ibraz edilmediği',
  'eE-6': 'Tesise ait Türkiye Sürdürülebilir Turizm Programı (GSTC) sertifikasının denetimde ibraz edilmediği',
  'eE-7': 'Tesise ait müzik lisans belgesinin denetimde ibraz edilmediği',
  'eE-8': 'Tesise ait UETS kaydının denetimde ibraz edilmediği',
  'eE-9': 'Tesise ait tapu belgesinin denetimde ibraz edilmediği',
  'eE-10': 'Tesise ait son aya ilişkin SGK hizmet dökümünün denetimde ibraz edilmediği',
  'eE-11': 'Asansör, klima, havalandırma gibi tesisatın periyodik bakımlarına ilişkin sözleşme, fatura veya bakımı yapan personelin sertifikalarının denetimde ibraz edilmediği',
  'eE-12': 'Masaj, sağlık, güzellik, çocuk oyun, su sporları ve benzeri ünitelerde çalışan personelin sertifikalarının denetimde ibraz edilmediği',
  'eE-13': 'Personelin işbaşı ve diğer eğitimlerine ilişkin tutanakların denetimde ibraz edilmediği',
  'eE-14': 'İl müdürlüğünce onaylı fiyat tarifesinin denetimde ibraz edilmediği',
  'eE-15': 'Tesise ait kat vaziyet planının denetimde ibraz edilmediği',
  'eE-16': 'Sağlık hizmetine ilişkin doktor veya sağlık kuruluşu ile imzalanan sözleşmenin denetimde ibraz edilmediği',
  'eE-17': 'Turizm katkı payının ödendiğine ilişkin belgenin denetimde ibraz edilmediği',
  'eE-18': 'Gerekli görülen belgelerin denetimde ibraz edilmediği'
};

// Denetçinin notunu "…olduğu / …bulunmadığı" yan cümlesine çevirir.
// Emin olamadığı durumda null döner; rapor o zaman notu ayrı bir cümle olarak yazar.
(function () {
  const V = 'aıoueiöü', KALIN = 'aıou';
  const kucuk = s => s.toLocaleLowerCase('tr');
  const sonUnlu = w => { for (let i = w.length - 1; i >= 0; i--) if (V.includes(kucuk(w[i]))) return kucuk(w[i]); return 'e'; };
  const dar = v => ({ a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' })[v];
  // kök + -DIK eki: yapıl → yapıldığı, ak → aktığı, çalışma → çalışmadığı
  const dik = kok => { const h = dar(sonUnlu(kok)); return kok + (/[fstkçşhp]$/.test(kok) ? 't' : 'd') + h + 'ğ' + h; };
  const olumsuz = kok => kok + (KALIN.includes(sonUnlu(kok)) ? 'ma' : 'me');
  // tamlayan eki: hidrofor → hidroforun, dedektörü → dedektörünün, dolap → dolabın
  function ilgi(w) {
    if (/^[A-ZÇĞİÖŞÜ]{2,}$/.test(w) || /\d/.test(w) || /['’]/.test(w)) return null;
    const lw = kucuk(w);
    if (/([ae]r[ae]k|[ıiuü]p|l[ae]r[dt][ae]|[ns][dt][ae]|[dt][ae]n|l[ae]r[ıi]n[ıi])$/.test(lw) && !/(s[ıiuü]|[ae]rd[ae])$/.test(lw)) return null; // hâl ekli kelime: özne değil
    if (lw === 'su') return w + 'yun';
    const h = dar(sonUnlu(w));
    if (V.includes(kucuk(w.slice(-1)))) return w + 'n' + h + 'n';
    const k = w.length > 3 && /[pçk]$/.test(w) ? w.slice(0, -1) + { p: 'b', ç: 'c', k: 'ğ' }[w.slice(-1)] : w;
    return k + h + 'n';
  }
  function yuklemCevir(son) {
    if (!/m[ae]kt[ae]d[ıi]r$/.test(son)) son = son.replace(/(.{3,})[dt][ıiuü]r$/, '$1');   // eksiktir → eksik
    if (son === 'yok') return 'bulunmadığı';
    if (son === 'var' || son === 'mevcut') return 'bulunduğu';
    let m;
    if ((m = son.match(/^(.+?)m[ae]m[ae]kt[ae]d[ıi]r$/))) return dik(olumsuz(m[1]));      // bulunmamaktadır
    if ((m = son.match(/^(.+?)m[ae]kt[ae]d[ıi]r$/))) return dik(m[1]);                    // bulunmaktadır
    if ((m = son.match(/^(.+?)m[ıiuü]?yor$/)) && m[1].length > 1) return dik(olumsuz(m[1]));  // çalışmıyor, yanmıyor
    if ((m = son.match(/^(.+?)[ıiuü]yor$/)) && m[1].length > 1) return dik(m[1]);          // sızdırıyor, akıyor
    if ((m = son.match(/^(.+?)m[ıiuü]ş$/)) && m[1].length > 1) return dik(m[1]);          // yapılmamış, kırılmış
    if ((m = son.match(/^(.+(?:m[ae]|[ıiuü]l|[ıiuü]n))[dt][ıiuü]$/))) return dik(m[1]);   // yapılmadı, bozuldu
    if (/(yor|ecek|acak|ır|ir|ur|ür|ar|er)$/.test(son) && !/(lı|li|lu|lü|sız|siz|suz|süz|siz)$/.test(son)) return null;
    return son + ' olduğu';                                                                  // arızalı → arızalı olduğu
  }
  window.notCumle = function (not) {
    const t = (not || '').trim().replace(/\s+/g, ' ').replace(/[.!…]+$/, '');
    if (!t || /[.;:!?\n]/.test(t) || t.length > 160) return null;
    const w = t.split(' ');
    if (w.length < 2) return null;
    let son = kucuk(w[w.length - 1]), yuklem, ozneSon = w.length - 2;
    if (son === 'değil' || son === 'değildir') {
      if (w.length < 3) return null;
      yuklem = kucuk(w[w.length - 2]) + ' olmadığı'; ozneSon = w.length - 3;
    } else yuklem = yuklemCevir(son);
    if (!yuklem) return null;
    const ozne = w.slice(0, ozneSon + 1);
    const g = ilgi(ozne[ozne.length - 1]);
    if (!g) return null;
    ozne[ozne.length - 1] = g;
    return ozne.join(' ') + ' ' + yuklem;
  };
})();
