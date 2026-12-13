# Kovan Yasal Süreçler

## Okul projesinin amacı

Kovan, okulda robotik eğitiminin niteliğini artırmak ve öğrencilere ücretsiz destek olmak için hazırlanmıştır. Öğretmen gözetiminde proje, görev, yarışma ve malzeme çalışmaları takip edilir. Projede ticari faaliyet, satış, reklam ve gelir elde etme amacı bulunmaz. Kullanım okulun seçtiği en fazla **10 ekip hesabıyla** sınırlıdır. Proje sahibinin yönetim hesabı kontenjan dışında tutulur. Öğrenci, ekip üyesi ve ek yönetici rolleri aynı kontenjanı kullanır.

Bu kapsam, veri miktarını ve erişebilecek kişi sayısını azaltmaya yarar. Veri sorumlusu, ücretsiz oluşu veya hesabın kime ait olduğu üzerinden belirlenmez. İşlemenin amaç ve vasıtalarını belirleyen kişi veya kurum belirlenir. Sicil yükümlülüğü de bu kişi veya kurum düzeyinde değerlendirilir. [Veri sorumlusunun tespiti](https://www.kvkk.gov.tr/Icerik/6874/2020-71) · [VERBİS bilgileri](https://www.kvkk.gov.tr/Icerik/4117/Veri-Sorumlulari-Sicili-Hakkinda-Bilgilendirme)

## Yapılan değişiklikler ve ölçülülük gerekçeleri

| Değişiklik | Gerekçe |
| --- | --- |
| Açık öğrenci kayıt formu ve buna ait Firestore yazma izni kaldırıldı. | Okul üyeleri önceden seçiyor. Doğrudan hesap tanımlama, açık formun topladığı ad-soyad ve sınıf-şube bilgisine duyulan ihtiyacı ortadan kaldırır. Önceki başvurular, varsa imha değerlendirmesi için yetkili kişiye açık kalır. |
| Firestore, 10 hesabı ve okul onayı durumunu sunucu tarafında denetler. | Birden fazla cihazdan aynı anda üye eklense de tek ekip listesi kullanılır. Önceki erişim kayıtları otomatik olarak yeni ekibe alınmaz. |
| Giriş öncesi bilgilendirme ve kurum onayı. | Kullanıcı Google’a yönlendirilmeden önce işlemin amacı gösterilir. Öğrenci erişimi, metin onaylanıp yayımlandığında ve yetkili kurumun Firestore ayarı etkinleştirildiğinde açılabilir. |
| Ekip içi kısa ad. | Yeni bulut öğrenci kartı sınıf-şube bilgisi olmadan tutulur. Eğitim görevini ayırt etmek için takma ad ve gerekiyorsa takımdaki sorumluluk yeterlidir. |
| Görev ve proje erişimi atamaya bağlı. | Öğrenci yalnızca atandığı proje ve kendi çalışmasıyla ilgili kayıtlara erişir. Yetkili öğretmenler, görev ve iade işlemlerini yürütmek için gerekli kayıtları görür. |
| Hesaba bağlı kayıtların indirilmesi ve silinmesi. | Sahip rolü belirli bir e-posta ile bağlantılı erişim kaydı, eski başvuru, atama, görev ve talep kayıtlarını işleyebilir. Silme önce erişimi keser, sonra kayıtları temizler. İşlem tamamlanana kadar yeniden erişim verilmesi engellenir. Tamamlanan işlem rastgele numara ve zaman bilgisiyle kayıt altına alınır. |
| Yerel yazı tipleri ve sınırlı yedek erişimi. | Haricî font istekleri kaldırıldı. Genel JSON yedeğini bulutta sahip rolü indirebilir. İndirme öncesinde kurumsal güvenli saklama hatırlatılır. Yayına eklenen noindex başlığı arama motoru görünürlüğünü azaltır. Veri erişimi ayrıca Firestore ile denetlenir. |

Kovan’daki ölçülülük değerlendirmesi, her alanın somut bir robotik çalışma amacına hizmet etmesine dayanır. Kimlik numarası, doğum tarihi, adres, veli telefonu, öğrenci fotoğrafı, sağlık verisi, konum takibi, reklam ölçümü ve davranış profili ekip çalışmasının kapsamı dışındadır. Serbest metin alanlarına çalışma dışı kişisel bilgi yazılmaması girişte ve aydınlatma sayfasında açıklanır. [Temel ilkeler ve veri minimizasyonu](https://www.kvkk.gov.tr/Icerik/5413/Islenme-Amacinin-Gerektirdiginden-Fazla-Kisisel-Veri-Islenmesi-Aktarilmasi-Veri-Minimizasyonu-Ilkesine-Aykirilik-) · [Çocuklara uygun bilgilendirme](https://kvkk.gov.tr/SharedFolderServer/CMSFiles/35b708d7-449d-417d-87cb-d52f46dd570f.pdf#page=8)

## Kayıtlar ve saklama kararları

| Kayıt | Amaç ve izlenecek işlem |
| --- | --- |
| E-posta, hesap kimliği, doğrulama ve oturum bilgisi | Kimliği ve erişimi doğrulamak için kullanılır. Üyelik bitince erişim kesilir. Firebase Authentication kullanıcı kaydı ve sağlayıcı günlükleri ayrı olarak incelenir. |
| Ekip içi ad, rol, proje ve görev ataması | Çalışmayı doğru kişiye bağlar. Ayrı öğrenci kartları ve eski görevlerdeki kişi adları kurumun dönem sonu taramasına alınır. |
| Görev notları, öğretmen geri bildirimi ve malzeme talepleri | Eğitim çalışmasının ve teslim/iadenin tamamlanmasını sağlar. Açık görev veya iade için gerekli süre kurumca belgelenir. İşleme şartları sona erdiğinde imha uygulanır. |
| Eski başvurular | Daha önce alınmış kayıtlar varsa erişim için gerekli olup olmadığı kontrol edilir. Kovan’ın hesaba bağlı imhası bu kayıtları da kapsar. |
| Yedekler ve kişisel veri başvuru dosyaları | Kurtarma veya hak başvurusunu sonuçlandırmak için kurumun kontrollü, şifreli ortamında tutulur. Yetkili kişiler ve imha tarihi belirlenir. |
| Silme işlem numarası ve zamanı | İmhanın izlenmesini sağlar. Kurum, numarayı kendi imha dosyasında kaydeder. Yönetmeliğin imha işlem kayıtları için öngördüğü en az üç yıllık saklama süresi göz önünde bulundurulur. |

**Kapsam kararları.** Bağlayıcı saklama sürelerini atölye yazılımı belirlemez. Kurum, okulun tabi olduğu saklama yükümlülüklerine ve her kaydın işleme amacına göre süre belirler. Otomatik süreli imha bu yazılı kararın ardından planlanabilir. Kovan’daki silme, Firebase Authentication hesabı, önceden indirilmiş yedekler, bağımsız öğrenci kartları ve genel proje metinlerinde geçen kişi bilgileri için ayrı kontrol gerektirir. Mevcut kayıtlar hakkında toplu silme kararı, saklama gerekçesi incelendikten sonra kurumca verilir. [Silme ve imha yönetmeliği](https://www.kvkk.gov.tr/Icerik/5441/KISISEL-VERILERIN-SILINMESI-YOK-EDILMESI-VEYA-ANONIM-HALE-GETIRILMESI-HAKKINDA-YONETMELIK)

## Kurumun tamamlayacağı işlemler

1. **Veri sorumlusu ve ilgili kişi başvuruları.** Resmî kimliği, okul adına kullanım yetkisini, başvuru yöntemini, sorumlu birimi ve öğrencinin yaşı ile yasal temsilci iletişimini belirle. İlgili kişi başvurularını doğrulama, kaydetme, düzeltme veya silme ve en geç 30 günde cevaplama sürecini görevlendir. [İlgili kişi başvuruları](https://www.kvkk.gov.tr/Icerik/9024/ilgili-kisilerin-basvurularina-verilecek-cevabin-bildirim-usulune-iliskin-kamuoyu-duyurusu)
2. **Hukuki sebep ve metin.** Giriş, görev takibi, malzeme işlemleri ve imha için işleme amaçlarını ve hukuki sebepleri yazılı belirle. Aydınlatmayı öğrenci için anlaşılır biçimde sun. Açık rızaya dayanan işlem varsa rızayı ayrı ele al. Okulun kararı ve resmî kanal hazır olunca aydınlatma sayfasını kesinleştir. [Aydınlatma Tebliği](https://www.kvkk.gov.tr/Icerik/4132/aydinlatma-yukumlulugunun-yerine-getirilmesinde-uyulacak-usul-ve-esaslar-hakkinda-teblig) · [Kurulun 2026/347 sayılı ilke kararı](https://www.kvkk.gov.tr/Icerik/8710/veri-sorumlulari-tarafindan-acik-riza-ve-aydinlatma-metinlerinin-ayri-ayri-duzenlenmesi-gerektigi-hakkinda-kisisel-verileri-koruma-kurulunun-18-02-2026-tarihli-ve-2026-347-sayili-ilke-kararina-iliskin-kamuoyu-duyurusu)
3. **Yurt dışı aktarımı.** Firebase Authentication ABD’de çalışır. Firestore Frankfurt’tadır. Cloudflare sayfaları sunar ve oturum isteklerini iletir. Düzenli aktarım için ilgili tarafları, veri kategorilerini, amaçları, konumları ve Kanun’un 9. maddesine göre uygulanabilir koşulu belgeye bağla. Standart sözleşme yolu seçilirse imzalar tamamlandıktan sonra beş iş günü içinde Kuruma bildirilir. Uygun aktarım koşulu sağlanamazsa kurum kendi denetimindeki barındırma ve kimlik doğrulama seçeneklerini değerlendirir. Sözleşme imzası ve resmî bildirim yetkili kişiye aittir. [Firebase veri konumları](https://firebase.google.com/support/privacy) · [Cloudflare veri işleme eki](https://www.cloudflare.com/cloudflare-customer-dpa/) · [KVKK yurt dışı aktarım](https://www.kvkk.gov.tr/Icerik/2053/Yurtdisina-Aktarim) · [Standart sözleşme bildirimi](https://www.kvkk.gov.tr/Icerik/8170/Yurt-Disina-Kisisel-Veri-Aktariminda-Kullanilacak-Standart-Sozlesmelerde-Dikkat-Edilmesi-Gereken-Hususlara-Iliskin-Kamuoyu-Duyurusu)
4. **Sicil, güvenlik ve kayıt yönetimi.** Uygulanabilir VERBİS yükümlülüğünü veya istisnayı belirle. Yönetici hesaplarında güçlü kimlik doğrulama ve düzenli yetki gözden geçirmesi uygula. İhlalde sorumlu kişiyi ve bildirim yolunu belirle. Bildirim koşulları doğduğunda Kurula öğrenmeden itibaren en geç 72 saat içinde bilgi verilir. [Veri güvenliği](https://www.kvkk.gov.tr/Icerik/2040/Veri-Guvenligine-Iliskin-Yukumlulukler) · [İhlal bildirimi](https://www.kvkk.gov.tr/Icerik/5362/Veri-Ihlali-Bildirimi)

## Açılış ve dönem sonu

- Önce örnek hesaplarla Google oturumu, proje erişimi, 10 hesap sınırı ve silme akışını doğrula. Firebase Authentication kullanıcı oluşturma kısıtını kontrol et. Yetkili araçla önceden hazırlanmış test hesabının Google oturumuyla bağlandığını sınamadan gerçek öğrenci daveti gönderme. [Firebase hesap yönetimi](https://firebase.google.com/docs/auth/users)
- Kurum kararı ve resmî metin tamamlanınca [Kovan bilgilendirmesindeki](kvkk.html) durumu **yayin** olarak güncelle. Yetkili Firebase yöneticisi **kovan/atolye/ogrenciAyarlar/okul** belgesine boolean **enabled: true** alanını ekler. İki koşul birlikte sağlandığında sahip, seçilmiş hesapları **Sistem Ayarları → Google hesabı → Okul ekibi erişimi** bölümünden tanımlar.
- Öğrenci ayrıldığında erişimi kes. Kurumun onayladığı tarihte **Kişisel veri işlemleri** bölümünden hesaba bağlı Kovan kayıtlarını işleme al ve silme işlem numarasını kurum dosyasına kaydet. Firebase hesabı, ayrı öğrenci kartı, serbest metinler ve yedekler için ilgili kayıtları ayrıca kontrol et.
