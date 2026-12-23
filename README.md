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
* **Veri:** Ev bilgisayarında yerel tarayıcı kaydı ve indirilebilir JSON yedeği
* **Tipografi:** Sistem yazı tipleri
* **İkonografi:** FontAwesome 6 Free

---

## Ev bilgisayarında çalışma

Kovan klasöründeki index.html dosyasını aynı tarayıcı ve profilde açın. Yerel yönetici PIN’i ile düzenleme yapın. Tarayıcı verilerini temizlemeden veya profil değiştirmeden önce **Veri ve Raporlar → Yedeği indir** ile tam JSON yedeği alın. **Yedeği geri yükle** mevcut yerel kayıtların yerini alır. Geçiş yedeğini yüklemeden önce mevcut yerel kayıtları ayrıca indirin.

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

## Açık yayın

1. Yerel yönetimde **Sistem Ayarları → Açık yayını hazırla** düğmesine basın. Chrome veya Edge dosya seçici açınca proje kökündeki acik-yayin.json dosyasını seçin.
2. Herkese gösterilecek metni düzenleyip kaydedin. Dosya seçimini desteklemeyen tarayıcılarda indirilen açık yayını proje kökündeki acik-yayin.json üzerine kaydedin. **Boş yayın hazırla** bir sonraki dağıtımda açık metni kaldırır.
3. VS Code’da **Görev Çalıştır → GitHub’ı Güncelle** görevini çalıştırın. Görev açık yayın metnini ve incelenmiş katalogdaki stok miktarı güncellemelerini hazırlar. Kaynak kod değişiklikleri ayrı olarak commit edilir. Tam yedekleri proje dışında ve bulut eşitlemesi kapalı bir konumda saklayın.
4. GitHub Actions, main güncellendiğinde izin verilen dosyalardan statik paketi üretip Cloudflare Pages’e gönderir. HTML ve JSON aynı kaynaktan üretilir. Ziyaretçilerin hesabı veya yazma ekranı yoktur. Android istemcisi /acik-yayin.json adresini okuyabilir.

Resmî takvim kaynakları main gönderiminde ve Türkiye saatiyle 06.17 ve 18.17 için planlanan çalışmada kontrol edilir. Yerel dosyadan açılan panel çevrimiçiyken yayındaki takvimi alır. Envanter ve Stok bölümünde kayıtları yönetin. Veri ve Raporlar → Açık stokları güncelle ile acik-atolye.json dosyasını seçin ve GitHub’ı Güncelle görevini çalıştırın. Kapıdaki **Adım at** bağlantısı eski atölye panelinin salt okunur sürümünü açar. Paneldeki projeler, malzemeler ve kitler acik-atolye.json dosyasından gelir. Paylaşılacak kod metni ilgili projenin codeSnippet alanına yazılır. Özel yedek yayın paketine girmez.

## 🌐 Canlı Yayın ve Bağlantılar

* **Canlı Uygulama:** [kovan.komutrotasi.com](https://kovan.komutrotasi.com)
* **Geliştirici:** [Komut Rotası](https://github.com/komutrotasi)

---

## 📄 Lisans

Bu proje [MIT Lisansı](LICENSE) altında korunmaktadır.
