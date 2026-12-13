# 🐝 KOVAN — Robotik & Teknoloji Proje Yönetim Sistemi

[![Canlı Yayın](https://img.shields.io/badge/Canlı%20Yayın-kovan.komutrotasi.com-2563eb?style=for-the-badge&logo=googlechrome&logoColor=white)](https://kovan.komutrotasi.com)
[![Yarışma Odaklı](https://img.shields.io/badge/Yarışmalar-TEKNOFEST%20%7C%20MEB%20Robot%20%7C%20TÜBİTAK-red?style=for-the-badge)](https://kovan.komutrotasi.com)
[![License: MIT](https://img.shields.io/badge/Lisans-MIT-blue.svg?style=for-the-badge)](LICENSE)
[![Platform](https://img.shields.io/badge/Ekosistem-Komut%20Rotası-orange?style=for-the-badge)](https://komutrotasi.com)

> *"Fikirden Koda, Koddan Şampiyonluğa"*

**Kovan**, TEKNOFEST, MEB Robot, TÜBİTAK ve Robokaratay gibi ulusal ve uluslararası teknoloji yarışmalarına hazırlanan öğrenci takımları ve bilişim teknolojileri öğretmenleri için özel olarak tasarlanmış proje yönetim ve takip platformudur. Takım rolleri, haftalık sprint/görev planlaması, malzeme envanteri ve yarışma takvimini tek merkezden koordine eder.

---

## 🌟 Öne Çıkan Özellikler

### 1. 🏆 Yarışma ve Kategori Yönetimi
* **Çoklu Yarışma Desteği:** TEKNOFEST, MEB Uluslararası Robot Yarışması, Robokaratay, Teknosel ve TÜBİTAK 2204 için yarışma ve proje kaydı oluşturma.
* **Kategori & Kurallar:** Çizgi izleyen, mini sumo, insansız hava araçları (İHA), yapay zeka ve serbest kategori için ön tanımlı gereksinim setleri.
* **Kalan Süre Sayacı:** Yarışma başvuru, rapor teslim ve final tarihleri için anlık geri sayım.

### 2. 👥 Takım ve Rol Dağılımı
* **Danışman Öğretmen Paneli:** Takımların genel durumunu, teslim edilen raporları ve sprint hedeflerini denetleme.
* **Takım Kaptanı & Üye Rolleri:** Yazılım, Elektronik/Donanım, Mekanik Tasarım ve Raporlama ekiplerine özel görev atamaları.
* **Ekip İletişimi:** Görev bazlı notlar, sorumluluk alanları ve üye katkı grafikleri.

### 3. 📅 Haftalık Sprint & Görev Panosu
* **Haftalık İlerleme Takibi (`weekly-project-detail.html`):** Hafta hafta planlanmış kilometre taşları (milestones) ve görev tamamlama yüzdeleri.
* **İş Akış Panosu:** "Yapılacak", "Devam Eden", "Test Edilen" ve "Tamamlanan" sütunlarıyla dinamik Kanban görünümü.
* **Detaylı Proje Kartları (`project-detail.html`):** Proje amacı, teknik mimari, kullanılan teknolojiler ve rapor bağlantıları.

### 4. 📦 Malzeme Envanteri & Bütçe Takibi
* **Donanım Envanteri:** Mikrodenetleyiciler (Arduino, ESP32, Raspberry Pi, STM32), sensörler, motor sürücüler ve 3D filament stok takibi.
* **Bütçe & Harcama:** Sponsorluk, okul aile birliği veya takım bütçesi harcama kalemleri.

### 5. ⚙️ Admin ve Veri Yönetimi
* **Malzeme Dolabı** envanter, proje tahsisleri, stok hareketleri, satın alma, kitler ve yarışma çantasını içerir. Ürün fotoğrafları `envanter/` klasöründe malzeme adıyla saklanır. Fotoğraf ayrıntısında kaynak ve model eşleşmesi gösterilir.
* **Veri ve Raporlar** JSON yedekleme, geri yükleme ve yazdırma işlemlerini içerir.
* **Yerel çalışma** tarayıcıdaki `kovan` kaydını kullanır. Yerel envanter dosyası varsa `malzeme_listesi.xlsx` kaynaklı başlangıç envanteri de kullanılabilir.
* **Bulut çalışması** tam sayfa Google girişi sunar ve ortak kayıtları Cloud Firestore’da saklar. Öğrenciler Gmail hesaplarıyla başvurur. Atölye sahibi başvuruları ve ekip erişimini Ayarlar üzerinden yönetir.

---

## 🛠️ Teknoloji Yığını

* **Arayüz:** Modern Semantic HTML5, Vanilla CSS3 (Custom Properties / Design Tokens)
* **Mantık:** Vanilla JavaScript (ES6+), Modüler DOM API
* **Veri:** Yerel sürümde `kovan` tarayıcı kaydı, bulut sürümünde Cloud Firestore ve Firebase Authentication
* **Tipografi:** Google Fonts (Inter)
* **İkonografi:** FontAwesome 6 Free

---

## 🚀 Yerel Geliştirme ve Çalıştırma

```bash
# 1. Depoyu klonlayın
git clone git@github.com:komutrotasi/kovan.git
cd kovan

# 2. Yerel bir HTTP sunucusu ile başlatın
python3 -m http.server 8080
# veya
npx serve .

# 3. Tarayıcınızda açın
http://localhost:8080
```

---

## 📁 Proje Klasör Yapısı

```text
kovan/
├── index.html                     # Ana proje listesi ve genel pano
├── manifest.json                  # PWA uygulama tanımlayıcısı
├── CNAME                          # kovan.komutrotasi.com yönlendirmesi
├── pages/                         # Detaylı alt sayfalar
│   ├── project-detail.html        # Proje teknik detay ve rapor sayfası
│   └── weekly-project-detail.html # Haftalık sprint takip sayfası
├── css/                           # Stiller ve tasarım sistemi
├── js/                            # Uygulama mantığı
│   ├── app.js
│   ├── envanter-gorselleri.js
│   └── data/                      # Kaynak envanter ve yerel veri yönetimi
└── images/                        # Proje logoları ve simgeleri
```

---

## Firebase ile bulut yayını

1. Yerel sürümde güncel kayıtların bulunduğu tarayıcıyı açın. **Veri ve Raporlar → Yedeği indir** ile JSON dosyasını alın.
2. [Firebase Console](https://console.firebase.google.com/) üzerinden Kovan için bir proje ve web uygulaması oluşturun. Authentication bölümünde Google sağlayıcısını etkinleştirin. Firebase Authentication **Authorized domains** listesine test ve canlı alan adlarını ekleyin. Google sağlayıcısının OAuth 2.0 istemcisinde her alan adı için **Authorized redirect URIs** listesine `https://ALAN_ADI/__/auth/handler` adresini ekleyin. Cloud Firestore veritabanını oluşturun. [Firebase yönlendirme kurulumu](https://firebase.google.com/docs/auth/web/redirect-best-practices#proxy-requests)
3. Firebase CLI ile `firebase deploy --only firestore --project PROJE_KIMLIGI` komutunu çalıştırın. Firestore Console’da `kovan/atolye/uyeler/<küçük-harfle-google-hesabı>` belgesine `role` adlı bir metin alanı ve `owner` değerini ekleyin. Üye belgesi için `kovan/atolye` belgesini elle oluşturmayın. İlk veri aktarımı o belgeyi başlatır.
4. Firebase’in web uygulaması ayarlarını JSON olarak kaydedin ve `node bulut-yayini-hazirla.js firebase-web.json` komutunu çalıştırın. Girdi olarak web uygulamasının `apiKey`, `authDomain`, `projectId` ve `appId` alanlarını kullanın. **dist/kovan-bulut** çıktısını önce test adresinde yayınlayın. Cloudflare Pages paketindeki `_worker.js`, Firebase oturum uçlarını yayın alan adından sunar. Başka bir barındırma hizmeti kullanıyorsanız `/__/auth/` ve `/__/firebase/init.json` isteklerini aynı yolla `https://PROJE_KIMLIGI.firebaseapp.com` adresine ters vekille iletin veya Firebase Hosting’in oturum uçlarını kullanın. [Cloudflare Pages Worker kurulumu](https://developers.cloudflare.com/pages/functions/advanced-mode/)
5. Sahip hesabıyla giriş yapın. **Veri ve Raporlar → İlk yedeği buluta aktar** ile güncel JSON yedeğini bir kez aktarın. Envanteri ve proje tahsislerini karşılaştırın. Ekip üyelerine **Ayarlar → Ekip erişimi** bölümünden Google hesabına göre görüntüleme veya yönetici yetkisi verin.

Öğrenciler Gmail ile giriş yaptıktan sonra ad, soyad, sınıf ve şube bilgilerini forma yazar. Doğrulanmış Gmail adresi otomatik eklenir. Atölye sahibi **Sistem Ayarları → Google hesabı → Öğrenci başvuruları** üzerinden ilk projeyi seçebilir ve başvuruyu onaylayabilir. Onay, hesaba **Öğrenci** rolü verir. Sonuçlandırılan form kaydı silinir. Sahip mevcut bir Gmail hesabına **Ekip erişimi** bölümünden doğrudan **Öğrenci** rolü de verebilir.

[Kovan’ın KVKK sayfası](kvkk.html) taslak durumundayken öğrenci başvurusu kapalı kalır. Kovan’ın başvuru bilgileri kesinleştiğinde metni tamamlayın, `kovan-kvkk-durumu` değerini `yayin` yapın ve paketi güncel Firestore kurallarıyla yayımlayın. Sahip hesabından **Öğrenci başvuruları → Başvuruları aç** düğmesine basın.

**Öğrenci Çalışmaları** ekranından öğretmen bir Gmail hesabını projeye atar, proje veya yarışma raporu görevi verir, teslimi onaylar veya geri bildirimle düzeltme ister. Öğrenci **Çalışma Alanım** ekranından atamalarına erişir, ilerleme notunu gönderir ve malzeme veya kit ister. Öğretmen talebi onaylar ve teslim ile iadeyi kaydeder. Stok miktarını etkileyen tahsis ve iade işlemleri **Malzeme Dolabı** üzerinden yürütülür. Yarışma Hazırlığı bölümünde proje takvimi, şartnameler, rapor görevleri ve resmî tarih değişiklikleri görünür.

Test adresinde aynı sekmede Google’a gidiş ve Kovan’a dönüşü, Gmail kaydının onay beklemesini, atölye sahibi onayından sonra ekip erişiminin açılmasını ve çıkışı doğrulayın. Ardından bağımsız paketi Kovan’ın canlı adresine alın. İlk veri aktarımı aynı Firestore projesinde daha önce tamamlandıysa canlı adreste tekrar aktarım yapmayın.

## VS Code ve otomatik yayın

VS Code’da **Görevler: Görev Çalıştır → GitHub’ı Güncelle** görevini açıp commit mesajını girin. Görev `main` dalındaki değişiklikleri denetler, commit oluşturur ve GitHub’a gönderir. İlk envanter dosyası, yerel analizler ve JSON yedekleri bilgisayarınızda kalır.

GitHub Actions, `main` dalına her gönderimde Kovan’ı denetler ve yapılandırma varsa paketi `komutrotasi-kovan` Cloudflare Pages projesine yayımlar. GitHub Actions ayarlarında `KOVAN_FIREBASE_CONFIG` değişkenine Firebase web uygulamasının JSON ayarlarını, `CLOUDFLARE_ACCOUNT_ID` ve `CLOUDFLARE_API_TOKEN` sırlarına Cloudflare yayın bilgilerini ekleyin. Firebase web ayarları eklenene kadar akış yayın paketini örnek ayarlarla sınar. [Cloudflare Pages otomatik yayın kurulumu](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/)

## Resmî yarışma takvimleri

GitHub Actions her gün Türkiye saatiyle 06.17 ve 18.17’de TEKNO-SEL, MEB Robot, TEKNOFEST, Konya RoboFest ve TÜBİTAK 4006’nın resmî kaynaklarını denetlemek üzere zamanlanır. Bu kaynaklarda yeni tarihler veya şartname bağlantıları yayımlandığında Kovan’ın takvimi güncellenir. Bir kaynak geçici olarak erişilemiyorsa son yayımlanan verisi kullanılır. Zamanlanmış çalışmayı beklemeden denetlemek için GitHub’da **Actions → Kovan Cloudflare Yayını → Run workflow** yolunu açın.

Takvim sayfasındaki şartname ve kılavuz düğmeleri, organizatörlerin yayımladığı belgeyi veya kategori sayfasını açar. Atölyenin kendi yarışma kayıtları Firestore’da tutulmaya devam eder.

---

## 🌐 Canlı Yayın ve Bağlantılar

* **Canlı Uygulama:** [kovan.komutrotasi.com](https://kovan.komutrotasi.com)
* **Geliştirici:** [Komut Rotası](https://github.com/komutrotasi)

---

## 📄 Lisans

Bu proje [MIT Lisansı](LICENSE) altında korunmaktadır.
