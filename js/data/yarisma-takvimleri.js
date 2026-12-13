const KovanCompetitionCalendars = {
  checkedOn: '2026-12-11',
  programs: [
    {
      id: 'teknosel',
      label: 'TEKNO-SEL 2027',
      conditions: [['Kategori şartnameleri', 'https://www.tekno-sel.com.tr/yarismalar']],
      sources: [
        ['Genel takvim', 'https://www.tekno-sel.com.tr/takvim'],
        ['Oturum programı', 'https://www.tekno-sel.com.tr/program']
      ],
      note: 'Kategori oturumlarının gün ve saatleri kura çekiminden sonra açıklanacak.',
      categories: [
        { id: 'temel-cizgi-izleyen', title: 'Temel Seviye Çizgi İzleyen', group: 'Robot', levels: ['Ortaokul'], scopes: ['robot'] },
        { id: 'hizli-cizgi-izleyen', title: 'Hızlı Çizgi İzleyen', group: 'Robot', levels: ['Ortaokul', 'Lise'], scopes: ['robot'] },
        { id: 'labirent-ustasi', title: 'Labirent Ustası', group: 'Robot', levels: ['Ortaokul', 'Lise'], scopes: ['robot'] },
        { id: 'mini-sumo', title: 'Mini Sumo', group: 'Robot', levels: ['Ortaokul', 'Lise'], scopes: ['robot'] },
        { id: 'yumurta-toplayan', title: 'Yumurta Toplayan (Caretta Caretta)', group: 'Robot', levels: ['Ortaokul', 'Lise'], scopes: ['robot'] },
        { id: 'mini-iha-drone', title: 'Mini İHA (Drone)', group: 'Robot', levels: ['Ortaokul', 'Lise'], scopes: ['robot'] },
        { id: 'tasarla-calistir', title: 'Tasarla Çalıştır', group: 'Robot', levels: ['Lise'], scopes: ['robot'] },
        { id: 'mblock-ilkokul', title: 'mBlock İlkokul', group: 'Teknoloji', levels: ['İlkokul'], scopes: ['teknoloji'] },
        { id: 'mblock-ortaokul', title: 'mBlock Ortaokul', group: 'Teknoloji', levels: ['Ortaokul'], scopes: ['teknoloji'] },
        { id: 'serbest-proje-ortaokul', title: 'Serbest Proje Ortaokul', group: 'Teknoloji', levels: ['Ortaokul'], scopes: ['teknoloji', 'proje', 'okul-projesi'] },
        { id: 'serbest-proje-lise', title: 'Serbest Proje Lise', group: 'Teknoloji', levels: ['Lise'], scopes: ['teknoloji', 'proje', 'okul-projesi'] },
        { id: 'serbest-proje-universite', title: 'Serbest Proje Üniversite', group: 'Teknoloji', levels: ['Üniversite'], scopes: ['teknoloji', 'proje', 'universite-projesi'] },
        { id: 'ozel-kategori-lise', title: 'TEKNO-SEL Özel Kategori Lise', group: 'Teknoloji', levels: ['Lise'], scopes: ['teknoloji', 'proje', 'okul-projesi'] },
        { id: 'ozel-kategori-universite', title: 'TEKNO-SEL Özel Kategori Üniversite', group: 'Teknoloji', levels: ['Üniversite'], scopes: ['teknoloji', 'proje', 'universite-projesi'] },
        { id: 'yapay-zeka-animasyon-film', title: 'Yapay Zekâ Animasyon Film', group: 'Teknoloji', levels: ['Lise', 'Üniversite'], scopes: ['teknoloji', 'film'] },
        { id: 'egitici-dijital-oyun-tasarimi', title: 'Eğitici Dijital Oyun Tasarımı', group: 'Teknoloji', levels: ['Herkese açık'], scopes: ['teknoloji', 'oyun'] },
        { id: 'dron-simulasyon', title: 'Dron Simülasyon', group: 'Teknoloji', levels: ['İlkokul', 'Ortaokul', 'Lise'], scopes: ['teknoloji'] }
      ],
      categoryUrl: 'https://www.tekno-sel.com.tr/kategori/',
      scopeLabels: {
        robot: 'Robot yarışmaları',
        teknoloji: 'Teknoloji yarışmaları',
        proje: 'Serbest ve özel kategoriler',
        'okul-projesi': 'Serbest ve özel kategoriler · Ortaokul ve lise',
        'universite-projesi': 'Serbest ve özel kategoriler · Üniversite',
        film: 'Yapay Zekâ Animasyon Film',
        oyun: 'Eğitici Dijital Oyun Tasarımı'
      },
      events: [
        { start: '2026-12-01', end: '2027-02-08', endTime: '23:59', scope: 'robot', kind: 'Başvuru', title: 'Robot yarışmaları başvuru dönemi' },
        { start: '2026-12-01', end: '2027-02-08', endTime: '23:59', scope: 'teknoloji', kind: 'Başvuru', title: 'Teknoloji yarışmaları başvuru dönemi' },
        { start: '2027-02-08', endTime: '23:59', scope: 'oyun', kind: 'Başvuru', title: 'Eğitici dijital oyun başvurusu kapanıyor', note: 'Bu kategorinin başvuruları 1 Aralık 2026 saat 09.00’da açıldı.' },
        { start: '2027-02-08', endTime: '23:59', scope: 'okul-projesi', kind: 'Teslim', title: 'Ortaokul ve lise proje raporları için son gün' },
        { start: '2027-02-08', scope: 'film', kind: 'Teslim', title: 'Animasyon film öneri raporu için son gün' },
        { start: '2027-02-15', scope: 'universite-projesi', kind: 'Teslim', title: 'Üniversite proje raporu ve taahhütnamesi için son gün' },
        { start: '2027-02-22', scope: 'proje', kind: 'Sonuç', title: 'İkinci aşamaya davet edilen proje ekiplerinin ilanı' },
        { start: '2027-02-22', scope: 'film', kind: 'Sonuç', title: 'Animasyon film ön eleme sonuçları' },
        { start: '2027-03-08', endTime: '23:59', scope: 'oyun', kind: 'Teslim', title: 'Dijital oyun öneri raporu için son gün' },
        { start: '2027-03-15', scope: 'robot', kind: 'Teslim', title: 'Robot üretim videosu bağlantısı için son gün', source: 'https://www.tekno-sel.com.tr/dosya/site/3' },
        { start: '2027-03-22', endTime: '17:00', scope: 'proje', kind: 'Teslim', title: 'İkinci aşama tanıtım videosu için son gün' },
        { start: '2027-03-24', scope: 'proje', kind: 'Sonuç', title: 'Serbest ve özel kategorilerde finalist ve yedek listeleri' },
        { start: '2027-03-29', scope: 'oyun', kind: 'Sonuç', title: 'Dijital oyun ön değerlendirme sonuçları' },
        { start: '2027-04-02', endTime: '23:59', scope: 'oyun', kind: 'Bildirim', title: 'Asil dijital oyun ekiplerinin katılım bildirimi' },
        { start: '2027-04-03', scope: 'oyun', kind: 'Duyuru', title: 'Yedek dijital oyun ekiplerine davet' },
        { start: '2027-04-04', endTime: '23:59', scope: 'oyun', kind: 'Bildirim', title: 'Yedek dijital oyun ekiplerinin katılım bildirimi' },
        { start: '2027-04-05', scope: 'oyun', kind: 'Sonuç', title: 'Kesin dijital oyun finalistlerinin ilanı' },
        { start: '2027-04-30', endTime: '23:59', scope: 'oyun', kind: 'Teslim', title: 'Dijital oyun final dosyaları için son gün', note: 'Oyun veya bağlantısı, oynanış videosu ve tasarım dokümanı teslim edilir.' },
        { start: '2027-05-04', startTime: '09:00', endTime: '12:00', scope: 'robot', kind: 'Kesin kayıt', title: 'Robot yarışmaları kesin kayıtları', location: 'Selçuklu Belediyesi Uluslararası Spor Salonu' },
        { start: '2027-05-04', end: '2027-05-06', scope: 'robot', kind: 'Yarışma', title: 'Robot yarışmaları ve finaller', location: 'Selçuklu Belediyesi Uluslararası Spor Salonu' },
        { start: '2027-05-06', startTime: '13:00', endTime: '17:00', scope: 'teknoloji', kind: 'Kesin kayıt', title: 'Teknoloji yarışmaları kesin kayıtları', location: 'Selçuklu Kongre Merkezi' },
        { start: '2027-05-06', end: '2027-05-09', scope: 'teknoloji', kind: 'Yarışma', title: 'Teknoloji yarışmaları finali ve sergisi', location: 'Selçuklu Kongre Merkezi' },
        { start: '2027-05-06', scope: 'film', kind: 'Teslim', title: 'Animasyon film final teslimi', note: 'Film ve kullanılan komutların dökümü teslim edilir.' },
        { start: '2027-05-06', startTime: '14:00', scope: 'robot', kind: 'Tören', title: 'Robot yarışmaları ödül töreni ve kapanışı', location: 'Selçuklu Belediyesi Uluslararası Spor Salonu' },
        { start: '2027-05-07', end: '2027-05-08', scope: 'film', kind: 'Değerlendirme', title: 'Animasyon film jüri görüşmeleri', location: 'Selçuklu Kongre Merkezi' },
        { start: '2027-05-09', startTime: '15:00', scope: 'teknoloji', kind: 'Tören', title: 'Teknoloji yarışmaları ödül töreni', location: 'Selçuklu Kongre Merkezi' }
      ]
    },
    {
      id: 'meb-robot',
      label: 'MEB Robot',
      conditions: [['MEB Robot uygulama kılavuzu', 'https://robot.meb.gov.tr/organizasyon/uygulama-kilavuzu']],
      sources: [
        ['MEB duyuruları', 'https://robot.meb.gov.tr/duyurular/'],
        ['Son yayımlanan yarışma takvimi', 'https://robot.meb.gov.tr/organizasyon/yarisma-takvimi-']
      ],
      notices: [
        {
          title: '2027 yarışma takvimi bekleniyor',
          note: 'MEB’in 2027 hazırlık duyurusu kategori anketini kapsıyor. Başvuru, yarışma günü ve yer bilgisi henüz açıklanmadı.',
          source: 'https://robot.meb.gov.tr/duyurular//kategori-gelistirme-ve-yeni-kategori-onerileri-anketi'
        }
      ],
      events: [
        { start: '2026-01-05', end: '2026-03-27', endTime: '18:00', kind: 'Başvuru', title: '18. Uluslararası MEB Robot başvuru dönemi', source: 'https://robot.meb.gov.tr/duyurular/son-basvuru-tarihinin-uzatilmasi' },
        { start: '2026-03-27', endTime: '18:00', kind: 'Teslim', title: '2026 kategori raporları için son gün', source: 'https://robot.meb.gov.tr/duyurular/son-basvuru-tarihinin-uzatilmasi' },
        { start: '2026-03-30', startTime: '09:00', endTime: '18:00', kind: 'Teslim', title: '2026 kategori raporları ek düzeltme günü', note: 'Tarih, MEB’in uzatma duyurusundan alındı.', source: 'https://robot.meb.gov.tr/duyurular/son-basvuru-tarihinin-uzatilmasi' },
        { start: '2026-04-01', kind: 'Sonuç', title: '2026 ön eleme sonuçlarının yayımlanması', note: 'Ön eleme sonuç duyurusunun yayın tarihi.', source: 'https://robot.meb.gov.tr/duyurular?id=1903' },
        { start: '2026-05-05', startTime: '09:00', endTime: '18:00', kind: 'Kesin kayıt', title: '2026 kura kayıt işlemleri', source: 'https://robot.meb.gov.tr/organizasyon/yarisma-takvimi-' },
        { start: '2026-05-06', end: '2026-05-08', kind: 'Yarışma', title: '18. Uluslararası MEB Robot Yarışması', location: 'Antalya Spor Salonu', source: 'https://meslegimhayatim.meb.gov.tr/18-uluslararasi-meb-robot-yarismasi-2026' },
        { start: '2026-12-01', end: '2026-12-10', kind: 'Anket', title: 'MEB Robot 2027 kategori önerileri anketi', source: 'https://robot.meb.gov.tr/duyurular//kategori-gelistirme-ve-yeni-kategori-onerileri-anketi' }
      ]
    },
    {
      id: 'teknofest',
      label: 'TEKNOFEST',
      conditions: [['Yarışma şartnameleri', 'https://teknofest.org/tr/yarismalar/']],
      sources: [['Duyurular', 'https://teknofest.org/tr/duyurular/']],
      events: []
    },
    {
      id: 'robokaratay',
      label: 'RoboKaratay · Konya RoboFest',
      conditions: [['RoboFest genel şartnamesi', 'https://konyarobofest.com/pdf/ROBOFEST_2026_GENEL_SARTNAME_v5.pdf']],
      sources: [['Yarışma takvimi', 'https://konyarobofest.com/takvim']],
      events: []
    },
    {
      id: 'tubitak-4006',
      label: 'TÜBİTAK 4006',
      conditions: [
        ['4006-A çağrı metni', 'https://tubitak.gov.tr/sites/default/files/2026-11/13_BF_4006-A_Cagri_Metni_V2.pdf#page=5'],
        ['4006-B çağrı metni', 'https://tubitak.gov.tr/sites/default/files/2026-11/13_BF_4006-B_Cagri_Metni_V2.pdf#page=5']
      ],
      sources: [
        ['Güncel program duyuruları', 'https://tubitak.gov.tr/tr/destekler/bilim-toplum/ulusal-destek-programlari/4006-tubitak-bilim-fuarlari-destekleme-programi']
      ],
      notices: [
        {
          title: '4006-C çağrısı için kesin tarih bekleniyor',
          note: 'Üçüncü Bilim Fuarları Festivali çağrısının bahar döneminde yayımlanması planlanıyor.',
          source: 'https://tubitak.gov.tr/sites/default/files/2026-11/13_BF_4006-A_Cagri_Metni_V2.pdf#page=2'
        }
      ],
      events: [
        { start: '2026-09-21', end: '2026-12-01', endTime: '17:30', kind: 'Başvuru', title: '13. dönem 4006-A ve 4006-B başvuruları', note: 'Başlangıç çağrı metinlerinden, kapanış TÜBİTAK’ın son açıklamasından alındı.' },
        { start: '2027-03-01', kind: 'Bildirim', title: 'Fuar tarihini yürütücünün değiştirebildiği son gün', note: 'Bu tarihten sonra çağrı metnindeki dilekçe ve onay süreci geçerli.', source: 'https://tubitak.gov.tr/sites/default/files/2026-11/13_BF_4006-A_Cagri_Metni_V2.pdf#page=8' },
        { start: '2027-03-01', end: '2027-06-05', kind: 'Bilim fuarı', title: '13. dönem 4006-A ve 4006-B bilim fuarları', note: 'Bu aralık programın genel fuar dönemidir. Okulun fuar günü kendi takvimine göre belirlenir.', source: 'https://tubitak.gov.tr/sites/default/files/2026-11/13_BF_4006-A_Cagri_Metni_V2.pdf#page=5' }
      ]
    }
  ]
};
