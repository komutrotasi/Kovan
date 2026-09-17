/**
 * AtölyePro - Robotik & Teknoloji Yarışmaları Hazır Örnek Veri Seti (Demo Data)
 * MEB Robot, TEKNOFEST, Robokaratay ve Teknosel 6 Adet Canlı Proje
 */

const INITIAL_DEMO_DATA = {
  // 🏆 YARIŞMALAR
  competitions: [
    {
      id: "comp-1",
      title: "MEB Robot Yarışması 2026",
      organizer: "Milli Eğitim Bakanlığı",
      date: "2026-05-15",
      reportDeadline: "2026-04-10",
      location: "Eskişehir Fuar Merkezi",
      categories: ["Hızlı Çizgi İzleyen", "Endüstriyel Robot Kol", "Mini Sumo", "Labirent Çözen"],
      checklist: [
        { id: "c1", text: "Şartname ve Kural Kitapçığı Okundu", date: "2026-03-01", done: true },
        { id: "c2", text: "Ön Başvuru Formu Dolduruldu", date: "2026-03-15", done: true },
        { id: "c3", text: "Ön Tasarım Raporu (ÖTR) Yüklendi", date: "2026-04-10", done: true },
        { id: "c4", text: "Robot Saha Test Videosu Çekildi", date: "2026-04-25", done: false },
        { id: "c5", text: "Final Listesi & Yol Bildirimi Yapıldı", date: "2026-05-05", done: false }
      ]
    },
    {
      id: "comp-2",
      title: "TEKNOFEST Havacılık & Uzay 2026",
      organizer: "T3 Vakfı & Sanayi Bakanlığı",
      date: "2026-09-20",
      reportDeadline: "2026-05-01",
      location: "İstanbul Atatürk Havalimanı",
      categories: ["İHA Projesi", "Akıllı Ulaşım", "İnsanlık Yararına Teknoloji", "Biyoteknoloji"],
      checklist: [
        { id: "c1", text: "Takım Kaydı & Üye Onayları", date: "2026-02-15", done: true },
        { id: "c2", text: "Ön Tasarım Raporu (ÖTR)", date: "2026-03-30", done: true },
        { id: "c3", text: "Detaylı Tasarım Raporu (DTR)", date: "2026-05-01", done: false },
        { id: "c4", text: "Uçuş Testi & Otonom Uçuş Kaydı", date: "2026-06-15", done: false }
      ]
    },
    {
      id: "comp-3",
      title: "Robokaratay Robot Yarışması 2026",
      organizer: "Karatay Belediyesi & İl Milli Eğitim",
      date: "2026-04-28",
      reportDeadline: "2026-04-05",
      location: "Konya Karatay Spor Kongre Merkezi",
      categories: ["Çizgi İzleyen", "Stratejik Mini Sumo", "Çöp Toplayan Robot"],
      checklist: [
        { id: "c1", text: "Kayıt Formu Gönderildi", date: "2026-03-20", done: true },
        { id: "c2", text: "Robot Ebat & Ağırlık Kontrolü Yapıldı", date: "2026-04-05", done: true },
        { id: "c3", text: "Parkur Simülasyon Testleri", date: "2026-04-18", done: true }
      ]
    },
    {
      id: "comp-4",
      title: "Teknosel Teknoloji Festivali 2026",
      organizer: "Selçuklu İlçe Milli Eğitim Müdürlüğü",
      date: "2026-06-02",
      reportDeadline: "2026-05-10",
      location: "Selçuklu Kongre Merkezi",
      categories: ["Yazılım & Yapay Zeka", "Serbest Proje", "Akıllı Ev/Okul Sistemleri"],
      checklist: [
        { id: "c1", text: "Proje Özeti & Afiş Tasarımı", date: "2026-04-15", done: true },
        { id: "c2", text: "Çalışır Prototip Demosu", date: "2026-05-10", done: false },
        { id: "c3", text: "Jüri Sunumu Hazırlığı", date: "2026-05-25", done: false }
      ]
    },
    {
      id: "comp-5",
      title: "Yapay Zeka FİL Yarışması 2026",
      organizer: "MEB & TÜBİTAK YZ Proje Grubu",
      date: "2026-06-10",
      reportDeadline: "2026-05-20",
      location: "Ankara ATO Congresium",
      categories: ["Görüntü İşleme", "Doğal Dil İşleme", "Teachable Machine & mBlock"],
      checklist: [
        { id: "c1", text: "Hafta 1: YZ Etiği & Proje Konusu Seçimi", date: "2026-03-05", done: true },
        { id: "c2", text: "Hafta 2: Veri Seti Toplama & Etiketleme", date: "2026-03-19", done: true },
        { id: "c3", text: "Hafta 3: Teachable Machine Model Eğitimi", date: "2026-04-02", done: true },
        { id: "c4", text: "Hafta 4: mBlock YZ Eklentisi Entegrasyonu", date: "2026-04-16", done: false },
        { id: "c5", text: "Hafta 5: Prototip Testleri & Hata Ayıklama", date: "2026-04-30", done: false },
        { id: "c6", text: "Hafta 6: Final Sunumu & Video Teslimi", date: "2026-05-20", done: false }
      ]
    },
    {
      id: "comp-6",
      title: "mBlock Ulusal Kodlama Yarışması 2026",
      organizer: "Türkiye Kodlama Hareketi & Makeblock",
      date: "2026-05-25",
      reportDeadline: "2026-05-05",
      location: "Online / Final İstanbul",
      categories: ["Blok Kodlama", "Akıllı Yaşam Projeleri", "Oyun Tasarımı"],
      checklist: [
        { id: "c1", text: "Hafta 1: Algoritma & Akış Şeması Tasarımı", date: "2026-03-10", done: true },
        { id: "c2", text: "Hafta 2: Kukla Çizimleri & Dekor Kodları", date: "2026-03-24", done: true },
        { id: "c3", text: "Hafta 3: Donanım & Sensör Bağlantıları", date: "2026-04-07", done: false },
        { id: "c4", text: "Hafta 4: Proje Tanıtım Afişi & Video Kaydı", date: "2026-04-21", done: false },
        { id: "c5", text: "Hafta 5: mBlock Dosyası (.sb3) Teslimi", date: "2026-05-05", done: false }
      ]
    }
  ],

  // 🚀 RASTGELE 6 ADET PROJE
  projects: typeof EXTENDED_PROJECTS_DATA !== 'undefined' ? EXTENDED_PROJECTS_DATA : [
    {
      id: "proj-101",
      title: "Şimşek-02 Hızlı Çizgi İzleyen",
      competitionId: "comp-1",
      category: "Hızlı Çizgi İzleyen",
      status: "testing",
      captain: "Öğr. Ahmet Yılmaz",
      advisor: "Bilgisayar Öğretmeni",
      assignedStudents: ["stud-1", "stud-2"],
      assignedComponents: [
        { name: "STM32F401 BlackPill", qty: 1 },
        { name: "QTR-8A Çizgi Sensörü", qty: 1 },
        { name: "Coreless 1020 Motor", qty: 2 }
      ],
      description: "STM32 tabanlı yüksek hızlı PID algoritmalı yeni nesil çizgi izleyen robot projesi.",
      progress: 85
    },
    {
      id: "proj-102",
      title: "Karasaban Otonom Zirai İHA",
      competitionId: "comp-2",
      category: "İHA Projesi",
      status: "building",
      captain: "Zeynep Kaya",
      advisor: "Bilgisayar Öğretmeni",
      assignedStudents: ["stud-3", "stud-4", "stud-5"],
      assignedComponents: [
        { name: "Pixhawk 2.4.8 Uçuş Kartı", qty: 1 },
        { name: "2212 920KV Fırçasız Motor", qty: 4 },
        { name: "Raspberry Pi 4 4GB", qty: 1 }
      ],
      description: "Tarım arazilerinde otonom rekolte ve hastalık tespiti yapan döner kanatlı İHA.",
      progress: 65
    },
    {
      id: "proj-103",
      title: "Poyraz-01 Stratejik Mini Sumo",
      competitionId: "comp-3",
      category: "Stratejik Mini Sumo",
      status: "coding",
      captain: "Efe Demir",
      advisor: "Bilgisayar Öğretmeni",
      assignedStudents: ["stud-6", "stud-7"],
      assignedComponents: [
        { name: "Arduino Nano V3", qty: 1 },
        { name: "MZ80 Kızılötesi Sensör", qty: 3 },
        { name: "JS-01 Kontrat Sensörü", qty: 2 }
      ],
      description: "Rakip konumuna göre anlık manevra yapabilen yüksek torklu mini sumo robotu.",
      progress: 75
    },
    {
      id: "proj-104",
      title: "Akıllı Geri Dönüşüm & AI Atık Ayıklama",
      competitionId: "comp-4",
      category: "Yazılım & Yapay Zeka",
      status: "building",
      captain: "Zeynep Kaya",
      advisor: "Bilgisayar Öğretmeni",
      assignedStudents: ["stud-3", "stud-8"],
      assignedComponents: [
        { name: "Nvidia Jetson Nano 4GB", qty: 1 },
        { name: "USB Geniş Açı Kamera", qty: 1 },
        { name: "MG996R Servo Motor", qty: 3 }
      ],
      description: "Kamera görüntüsü üzerinden evsel atıkları (Plastik, Cam, Kağıt) ayıran yapay zeka otomasyonu.",
      progress: 50
    },
    {
      id: "proj-105",
      title: "Atlas 4-Eksen Hassas Robot Kol",
      competitionId: "comp-1",
      category: "Endüstriyel Robot Kol",
      status: "design",
      captain: "Ahmet Yılmaz",
      advisor: "Bilgisayar Öğretmeni",
      assignedStudents: ["stud-1", "stud-5"],
      assignedComponents: [
        { name: "Nema 17 Step Motor", qty: 4 },
        { name: "A4988 Step Sürücü", qty: 4 },
        { name: "RAMPS 1.4 Kartı", qty: 1 }
      ],
      description: "Ters kinematik hesaplamalı ürün taşıma ve hassas dizilim yapan endüstriyel robot kolu.",
      progress: 40
    },
    {
      id: "proj-106",
      title: "Engelsiz Yaşam & Göz Takip Asistanı",
      competitionId: "comp-4",
      category: "Akıllı Ev/Okul Sistemleri",
      status: "ready",
      captain: "Mustafa Çelik",
      advisor: "Bilgisayar Öğretmeni",
      assignedStudents: ["stud-8", "stud-4"],
      assignedComponents: [
        { name: "Raspberry Pi 4 8GB", qty: 1 },
        { name: "Göz Takip Kamera Modülü", qty: 1 },
        { name: "4'lü Akıllı Röle", qty: 1 }
      ],
      description: "Bedensel engelli bireyler için göz hareketleri ile ev cihazlarını yöneten asistif teknoloji.",
      progress: 100
    },
    {
      id: "proj-107",
      title: "Yapay Zeka FİL - Akıllı Atık Ayrıştırma Projesi",
      projectType: "weekly",
      competitionId: "comp-5",
      category: "Yapay Zeka FİL (Süreç Takip)",
      status: "building",
      captain: "Zeynep Kaya",
      advisor: "Bilgisayar Öğretmeni",
      assignedStudents: ["stud-3", "stud-8"],
      assignedComponents: [
        { name: "Teachable Machine Model", qty: 1 },
        { name: "mBlock YZ Eklentisi", qty: 1 },
        { name: "USB Kamera", qty: 1 }
      ],
      description: "8 Haftalık müfredat takipli Yapay Zeka FİL yarışması projesi. Teachable Machine ve mBlock ile görüntü işleme.",
      progress: 38
    },
    {
      id: "proj-108",
      title: "mBlock - Akıllı Trafik Işığı & Yaya Otomasyonu",
      projectType: "weekly",
      competitionId: "comp-6",
      category: "mBlock Kodlama (Süreç Takip)",
      status: "coding",
      captain: "Ahmet Yılmaz",
      advisor: "Bilgisayar Öğretmeni",
      assignedStudents: ["stud-1", "stud-2"],
      assignedComponents: [
        { name: "mBlock Blok Kod (.sb3)", qty: 1 },
        { name: "Ultrasonik Mesafe Sensörü", qty: 2 }
      ],
      description: "5 Haftalık takip programına sahip mBlock blok kodlama ve akıllı şehir trafik otomasyon projesi.",
      progress: 40
    }
  ],

  // 📋 GÖREV PANOSU (KANBAN)
  tasks: [
    {
      id: "task-101",
      projectId: "proj-101",
      title: "PID Algoritması Katkı Değerlerinin Saha Ayarı",
      discipline: "software",
      status: "doing",
      priority: "acil",
      assignedTo: "Öğr. Ahmet Yılmaz",
      dueDate: "2026-04-12"
    },
    {
      id: "task-102",
      projectId: "proj-102",
      title: "Jetson Nano Görüntü İşleme Model Eğitimi",
      discipline: "software",
      status: "testing",
      priority: "yuksek",
      assignedTo: "Zeynep Kaya",
      dueDate: "2026-04-15"
    },
    {
      id: "task-103",
      projectId: "proj-103",
      title: "Mini Sumo Şasesi ve Ağırlık Kalibrasyonu",
      discipline: "mechanic",
      status: "doing",
      priority: "yuksek",
      assignedTo: "Efe Demir",
      dueDate: "2026-04-20"
    },
    {
      id: "task-104",
      projectId: "proj-105",
      title: "Robot Kol Ters Kinematik Simülasyonu",
      discipline: "software",
      status: "todo",
      priority: "orta",
      assignedTo: "Ahmet Yılmaz",
      dueDate: "2026-04-25"
    }
  ],

  // 📦 ATÖLYE ENVANTERİ
  inventory: [
    { id: "inv-1", name: "STM32F401 BlackPill Geliştirme Kartı", category: "Kontrol Kartı", totalStock: 8, usedStock: 3, unit: "Adet", location: "Çekmece A1" },
    { id: "inv-2", name: "Arduino Nano V3 (CH340)", category: "Kontrol Kartı", totalStock: 15, usedStock: 6, unit: "Adet", location: "Çekmece A2" },
    { id: "inv-3", name: "Pixhawk 2.4.8 Otonom Uçuş Kontrol Kartı", category: "Kontrol Kartı", totalStock: 2, usedStock: 1, unit: "Adet", location: "Özel İHA Kutusu" },
    { id: "inv-4", name: "Nvidia Jetson Nano 4GB", category: "Kontrol Kartı", totalStock: 2, usedStock: 1, unit: "Adet", location: "Çekmece J1 - Yapay Zeka" }
  ],

  // 👥 ÖĞRENCİ & TAKIM LİSTESİ
  students: [
    { id: "stud-1", fullName: "Ahmet Yılmaz", grade: "11-B Bilişim", role: "Yazılım & Algoritma Sorumlusu", skills: ["C++", "STM32", "PID"], projectsCount: 2 },
    { id: "stud-2", fullName: "Mehmet Can", grade: "12-A Otomasyon", role: "Mekanik & 3D Tasarım", skills: ["SolidWorks", "3D Baskı"], projectsCount: 2 },
    { id: "stud-3", fullName: "Zeynep Kaya", grade: "11-C Fen", role: "Takım Kaptanı / Görüntü İşleme", skills: ["Python", "OpenCV", "ROS"], projectsCount: 2 },
    { id: "stud-4", fullName: "Ayşe Tekin", grade: "10-B", role: "Rapor & Sunum Koordinatörü", skills: ["LaTeX", "Canva"], projectsCount: 2 },
    { id: "stud-5", fullName: "Burak Şahin", grade: "11-A", role: "Aviyonik & Elektronik", skills: ["Pixhawk", "Telemetri"], projectsCount: 2 },
    { id: "stud-6", fullName: "Efe Demir", grade: "8-D", role: "Robotik Kodlama Ekip Lideri", skills: ["Arduino", "Sensör"], projectsCount: 2 },
    { id: "stud-7", fullName: "Elif Yıldız", grade: "7-A", role: "Mekanik Montaj & Test", skills: ["Tinkercad", "Montaj"], projectsCount: 2 },
    { id: "stud-8", fullName: "Mustafa Çelik", grade: "12-C Elektrik", role: "IoT & Donanım Geliştirici", skills: ["ESP32", "Flutter"], projectsCount: 2 }
  ],

  // 🤖 HATA ÇÖZÜCÜ & PID REHBERİ
  troubleshootList: [
    { id: 'tr-1', title: 'Robot Çizgiden Aniden Çıkıyor veya Sallanıyor', category: '💻 PID & Yazılım', severity: 'Kritik', solution: 'PID Kp katsayısını %20 düşürün. Kd (Türev) katsayısını 0.2 artırarak frenleme sönümlemesini güçlendirin. Sensör yüksekliğinin pistten 3-5mm arasında olduğunu doğrulayın.' },
    { id: 'tr-2', title: 'Motorlar Güç Kesiyor / Arduino Reset Atıyor', category: '⚡ Elektronik & Güç', severity: 'Kritik', solution: 'LiPo batarya voltajını multimetre ile ölçün. 2S LiPo için 7.4V altı voltaj çökmesine neden olur. Motor sürücüsüne diyot ve 100uF kondansatör ekleyin.' },
    { id: 'tr-3', title: 'QTR Sensör Okumaları Yanlış / Eşik Sıfırlanıyor', category: '📡 Sensörler', severity: 'Orta', solution: 'QTR sensör kalibrasyonunu robotu beyaz ve siyah zemin üzerinde manuel sağa-sola gezdirerek tekrarlayın. Ortam ışığı değiştiyse dahili eşik değerlerini güncelleyin.' },
    { id: 'tr-4', title: 'Robot Düz Çizgide Sağa/Sola Çekiyor', category: '⚙️ Mekanik & Şasi', severity: 'Orta', solution: 'Sol ve sağ motor tekerlek çaplarını dijital kumpas ile ölçün. Ağırlık merkezinin şasi ortasında olduğunu ve silikon tekerleklerin temiz olduğunu kontrol edin.' },
    { id: 'tr-5', title: 'HC-05 Bluetooth / Telemetri Bağlantısı Kopuyor', category: '📶 Haberleşme', severity: 'Düşük', solution: 'Bluetooth baud rate oranının (9600 / 38400 / 115200) kod ile aynı olduğunu kontrol edin. TX/RX pinlerinin çapraz (TX->RX, RX->TX) bağlı olduğunu teyit edin.' },
    { id: 'tr-6', title: 'LiPo Batarya Hücre Voltaj Dengesizliği (Cell Imbalance)', category: '⚡ Elektronik & Güç', severity: 'Kritik', solution: 'LiPo bataryayı asla normal şarj etmeyin, daima "LiPo Balance Charge" modunu kullanın. Hücre voltajı 3.3V altına düşmüşse kullanımı derhal durdurun.' }
  ],

  // 📝 İHTİYAÇ & SATIN ALMA LİSTESİ
  purchaseList: [
    { id: 'pur-1', name: 'QTR-8A Çizgi Sensör Kartı', category: 'Sensör', qty: 2, unitPrice: 350, priority: 'Acil', projectId: 'proj-101', projectTitle: 'Şimşek-02 Hızlı Çizgi İzleyen', bought: false },
    { id: 'pur-2', name: 'N20 Redüktörlü 6V 1000 RPM Motor', category: 'Motor & Sürücü', qty: 4, unitPrice: 220, priority: 'Acil', projectId: 'proj-101', projectTitle: 'Şimşek-02 Hızlı Çizgi İzleyen', bought: false },
    { id: 'pur-3', name: '3S 11.1V 2200mAh LiPo Batarya (60C)', category: 'Batarya & Güç', qty: 2, unitPrice: 650, priority: 'Normal', projectId: 'proj-102', projectTitle: 'Karasaban Otonom Zirai İHA', bought: false },
    { id: 'pur-4', name: 'PLA+ Filament 1.75mm Siyah 1Kg', category: 'Filament & 3D', qty: 3, unitPrice: 450, priority: 'Normal', projectId: '', projectTitle: 'Atölye Genel', bought: false },
    { id: 'pur-5', name: 'Nvidia Jetson Nano 4GB Yapay Zeka Kartı', category: 'Mikrodenetleyici', qty: 1, unitPrice: 4800, priority: 'Acil', projectId: 'proj-104', projectTitle: 'Akıllı Geri Dönüşüm & AI Atık Ayıklama', bought: false },
    { id: 'pur-6', name: 'Pixhawk 2.4.8 Uçuş Kontrol Kartı Kit', category: 'Kontrol Kartı', qty: 1, unitPrice: 2450, priority: 'Acil', projectId: 'proj-102', projectTitle: 'Karasaban Otonom Zirai İHA', bought: false },
    { id: 'pur-7', name: 'TB6612FNG Çift Motor Sürücü Kartı', category: 'Motor & Sürücü', qty: 3, unitPrice: 180, priority: 'Normal', projectId: 'proj-103', projectTitle: 'Poyraz-01 Stratejik Mini Sumo', bought: false },
    { id: 'pur-8', name: 'eSUN PETG Filament 1.75mm Turuncu 1Kg', category: 'Filament & 3D', qty: 2, unitPrice: 520, priority: 'Normal', projectId: 'proj-105', projectTitle: 'Atlas 4-Eksen Hassas Robot Kol', bought: true },
    { id: 'pur-9', name: 'HC-05 Bluetooth Telemetri Modülü', category: 'Haberleşme', qty: 4, unitPrice: 120, priority: 'Normal', projectId: 'proj-106', projectTitle: 'Engelsiz Yaşam & Göz Takip Asistanı', bought: true },
    { id: 'pur-10', name: '12V 2A LiPo Balanslı Şarj Cihazı (IMAX B6)', category: 'Batarya & Güç', qty: 1, unitPrice: 890, priority: 'Acil', projectId: '', projectTitle: 'Atölye Genel', bought: false }
  ],

  // ⏱️ ÖRNEK SAHA TESTLERİ & PİST DERECE KAYITLARI
  testRuns: [
    {
      id: "test-101",
      projectId: "proj-101",
      testName: "MEB Hızlı Çizgi Parkuru Tam Tur",
      status: "Başarılı",
      bestLap: "00:11.42",
      laps: ["00:12.80", "00:11.95", "00:11.42"],
      pilot: "Ahmet Yılmaz",
      date: "2026-04-10",
      notes: "Kp=14.2, Kd=2.4. Sensör yüksekliği 3.5mm ayarlandı. Robot çizgiyi kaçırmadan turu rekor sürede tamamladı."
    },
    {
      id: "test-102",
      projectId: "proj-103",
      testName: "Robokaratay Dohyo Çevre Manevra Testi",
      status: "Başarılı",
      bestLap: "00:14.85",
      laps: ["00:16.10", "00:14.85"],
      pilot: "Efe Demir",
      date: "2026-04-08",
      notes: "Silikon tekerleklerin tutuşu mükemmel. MZ80 sensörleri rakip taklidini 0.15 saniyede algılayıp torku aktardı."
    },
    {
      id: "test-103",
      projectId: "proj-105",
      testName: "Atlas 4-Eksen Malzeme Ayıklama Döngüsü",
      status: "Başarılı",
      bestLap: "00:18.20",
      laps: ["00:19.40", "00:18.20"],
      pilot: "Ahmet Yılmaz",
      date: "2026-04-05",
      notes: "Ters kinematik kodunda gecikme 20ms düşürüldü. Parça taşıma döngü süresi 18.2 saniyeye indirildi."
    },
    {
      id: "test-104",
      projectId: "proj-102",
      testName: "Otonom Rota & GPS Tutuşu Testi",
      status: "Başarılı",
      bestLap: "00:24.10",
      laps: ["00:24.10"],
      pilot: "Zeynep Kaya",
      date: "2026-04-02",
      notes: "Pixhawk loiter modunda rüzgara karşı stabil durdu. Otonom iniş sapması 15cm."
    }
  ],

  // 🎒 YARIŞMA ÇANTASI HAZIRLIK VE EKİPMAN KONTROL LİSTESİ ŞABLONU
  travelBagChecklist: [
    { id: "bag-1", category: "⚡ Güç & Batarya", item: "LiPo Balanslı Şarj Cihazı (IMAX B6) + 220V Güç Adaptörü", checked: true },
    { id: "bag-2", category: "⚡ Güç & Batarya", item: "Yedek 2S ve 3S LiPo Bataryalar (Tam Şarjlı)", checked: true },
    { id: "bag-3", category: "⚡ Güç & Batarya", item: "Yanmaz LiPo Güvenlik Çantası (LiPo Safe Bag)", checked: true },
    { id: "bag-4", category: "⚡ Güç & Batarya", item: "Yedek 9V Piller ve 18650 Pil Yuvaları", checked: false },
    { id: "bag-5", category: "🛠️ Mekanik & El Aletleri", item: "Hassas Alyen ve Torx Tornavida Takımı (1.5mm, 2mm, 2.5mm)", checked: true },
    { id: "bag-6", category: "🛠️ Mekanik & El Aletleri", item: "Kargaburun, Yan Keski ve Hassas Cımbız", checked: true },
    { id: "bag-7", category: "🛠️ Mekanik & El Aletleri", item: "Sıcak Silikon Tabancası + 10 Adet Yedek Silikon Çubuk", checked: true },
    { id: "bag-8", category: "🛠️ Mekanik & El Aletleri", item: "Çift Taraflı Akrilik Köpük Bant + Elektrik Bandı", checked: false },
    { id: "bag-9", category: "🛠️ Mekanik & El Aletleri", item: "Plastik Cırt Kelepçeler (Kablo Bağı - Farklı Boylarda)", checked: true },
    { id: "bag-10", category: "💻 Elektronik & Lehim", item: "Portatif Lehim Havyası (TS100 / Kalem Havya) + Lehim Teli", checked: true },
    { id: "bag-11", category: "💻 Elektronik & Lehim", item: "Dijital Multimetre (Sesli Kısa Devre ve Voltaj Ölçer)", checked: true },
    { id: "bag-12", category: "💻 Elektronik & Lehim", item: "Yedek Jumper Kablo Paketi (Erkek-Erkek, Erkek-Dişi)", checked: true },
    { id: "bag-13", category: "💻 Elektronik & Lehim", item: "Yedek Motor Sürücü Kartları (TB6612FNG / L298N)", checked: false },
    { id: "bag-14", category: "💻 Elektronik & Lehim", item: "USB Programlama Kabloları (Type-C, Micro-USB, Mini-USB)", checked: true },
    { id: "bag-15", category: "📋 Resmi Evrak & Kurumsal", item: "İl/İlçe MEM Resmi Görevlendirme ve İzin Oluru Belgesi", checked: true },
    { id: "bag-16", category: "📋 Resmi Evrak & Kurumsal", item: "Veli İzin Muvafakatnameleri (Tüm Öğrenciler İçin İmzalı)", checked: true },
    { id: "bag-17", category: "📋 Resmi Evrak & Kurumsal", item: "Öğrenci Nüfus Cüzdanı / Okul Kimlik Kartları", checked: false },
    { id: "bag-18", category: "📋 Resmi Evrak & Kurumsal", item: "Yarışma Şartnamesi, Ön Tasarım Raporu ve Jüri Sunum Çıktıları", checked: true },
    { id: "bag-19", category: "📋 Resmi Evrak & Kurumsal", item: "Takım Formaları / Tişörtleri ve Yaka Kartları", checked: false }
  ]
};
