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
* **Çoklu Yarışma Desteği:** TEKNOFEST, MEB Uluslararası Robot Yarışması, Robokaratay, Teknosel ve TÜBİTAK 2204 araştırma projeleri şablonları.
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
* **Gelişmiş Yönetim Paneli (`admin.html`):** Projeleri, takımları ve görevleri tek tıkla düzenleme, yedekleme ve dışa aktarma (JSON).
* **Şablon Veri Desteği (`ornek.json`):** Hızlı başlangıç için hazır örnek robotik ve yazılım takımı verileri.
* **NEXUS Kimlik Doğrulama:** `NexusAuth` ile merkezi güvenli tekli oturum açma (SSO) entegrasyonu.

---

## 🛠️ Teknoloji Yığını

* **Arayüz:** Modern Semantic HTML5, Vanilla CSS3 (Custom Properties / Design Tokens)
* **Mantık:** Vanilla JavaScript (ES6+), Modüler DOM API
* **Veri:** `localStorage` & Dinamik JSON Veri Şablonları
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
├── admin.html                     # Takım ve proje yönetim paneli
├── manifest.json                  # PWA uygulama tanımlayıcısı
├── CNAME                          # kovan.komutrotasi.com yönlendirmesi
├── ornek.json                     # Başlangıç ve demo proje veri seti
├── pages/                         # Detaylı alt sayfalar
│   ├── project-detail.html        # Proje teknik detay ve rapor sayfası
│   └── weekly-project-detail.html # Haftalık sprint takip sayfası
├── css/                           # Stiller ve tasarım sistemi
├── js/                            # Uygulama ve admin mantığı
│   ├── app.js
│   ├── admin.js
│   └── demo-data.js
└── images/                        # Proje logoları ve simgeleri
```

---

## 🌐 Canlı Yayın ve Bağlantılar

* **Canlı Uygulama:** [kovan.komutrotasi.com](https://kovan.komutrotasi.com)
* **Merkezi Portal:** [nexus.komutrotasi.com](https://nexus.komutrotasi.com)
* **Geliştirici:** [Komut Rotası](https://github.com/komutrotasi)

---

## 📄 Lisans

Bu proje [MIT Lisansı](LICENSE) altında korunmaktadır.
