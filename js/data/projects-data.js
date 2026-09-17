/**
 * AtölyePro - 6 Adet Rastgele Hazır Yarışma & Robot Projesi
 */

const EXTENDED_PROJECTS_DATA = [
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
];
