/**
 * AtölyePro - Proje Takip & Yönetim Sistemi Uygulama Mantığı (Core Application)
 * LocalStorage entegrasyonu, Filtreler, Modallar, Kanban Sürükle-Bırak, Geri Sayım & Raporlama
 */

class AtolyeProApp {
  constructor() {
    this.STORAGE_KEY = 'atolye_pro_store_v9';
    this.THEME_KEY = 'atolye_pro_theme';
    this.ADMIN_PIN_KEY = 'atolye_pro_admin_pin';
    this.data = this.loadData();
    this.activeTab = 'dashboard';
    this.currentTheme = localStorage.getItem(this.THEME_KEY) || 'light';
    
    // Yönetici Oturumu Durumu
    this.isAdmin = sessionStorage.getItem('atolye_pro_is_admin') === 'true' || sessionStorage.getItem('kovan_admin_auth') === 'true';
    this.adminPin = localStorage.getItem('kovan_admin_pin') || localStorage.getItem(this.ADMIN_PIN_KEY) || null;
    this.loginAttempts = 0;
    this.loginLockout = false;

    // Saha Testi Kronometre Durumu
    this.stopwatchTime = 0;
    this.stopwatchInterval = null;
    this.stopwatchLaps = [];

    // Özel Proje Detay Çalışma Alanı Durumu
    this.currentProjectId = null;
    this.activeProjectSubTab = 'overview'; // overview, schedule, bom, code, tests
    this.activeWeekFilter = '';
    
    this.init();
  }

  // 1. VERİ YÜKLEME VE YEREL DEPOLAMA (LOCAL STORAGE)
  loadData() {
    // Eski versiyon yerel depolama verilerini temizle
    localStorage.removeItem('atolye_pro_store_v1');
    localStorage.removeItem('atolye_pro_store_v2');
    localStorage.removeItem('atolye_pro_store_v3');
    localStorage.removeItem('atolye_pro_store_v4');
    localStorage.removeItem('atolye_pro_store_v5');
    localStorage.removeItem('atolye_pro_store_v6');
    localStorage.removeItem('atolye_pro_store_v7');
    localStorage.removeItem('atolye_pro_store_v8');

    const saved = localStorage.getItem(this.STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.projects) {
          if (!parsed.troubleshootList) parsed.troubleshootList = [];
          if (!parsed.purchaseList) parsed.purchaseList = [];
          if (!parsed.testRuns) parsed.testRuns = [];
          return parsed;
        }
      } catch (e) {
        console.error('LocalStorage okunamadı, yedekleniyor:', e);
        try {
          localStorage.setItem('atolye_pro_corrupted_backup_' + Date.now(), saved);
        } catch (bErr) {}
      }
    }
    // Varsayılan temiz boş veri yapısını kaydet ve dön
    const cleanData = {
      projects: [],
      tasks: [],
      competitions: [],
      inventory: [],
      students: [],
      purchaseList: [],
      troubleshootList: [],
      testRuns: []
    };
    this.saveData(cleanData);
    return cleanData;
  }

  saveData(customData = null) {
    const dataToSave = customData || this.data;
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(dataToSave));
    } catch (e) {
      if (e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22)) {
        console.error('LocalStorage hafıza kotası doldu:', e);
        if (typeof this.showToast === 'function') {
          this.showToast('⚠️ Depolama alanı doldu! Lütfen eski telemetri ve günlük kayıtlarını temizleyin.', 'danger');
        }
      } else {
        console.error('Veri kaydetme hatası:', e);
      }
    }
  }

  clearData() {
    if (!this.checkAdminPermission()) return;
    if (confirm('Tüm verileri silmek ve sistemi tamamen boş duruma getirmek istediğinize emin misiniz?')) {
      const emptyData = {
        projects: [],
        tasks: [],
        competitions: [],
        inventory: [],
        students: [],
        purchaseList: [],
        troubleshootList: [],
        testRuns: []
      };
      this.data = emptyData;
      this.saveData(emptyData);
      this.render();
      this.showToast('Tüm veriler silindi, sistem boş duruma getirildi.', 'info');
    }
  }

  resetData() {
    if (!this.checkAdminPermission()) return;
    if (confirm('Tüm verileri varsayılan örnek yarışma ve proje ayarlarına sıfırlamak istediğinize emin misiniz?')) {
      fetch('ornek.json')
        .then(res => {
          if (!res.ok) throw new Error('Fetch basarisiz');
          return res.json();
        })
        .then(demoJson => {
          this.data = demoJson;
          this.saveData();
          this.render();
          this.showToast('Örnek veriler (ornek.json) yüklendi!', 'info');
        })
        .catch(() => {
          if (typeof INITIAL_DEMO_DATA !== 'undefined') {
            this.data = JSON.parse(JSON.stringify(INITIAL_DEMO_DATA));
            this.saveData();
            this.render();
            this.showToast('Örnek veriler yüklendi!', 'info');
          }
        });
    }
  }

  formatDateTR(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}.${parts[1]}.${parts[0]}`;
    }
    return dateStr;
  }

  // TEMA DEĞİŞTİRME MANTIGI (Açık & Koyu Tema)
  initTheme() {
    const savedTheme = localStorage.getItem(this.THEME_KEY) || 'light';
    this.applyTheme(savedTheme);
  }

  toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    this.applyTheme(newTheme);
    localStorage.setItem(this.THEME_KEY, newTheme);
    this.showToast(`Tema değiştirildi: ${newTheme === 'dark' ? '🌙 Koyu Tema' : '☀️ Açık Tema'}`, 'info');
  }

  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelectorAll('.btn-theme-toggle, #btn-theme-toggle, [onclick="app.toggleTheme()"]').forEach(btn => {
      if (btn.classList.contains('header-icon-btn')) {
        btn.innerHTML = theme === 'dark' ? '🌙' : '☀️';
      } else {
        btn.innerHTML = theme === 'dark' ? '🌙 Koyu Tema' : '☀️ Açık Tema';
      }
    });
  }

  // YÖNETİCİ OTURUMU MANTIGI (ADMIN ACCESS CONTROL)
  updateAdminUI() {
    if (this.isAdmin) {
      document.body.classList.add('is-admin');
    } else {
      document.body.classList.remove('is-admin');
    }

    const badge = document.getElementById('admin-status-badge');
    if (badge) {
      if (this.isAdmin) {
        badge.className = 'mode-badge admin';
        badge.innerHTML = '🔑 Yönetici Modu';
      } else {
        badge.className = 'mode-badge visitor';
        badge.innerHTML = '👁️ Ziyaretçi Modu';
      }
    }

    const menuBtn = document.getElementById('menu-admin-btn');
    if (menuBtn) {
      if (this.isAdmin) {
        menuBtn.innerHTML = '🔒 Oturumu Kapat (Ziyaretçi Modu)';
      } else {
        menuBtn.innerHTML = '🔑 Yönetici Girişi Yap';
      }
    }
  }

  handleAdminMenuAction() {
    this.closeHamburgerMenu();
    if (this.isAdmin) {
      this.isAdmin = false;
      sessionStorage.setItem('atolye_pro_is_admin', 'false');
      this.updateAdminUI();
      this.showToast('Yönetici oturumu kapatıldı. Ziyaretçi modundasınız.', 'info');
      this.render();
    } else {
      this.openAdminLoginModal();
    }
  }

  openAdminLoginModal() {
    const modal = document.getElementById('modal-admin-login');
    const input = document.getElementById('admin-pin-input');
    if (input) input.value = '';
    if (modal) {
      modal.classList.add('active');
      setTimeout(() => { if (input) input.focus(); }, 100);
    }
  }

  submitAdminLogin(e) {
    if (e) e.preventDefault();

    // Brute-force koruması: 5 yanlış denemeden sonra 30 saniye kilitle
    if (this.loginLockout) {
      this.showToast('⏳ Çok fazla yanlış deneme! Lütfen 30 saniye bekleyin.', 'warning');
      return;
    }

    const currentPin = localStorage.getItem('kovan_admin_pin') || localStorage.getItem(this.ADMIN_PIN_KEY);
    if (!currentPin) {
      this.showToast('⚠️ Yönetici şifresi henüz oluşturulmamış! Kurulum sayfasına yönlendiriliyorsunuz...', 'warning');
      setTimeout(() => { window.location.href = 'admin.html'; }, 1000);
      return;
    }

    const pinInput = document.getElementById('admin-pin-input');
    const enteredPin = pinInput ? pinInput.value.trim() : '';

    if (enteredPin && enteredPin === currentPin) {
      this.isAdmin = true;
      this.loginAttempts = 0;
      sessionStorage.setItem('atolye_pro_is_admin', 'true');
      sessionStorage.setItem('kovan_admin_auth', 'true');
      this.closeAllModals();
      this.updateAdminUI();
      this.showToast('Yönetici girişi başarılı! Hoş geldiniz öğretmenim. 🚀', 'success');
      this.render();
    } else {
      this.loginAttempts++;
      const remaining = 5 - this.loginAttempts;
      if (this.loginAttempts >= 5) {
        this.loginLockout = true;
        this.showToast('🔒 5 yanlış deneme! 30 saniye kilitlendi.', 'danger');
        setTimeout(() => {
          this.loginLockout = false;
          this.loginAttempts = 0;
        }, 30000);
      } else {
        this.showToast(`Hatalı PIN/Şifre! ${remaining} deneme hakkınız kaldı.`, 'warning');
      }
    }
  }

  checkAdminPermission() {
    if (!this.isAdmin) {
      this.showToast('⚠️ Bu işlem için yönetici girişi yapmalısınız.', 'warning');
      return false;
    }
    return true;
  }

  // 2. İLK KURULUM VE ETKİLEŞİM DİNLEYİCİLERİ
  init() {
    this.initTheme();
    this.updateAdminUI();
    this.setupEventListeners();
    this.startCountdownTimer();
    this.renderNotifications();
    this.renderHeaderCompetitionTicker();
    this.startHeaderCompetitionTicker();
    this.render();
  }

  renderHeaderCompetitionTicker() {
    const pill = document.getElementById('header-status-pill');
    if (!pill) return;

    const comps = (this.data.competitions || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));
    if (!comps.length) {
      pill.innerHTML = `
        <span style="font-size: 0.88rem; font-weight: 700; color: var(--primary); display: flex; align-items: center; gap: 6px;">
          🎯 <span>Henüz Yarışma Eklenecek</span>
        </span>
      `;
      return;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const activeIndex = (this.headerTickerIndex || 0) % comps.length;

    pill.innerHTML = comps.map((comp, idx) => {
      const compDate = new Date(comp.date);
      compDate.setHours(0, 0, 0, 0);
      const diffTime = compDate - today;
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      let badgeHtml = '';
      if (diffDays < 0) {
        badgeHtml = '<span class="ticker-badge" style="background: rgba(100, 116, 139, 0.15); color: var(--text-dim);">✅ Tamamlandı</span>';
      } else if (diffDays === 0) {
        badgeHtml = '<span class="ticker-badge" style="background: rgba(16, 185, 129, 0.15); color: var(--accent-emerald);">🏁 Bugün Yarışma Günü!</span>';
      } else {
        badgeHtml = `<span class="ticker-badge">⏳ ${diffDays} Gün Kaldı (${this.formatDateTR(comp.date)})</span>`;
      }

      return `
        <div class="ticker-slide ${idx === activeIndex ? 'active' : ''}">
          <span style="font-size: 0.88rem; font-weight: 700; color: var(--text-main); display: flex; align-items: center; gap: 8px; white-space: nowrap;">
            🏆 <strong style="color: var(--primary);">${this.escapeHtml(comp.title)}</strong> ${badgeHtml}
          </span>
        </div>
      `;
    }).join('');

    setTimeout(() => this.adjustHeaderTickerWidth(), 30);
  }

  adjustHeaderTickerWidth() {
    const pill = document.getElementById('header-status-pill');
    if (!pill) return;
    const activeSlide = pill.querySelector('.ticker-slide.active');
    if (!activeSlide) return;
    const contentSpan = activeSlide.querySelector('span');
    if (contentSpan) {
      const measuredWidth = contentSpan.getBoundingClientRect().width || contentSpan.scrollWidth;
      const targetWidth = Math.min(Math.max(Math.ceil(measuredWidth) + 44, 280), 650);
      pill.style.width = `${targetWidth}px`;
    }
  }

  startHeaderCompetitionTicker() {
    if (this.headerTickerTimer) clearInterval(this.headerTickerTimer);

    const pill = document.getElementById('header-status-pill');
    if (!pill) return;

    if (this.headerTickerIndex === undefined) {
      this.headerTickerIndex = 0;
    }

    this.adjustHeaderTickerWidth();

    this.headerTickerTimer = setInterval(() => {
      const slides = pill.querySelectorAll('.ticker-slide');
      if (!slides || slides.length <= 1) return;

      this.headerTickerIndex = (this.headerTickerIndex + 1) % slides.length;

      slides.forEach((slide, i) => {
        if (i === this.headerTickerIndex) {
          slide.classList.add('active');
        } else {
          slide.classList.remove('active');
        }
      });

      this.adjustHeaderTickerWidth();
    }, 3800);
  }

  startHeaderStatCarousel() {
    const container = document.getElementById('header-stat-carousel');
    if (!container) return;
    const slides = container.querySelectorAll('.stat-carousel-slide');
    if (!slides || slides.length === 0) return;

    let currentSlide = 0;
    setInterval(() => {
      slides[currentSlide].classList.remove('active');
      currentSlide = (currentSlide + 1) % slides.length;
      slides[currentSlide].classList.add('active');
    }, 3500);
  }

  setupEventListeners() {
    // Sekme (Tab) Geçişleri
    document.querySelectorAll('.nav-tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        const targetTab = e.currentTarget.dataset.tab;
        this.switchTab(targetTab);
      });
    });

    // Modal Kapatma Düğmeleri
    document.querySelectorAll('.modal-close, [data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => this.closeAllModals());
    });

    // Form Gönderimleri
    this.setupFormSubmissions();

    // Dışarı tıklandığında hamburger menüyü ve bildirim panelini kapat
    document.addEventListener('click', (e) => {
      const btn = document.getElementById('btn-hamburger');
      const menu = document.getElementById('hamburger-dropdown');
      if (menu && menu.classList.contains('active')) {
        if (btn && !btn.contains(e.target) && !menu.contains(e.target)) {
          this.closeHamburgerMenu();
        }
      }

      const notifBtn = document.getElementById('btn-header-notifications');
      const notifPopover = document.getElementById('notification-popover');
      if (notifPopover && notifPopover.classList.contains('active')) {
        if (notifBtn && !notifBtn.contains(e.target) && !notifPopover.contains(e.target)) {
          this.closeNotificationDropdown();
        }
      }
    });
  }

  generateRealNotifications() {
    const list = [];

    // 1. Kritik Stok Uyarısı
    const lowStockItems = (this.data.inventory || []).filter(i => (i.totalStock - i.usedStock) <= 2);
    if (lowStockItems.length > 0) {
      list.push({
        id: 'notif-stock',
        type: 'stock',
        icon: '🚨',
        title: `Kritik Stok Uyarısı (${lowStockItems.length} Kalem)`,
        desc: `${lowStockItems.slice(0, 2).map(i => i.name).join(', ')}${lowStockItems.length > 2 ? ' ve dahası...' : ''}`,
        tab: 'inventory'
      });
    }

    // 2. Acil Görev Uyarısı
    const urgentTasks = (this.data.tasks || []).filter(t => t.priority === 'Acil' && t.status !== 'done');
    if (urgentTasks.length > 0) {
      list.push({
        id: 'notif-task',
        type: 'task',
        icon: '📋',
        title: `Öncelikli Acil Görevler (${urgentTasks.length})`,
        desc: `${urgentTasks[0].title}`,
        tab: 'tasks'
      });
    }

    // 3. Yaklaşan Yarışma Uyarısı
    const comps = (this.data.competitions || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    comps.forEach(c => {
      const diffDays = Math.ceil((new Date(c.date) - today) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays <= 35) {
        list.push({
          id: `notif-comp-${c.id}`,
          type: 'comp',
          icon: '🏆',
          title: `Yaklaşan Yarışma: ${c.title}`,
          desc: `Yarışmaya ${diffDays === 0 ? 'Bugün!' : diffDays + ' gün kaldı'} (${this.formatDateTR(c.date)})`,
          tab: 'competitions'
        });
      }
    });

    return list;
  }

  renderNotifications() {
    const listContainer = document.getElementById('notification-popover-list');
    const badge = document.getElementById('header-unread-count');
    const notifs = this.generateRealNotifications();

    if (badge) {
      if (notifs.length > 0 && !this.notificationsRead) {
        badge.style.display = 'flex';
        badge.textContent = notifs.length;
      } else {
        badge.style.display = 'none';
      }
    }

    if (!listContainer) return;

    if (notifs.length === 0) {
      listContainer.innerHTML = `
        <div style="padding: 20px; text-align: center; color: var(--text-muted); font-size: 0.85rem;">
          ✨ Yeni bildiriminiz yok. Her şey yolunda!
        </div>
      `;
      return;
    }

    listContainer.innerHTML = notifs.map(n => `
      <div class="notification-item" onclick="app.switchTab('${n.tab}'); app.closeNotificationDropdown();">
        <div class="notification-item-title">
          <span>${n.icon}</span> ${this.escapeHtml(n.title)}
        </div>
        <div class="notification-item-desc">${this.escapeHtml(n.desc)}</div>
      </div>
    `).join('');
  }

  toggleNotificationDropdown(e) {
    if (e) e.stopPropagation();
    const popover = document.getElementById('notification-popover');
    if (popover) {
      popover.classList.toggle('active');
      this.renderNotifications();
    }
  }

  closeNotificationDropdown() {
    const popover = document.getElementById('notification-popover');
    if (popover) popover.classList.remove('active');
  }

  markAllNotificationsRead() {
    this.notificationsRead = true;
    this.renderNotifications();
    this.showToast('Tüm bildirimler okundu işaretlendi.', 'info');
  }

  toggleHamburgerMenu(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('hamburger-dropdown');
    if (menu) menu.classList.toggle('active');
  }

  closeHamburgerMenu() {
    const menu = document.getElementById('hamburger-dropdown');
    if (menu) menu.classList.remove('active');
  }

  switchTabFromMenu(tabId) {
    this.closeHamburgerMenu();
    this.switchTab(tabId);
  }

  exportDataFromMenu() {
    this.closeHamburgerMenu();
    this.exportData();
  }

  importDataFromMenu() {
    this.closeHamburgerMenu();
    this.importData();
  }

  resetDataFromMenu() {
    this.closeHamburgerMenu();
    this.resetData();
  }

  closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('active'));
  }

  setupFormSubmissions() {
    // 1. Proje / Robot Formu
    const formProject = document.getElementById('form-project');
    if (formProject) {
      formProject.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('proj-id').value;
        const title = document.getElementById('proj-title').value;
        const competitionId = document.getElementById('proj-competition').value;
        const category = document.getElementById('proj-category').value;
        const status = document.getElementById('proj-status').value;
        const progress = parseInt(document.getElementById('proj-progress').value) || 0;
        const description = document.getElementById('proj-description').value;

        if (id) {
          // Güncelle
          const p = this.data.projects.find(x => x.id === id);
          if (p) {
            p.title = title;
            p.competitionId = competitionId;
            p.category = category;
            p.status = status;
            p.progress = progress;
            p.description = description;
          }
          this.showToast('Proje başarıyla güncellendi.', 'success');
        } else {
          // Yeni Ekle
          const newId = 'proj-' + (Date.now());
          this.data.projects.push({
            id: newId,
            title,
            competitionId,
            category,
            status,
            progress,
            description,
            captain: 'Bilgisayar Öğretmeni',
            assignedStudents: [],
            assignedComponents: []
          });
          this.showToast('Yeni proje/robot başarıyla eklendi! 🚀', 'success');
        }

        this.saveData();
        this.closeAllModals();
        this.render();
      });
    }

    // 2. Görev Formu
    const formTask = document.getElementById('form-task');
    if (formTask) {
      formTask.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('task-id').value;
        const title = document.getElementById('task-title').value;
        const projectId = document.getElementById('task-project').value;
        const discipline = document.getElementById('task-discipline').value;
        const priority = document.getElementById('task-priority').value;
        const status = document.getElementById('task-status').value;
        const assignedToInput = document.getElementById('task-assigned');
        const assignedTo = assignedToInput ? assignedToInput.value : '';
        const dueDate = document.getElementById('task-duedate').value;
        const weekInput = document.getElementById('task-week');
        const week = weekInput ? weekInput.value : '';

        if (id) {
          const t = this.data.tasks.find(x => x.id === id);
          if (t) {
            t.title = title;
            t.projectId = projectId;
            t.discipline = discipline;
            t.priority = priority;
            t.status = status;
            t.assignedTo = assignedTo;
            t.dueDate = dueDate;
            t.week = week;
          }
          this.showToast('Görev güncellendi.', 'success');
        } else {
          const newId = 'task-' + (Date.now());
          this.data.tasks.push({
            id: newId,
            projectId,
            title,
            discipline,
            status,
            priority,
            assignedTo,
            dueDate,
            week
          });
          this.showToast('Yeni görev eklendi!', 'success');
        }

        this.saveData();
        this.closeAllModals();
        this.render();
      });
    }

    // 3. Yarışma Formu
    const formComp = document.getElementById('form-competition');
    if (formComp) {
      formComp.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('comp-id').value;
        const title = document.getElementById('comp-title').value;
        const organizer = document.getElementById('comp-organizer').value;
        const date = document.getElementById('comp-date').value;
        const reportDeadline = document.getElementById('comp-reportdate').value;
        const location = document.getElementById('comp-location').value;

        // Kontrol listesi maddelerini topla
        const checklist = [];
        const rows = document.querySelectorAll('#comp-checklist-editor .checklist-edit-row');
        rows.forEach((r, idx) => {
          const itemText = r.querySelector('.item-text').value.trim();
          const itemDate = r.querySelector('.item-date').value;
          const itemDone = r.querySelector('.item-done').checked;
          if (itemText) {
            checklist.push({
              id: 'citem-' + Date.now() + '-' + idx,
              text: itemText,
              date: itemDate,
              done: itemDone
            });
          }
        });

        if (id) {
          const c = this.data.competitions.find(x => x.id === id);
          if (c) {
            c.title = title;
            c.organizer = organizer;
            c.date = date;
            c.reportDeadline = reportDeadline;
            c.location = location;
            c.checklist = checklist;
          }
          this.showToast('Yarışma ve kontrol listesi güncellendi.', 'success');
        } else {
          const newId = 'comp-' + (Date.now());
          this.data.competitions.push({
            id: newId,
            title,
            organizer,
            date,
            reportDeadline,
            location,
            categories: ['Genel'],
            checklist
          });
          this.showToast('Yeni yarışma takvime eklendi!', 'success');
        }

        this.saveData();
        this.closeAllModals();
        this.render();
      });
    }

    // 4. Malzeme Formu
    const formInv = document.getElementById('form-inventory');
    if (formInv) {
      formInv.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('inv-id').value;
        const name = document.getElementById('inv-name').value;
        const category = document.getElementById('inv-category').value;
        const unit = document.getElementById('inv-unit').value || 'Adet';
        const totalStock = parseInt(document.getElementById('inv-totalstock').value) || 0;
        const usedStock = parseInt(document.getElementById('inv-usedstock').value) || 0;
        const location = document.getElementById('inv-location').value;

        if (id) {
          const item = this.data.inventory.find(x => x.id === id);
          if (item) {
            item.name = name;
            item.category = category;
            item.unit = unit;
            item.totalStock = totalStock;
            item.usedStock = usedStock;
            item.location = location;
          }
          this.showToast('Malzeme güncellendi.', 'success');
        } else {
          const newId = 'inv-' + (Date.now());
          this.data.inventory.push({
            id: newId,
            name,
            category,
            totalStock,
            usedStock,
            unit,
            location,
            assignedProjects: []
          });
          this.showToast('Yeni malzeme stok sistemine eklendi!', 'success');
        }

        this.saveData();
        this.closeAllModals();
        this.render();
      });
    }

    // 5. Öğrenci Formu
    const formStud = document.getElementById('form-student');
    if (formStud) {
      formStud.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('stud-id').value;
        const fullName = document.getElementById('stud-fullname').value;
        const grade = document.getElementById('stud-grade').value;
        const role = document.getElementById('stud-role').value;
        const skillsStr = document.getElementById('stud-skills').value;
        const skills = skillsStr ? skillsStr.split(',').map(s => s.trim()).filter(Boolean) : [];

        if (id) {
          const s = this.data.students.find(x => x.id === id);
          if (s) {
            s.fullName = fullName;
            s.grade = grade;
            s.role = role;
            s.skills = skills;
          }
          this.showToast('Öğrenci profili güncellendi.', 'success');
        } else {
          const newId = 'stud-' + (Date.now());
          this.data.students.push({
            id: newId,
            fullName,
            grade,
            role,
            skills,
            projectsCount: 0
          });
          this.showToast('Yeni öğrenci takıma eklendi!', 'success');
        }

        this.saveData();
        this.closeAllModals();
        this.render();
      });
    }
  }

  toggleMobileSidebar(forceState = null) {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const menuBtn = document.querySelector('.mobile-menu-btn');
    if (!sidebar) return;
    const isOpening = forceState !== null ? forceState : !sidebar.classList.contains('mobile-open');
    if (isOpening) {
      sidebar.classList.add('mobile-open');
      if (backdrop) backdrop.classList.add('active');
      if (menuBtn) menuBtn.textContent = '✕';
    } else {
      sidebar.classList.remove('mobile-open');
      if (backdrop) backdrop.classList.remove('active');
      if (menuBtn) menuBtn.textContent = '☰';
    }
  }

  switchTab(tabId) {
    this.toggleMobileSidebar(false);

    if ((tabId === 'settings' || tabId === 'datamanager' || tabId === 'purchaselist') && !this.isAdmin) {
      this.showToast('⚠️ Bu bölüme erişmek için Yönetici Girişi yapmalısınız.', 'warning');
      this.openAdminLoginModal();
      return;
    }

    this.activeTab = tabId;
    document.querySelectorAll('.nav-tab, .sidebar-link').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

    const activeTabs = document.querySelectorAll(`[data-tab="${tabId}"]`);
    const selectedContent = document.getElementById(`tab-${tabId}`);

    activeTabs.forEach(tab => tab.classList.add('active'));
    if (selectedContent) {
      selectedContent.classList.add('active');
    }
    this.render();
  }

  // 3. GENEL EKRAN YENİLEME VE RENDER MANTIGI
  render() {
    this.updateAdminUI();
    this.renderHeaderCompetitionTicker();
    
    switch (this.activeTab) {
      case 'dashboard':
        this.renderDashboard();
        break;
      case 'projects':
        this.renderProjects();
        break;
      case 'tasks':
        this.renderTasksKanban();
        break;
      case 'competitions':
        this.renderCompetitions();
        break;
      case 'inventory':
        this.renderInventory();
        break;
      case 'students':
        this.renderStudents();
        break;
      case 'stopwatch':
        this.renderTests();
        break;
      case 'troubleshooter':
        this.renderTroubleshooterTab();
        break;
      case 'purchaselist':
        this.renderPurchaseListTab();
        break;
      case 'datamanager':
        this.renderDataManagerTab();
        break;
      case 'settings':
        this.renderSettings();
        break;
      case 'project-detail':
        this.renderProjectDetailView();
        break;
    }
  }

  getFilteredProjects() {
    return this.data.projects;
  }

  // 4. GENEL BAKIŞ (DASHBOARD)
  renderDashboard() {
    const container = document.getElementById('tab-dashboard');
    const projects = this.getFilteredProjects();
    const tasks = this.data.tasks;
    const comps = this.data.competitions;

    // En yakın yarışma geri sayım banner'ı için yarışma seç
    const nearestComp = comps.slice().sort((a, b) => new Date(a.date) - new Date(b.date))[0];

    const completedTasksCount = tasks.filter(t => t.status === 'done').length;
    const taskCompletionRate = tasks.length ? Math.round((completedTasksCount / tasks.length) * 100) : 0;
    
    const lowStockCount = this.data.inventory.filter(i => (i.totalStock - i.usedStock) <= 2).length;

    container.innerHTML = `
      <!-- Hero Geri Sayım Banner -->
      <div class="hero-banner">
        <div class="hero-content">
          <div class="hero-title">
            <div style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 4px; display: flex; align-items: center; gap: 6px; white-space: nowrap;">
              🏆 En Yakın Hedef:
            </div>
            <h2 style="font-size: 1.5rem; font-weight: 800; color: var(--primary); margin-bottom: 6px; line-height: 1.3;">
              ${nearestComp ? this.escapeHtml(nearestComp.title) : 'Henüz Yarışma Eklenecek'}
            </h2>
            <div style="margin-top: 4px; display: flex; flex-direction: column; gap: 4px; color: var(--text-muted); font-size: 0.88rem;">
              <div>📍 ${nearestComp ? this.escapeHtml(nearestComp.location) : ''}</div>
              <div style="font-weight: 700; color: var(--text-main); display: flex; align-items: center; gap: 6px;">📅 ${nearestComp ? this.escapeHtml(nearestComp.date) : '-'}</div>
            </div>
          </div>
          <div class="countdown-box" id="hero-countdown">
            <!-- JS Canlı Sayaç Dolduracak -->
          </div>
        </div>
      </div>

      <!-- İstatistik Metrik Kartları (2 Sütunlu Grid - SADELEŞTİRİLMİŞ) -->
      <div class="dashboard-metrics-grid" style="margin-bottom: 28px;">
        <div class="card metric-card" style="cursor: pointer;" onclick="app.switchTab('projects')">
          <div class="metric-icon" style="background: rgba(59, 130, 246, 0.15); color: #3b82f6;">🚀</div>
          <div class="metric-info">
            <h4>Aktif Projeler</h4>
            <div class="value">${projects.length}</div>
          </div>
        </div>

        <div class="card metric-card" style="cursor: pointer;" onclick="app.switchTab('tasks')">
          <div class="metric-icon" style="background: rgba(16, 185, 129, 0.15); color: #10b981;">✅</div>
          <div class="metric-info">
            <h4>Görev Tamamlama</h4>
            <div class="value">%${taskCompletionRate}</div>
          </div>
        </div>

        <div class="low-stock-popover-wrapper">
          <div class="card metric-card" style="cursor: pointer;" onclick="app.switchTab('inventory')">
            <div class="metric-icon" style="background: rgba(245, 158, 11, 0.15); color: #f59e0b;">📦</div>
            <div class="metric-info">
              <h4>Kritik Stok Uyarısı</h4>
              <div class="value" style="color: ${lowStockCount > 0 ? 'var(--accent-rose)' : 'var(--accent-emerald)'};">${lowStockCount}</div>
            </div>
          </div>

          ${lowStockCount > 0 ? `
            <div class="low-stock-popover">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                <h4 style="font-size: 0.95rem; font-weight: 800; color: var(--accent-rose); margin: 0; display: flex; align-items: center; gap: 6px;">
                  ⚠️ Kritik & Tükenen Stoklar (${lowStockCount})
                </h4>
                <button class="btn btn-sm btn-secondary" style="font-size: 0.72rem; padding: 2px 6px;" onclick="app.switchTab('inventory')">Tüm Envanter →</button>
              </div>

              <div style="display: flex; flex-direction: column; gap: 8px; max-height: 280px; overflow-y: auto;">
                ${this.data.inventory.filter(i => (i.totalStock - i.usedStock) <= 2).map(item => {
                  const remaining = item.totalStock - item.usedStock;
                  const isEmp = remaining <= 0;
                  return `
                    <div style="background: var(--bg-card-inner); border: 1px solid ${isEmp ? 'rgba(244, 63, 94, 0.4)' : 'rgba(245, 158, 11, 0.4)'}; padding: 10px; border-radius: var(--radius-md);">
                      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <strong style="color: var(--text-main); font-size: 0.85rem;">${item.name}</strong>
                        <span class="stock-badge ${isEmp ? 'stock-empty' : 'stock-low'}" style="font-size: 0.7rem; padding: 2px 6px;">
                          ${isEmp ? 'TÜKENDİ' : 'AZALDI (' + remaining + ' ' + item.unit + ')'}
                        </span>
                      </div>
                      <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 4px;">
                        📂 ${item.category} • 📍 ${item.location || 'Atölye'}
                      </div>
                      <div style="margin-top: 8px; display: flex; justify-content: space-between; align-items: center;">
                        <button class="btn btn-sm btn-secondary" style="padding: 2px 6px; font-size: 0.72rem;" onclick="app.showInventoryUsageDetails('${item.id}')">Kullanımlar</button>
                        <button class="btn btn-sm btn-primary admin-only" style="padding: 2px 6px; font-size: 0.72rem;" onclick="app.adjustStock('${item.id}', 5)">+5 Stok Ekle</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <div class="card metric-card" style="cursor: pointer;" onclick="app.switchTab('students')">
          <div class="metric-icon" style="background: rgba(139, 92, 246, 0.15); color: #8b5cf6;">🎓</div>
          <div class="metric-info">
            <h4>Atölye Öğrencileri</h4>
            <div class="value">${this.data.students.length}</div>
          </div>
        </div>
      </div>

      <!-- Orta Alan: Aktif Projeler Özet Grid & Acil Görevler -->
      <div class="grid-2">
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
            <h3 style="font-size: 1.1rem; font-weight: 700; color: var(--text-main);">🤖 Aktif Robotlar & Projeler</h3>
            <button class="btn btn-sm btn-secondary" onclick="app.switchTab('projects')">Tümünü Gör →</button>
          </div>
          <div style="display: flex; flex-direction: column; gap: 12px;">
            ${projects.map(p => this.createProjectMiniRowHtml(p)).join('')}
          </div>
        </div>

        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
            <h3 style="font-size: 1.1rem; font-weight: 700; color: var(--text-main);">⚡ Öncelikli & Acil Görevler</h3>
            <button class="btn btn-sm btn-secondary" onclick="app.switchTab('tasks')">Görev Panosu →</button>
          </div>
          <div style="display: flex; flex-direction: column; gap: 10px;">
            ${tasks.filter(t => t.status !== 'done').slice(0, 5).map(t => this.createTaskMiniRowHtml(t)).join('')}
          </div>
        </div>
      </div>
    `;

    this.updateHeroCountdown(nearestComp ? nearestComp.date : null);
  }

  createProjectMiniRowHtml(project) {
    const comp = this.data.competitions.find(c => c.id === project.competitionId);
    return `
      <div style="background: var(--bg-card-inner); border: 1px solid var(--border-color); padding: 12px 16px; border-radius: var(--radius-md); display: flex; justify-content: space-between; align-items: center; gap: 12px;">
        <div style="flex: 1; min-width: 0;">
          <div style="font-weight: 800; font-size: 0.96rem; color: var(--text-main); line-height: 1.3;">${project.title}</div>
          <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 4px;">
            <span style="color: var(--text-muted); font-weight: 600;">🏆 ${comp ? comp.title : ''} (${project.category})</span>
          </div>
        </div>
        <div style="text-align: right; flex-shrink: 0; min-width: 75px;">
          <div style="font-size: 1.1rem; font-weight: 800; color: var(--accent-cyan); white-space: nowrap;">%${project.progress}</div>
          <div style="font-size: 0.75rem; color: var(--text-muted); font-weight: 700; white-space: nowrap;">İlerleme</div>
        </div>
      </div>
    `;
  }

  createTaskMiniRowHtml(task) {
    const project = this.data.projects.find(p => p.id === task.projectId);
    const discClass = `disc-${task.discipline}`;
    const discText = task.discipline === 'software' ? 'Yazılım' : task.discipline === 'mechanic' ? 'Mekanik' : task.discipline === 'electric' ? 'Elektronik' : 'Rapor';

    return `
      <div style="background: var(--bg-card-inner); border: 1px solid var(--border-color); padding: 12px 14px; border-radius: var(--radius-md); display: flex; justify-content: space-between; align-items: center; gap: 12px;">
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 0.9rem; font-weight: 700; color: var(--text-main); line-height: 1.3;">${task.title}</div>
          <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 4px; font-weight: 500; display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
            <span class="badge-disc ${discClass}" style="white-space: nowrap; flex-shrink: 0;">${discText}</span>
            <span style="word-break: break-word;">• 👤 ${task.assignedTo || 'Atanmadı'} (${project ? project.title : ''})</span>
          </div>
        </div>
        <span class="badge-status ${task.priority === 'acil' ? 'status-testing' : 'status-idea'}" style="font-size: 0.72rem; font-weight: 800; white-space: nowrap; flex-shrink: 0; padding: 4px 10px; border-radius: 9999px;">
          ${task.priority === 'acil' ? '🚨 ACİL' : '🔷 NORMAL'}
        </span>
      </div>
    `;
  }

  // Live Geri Sayım Zamanlayıcı
  startCountdownTimer() {
    setInterval(() => {
      const nearestComp = this.data.competitions.slice().sort((a, b) => new Date(a.date) - new Date(b.date))[0];
      if (nearestComp) {
        this.updateHeroCountdown(nearestComp.date);
      }
    }, 1000);
  }

  updateHeroCountdown(targetDateStr) {
    const box = document.getElementById('hero-countdown');
    if (!box) return;
    if (!targetDateStr) {
      box.innerHTML = `<div style="font-size: 0.85rem; color: var(--text-muted); font-weight: 600; padding: 6px 12px; background: var(--bg-card-inner); border-radius: var(--radius-md);">📅 Takvimde aktif yarışma bekleniyor</div>`;
      return;
    }

    const diff = new Date(targetDateStr) - new Date();
    if (diff <= 0) {
      box.innerHTML = `<div style="font-weight: 700; color: var(--accent-emerald);">🏁 YARIŞMA GÜNÜ GELDİ!</div>`;
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / 1000 / 60) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    box.innerHTML = `
      <div class="timer-unit"><div class="timer-num">${days}</div><div class="timer-label">GÜN</div></div>
      <div class="timer-unit"><div class="timer-num">${hours}</div><div class="timer-label">SAAT</div></div>
      <div class="timer-unit"><div class="timer-num">${minutes}</div><div class="timer-label">DK</div></div>
      <div class="timer-unit"><div class="timer-num">${seconds}</div><div class="timer-label">SN</div></div>
    `;
  }

  // 5. PROJELER & ROBOTLAR MODÜLÜ
  renderProjects() {
    const container = document.getElementById('tab-projects');
    const projects = this.getFilteredProjects();

    if (!projects || projects.length === 0) {
      container.innerHTML = `
        <div class="section-header">
          <div class="section-title">🤖 Projeler ve Robotlar <span>(0)</span></div>
          <div class="filter-bar">
            <button class="btn btn-primary admin-only" onclick="app.openProjectModal()">+ Yeni Proje / Robot Ekle</button>
          </div>
        </div>

        <div class="empty-state-card" style="text-align: center; padding: 48px 20px; background: var(--bg-card); border: 1px dashed var(--border-color); border-radius: var(--radius-lg); margin-top: 14px;">
          <div style="font-size: 3.2rem; margin-bottom: 12px;">🤖</div>
          <h3 style="font-size: 1.25rem; font-weight: 800; color: var(--text-main); margin-bottom: 8px;">Henüz Kayıtlı Robot / Proje Bulunmuyor</h3>
          <p style="font-size: 0.88rem; color: var(--text-muted); max-width: 480px; margin: 0 auto 20px; line-height: 1.5;">
            Sistem temiz bir başlangıç şablonundadır. Yeni bir robot projesi tanımlayabilir veya Yönetim Panelinden hazır MEB Robot / TEKNOFEST örnek veri setini yükleyebilirsiniz.
          </p>
          <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
            <button class="btn btn-primary admin-only" onclick="app.openProjectModal()">+ Yeni Proje Ekle</button>
            <a href="admin.html" class="btn btn-secondary">💾 Yönetim Paneli & Örnek Veri</a>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">🤖 Projeler ve Robotlar <span>(${projects.length})</span></div>
        <div class="filter-bar">
          <button class="btn btn-primary admin-only" onclick="app.openProjectModal()">+ Yeni Proje / Robot Ekle</button>
        </div>
      </div>

      <div class="grid-4">
        ${projects.map(p => this.createProjectCardHtml(p)).join('')}
      </div>
    `;
  }

  createProjectCardHtml(p) {
    const comp = this.data.competitions.find(c => c.id === p.competitionId);
    const projectTasks = this.data.tasks.filter(t => t.projectId === p.id);
    const completedTasks = projectTasks.filter(t => t.status === 'done').length;
    const students = this.data.students.filter(s => p.assignedStudents && p.assignedStudents.includes(s.id));
    const icon = p.category && p.category.includes('İHA') ? '🚁' : p.category && p.category.includes('Sumo') ? '🥋' : p.category && p.category.includes('Yapay Zeka') ? '🧠' : '🤖';

    return `
      <div class="card project-card project-card-vertical" style="display: flex; flex-direction: column; border: 1px solid var(--border-color); border-radius: var(--radius-lg); overflow: hidden; background: var(--bg-card); transition: transform 0.2s ease, box-shadow 0.2s ease; padding: 0;">
        
        <!-- Dikey Banner & Simge Üst Alanı -->
        <div style="background: linear-gradient(135deg, rgba(59, 130, 246, 0.18), rgba(168, 85, 247, 0.18)); padding: 10px 14px; border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <div style="width: 34px; height: 34px; background: var(--bg-card-inner); border: 1px solid var(--border-color); border-radius: var(--radius-md); display: flex; align-items: center; justify-content: center; font-size: 18px; box-shadow: var(--shadow-sm);">
              ${icon}
            </div>
            <span class="badge-status status-${p.status}" style="font-size: 0.72rem; font-weight: 800; padding: 4px 8px;">
              ${p.status === 'idea' ? '💡 Fikir' : p.status === 'design' ? '✏️ Tasarım' : p.status === 'building' ? '🛠️ Montaj' : p.status === 'coding' ? '💻 Kodlama' : p.status === 'testing' ? '🔍 Test' : '🏆 Hazır!'}
            </span>
          </div>

          <!-- Ekip Üyeleri Avatarları (Üste Taşındı) -->
          <div class="avatar-group" title="Proje Takım Üyeleri">
            ${students.map(s => `<div class="avatar" style="width: 26px; height: 26px; font-size: 0.68rem;" title="${s.fullName}">${s.fullName.substring(0, 2).toUpperCase()}</div>`).join('')}
            ${students.length === 0 ? '<span style="font-size:0.68rem; color:var(--text-muted);">Atanmadı</span>' : ''}
          </div>
        </div>

        <!-- Kart Gövdesi (Sıkılaştırılmış Dikey Akış) -->
        <div style="padding: 12px 14px; display: flex; flex-direction: column; flex: 1; gap: 8px;">
          
          <div>
            <h3 class="project-title" style="font-size: 1.02rem; font-weight: 800; color: var(--text-main); margin-bottom: 2px; cursor: pointer; line-height: 1.3;" onclick="app.openProjectDetailView('${p.id}')">
              ${p.title} ↗
            </h3>
            <div style="font-size: 0.78rem; color: #38bdf8; font-weight: 700; display: flex; align-items: center; gap: 4px;">
              🏆 ${comp ? comp.title : 'Genel Proje'}
            </div>
          </div>

          <p style="font-size: 0.8rem; color: var(--text-muted); line-height: 1.3; margin: 0;">
            ${p.description || 'Proje detay açıklaması.'}
          </p>

          <!-- İlerleme Çubuğu -->
          <div style="background: var(--bg-card-inner); padding: 8px 10px; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
            <div style="display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--text-muted); margin-bottom: 3px; font-weight: 700;">
              <span>İlerleme Seviyesi</span>
              <strong style="color: #38bdf8;">%${p.progress}</strong>
            </div>
            <div class="progress-bar-bg" style="height: 6px;">
              <div class="progress-bar-fill" style="width: ${p.progress}%;"></div>
            </div>
          </div>

          <!-- Dikey Metrik Blokları -->
          <div class="project-stats" style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; background: var(--bg-card-inner); padding: 6px 8px; border-radius: var(--radius-md); border: 1px solid var(--border-color); text-align: center;">
            <div class="stat-box">
              <div class="num" style="font-size: 0.98rem; font-weight: 800; color: var(--text-main);">${projectTasks.length}</div>
              <div class="lbl" style="font-size: 0.68rem; color: var(--text-muted); font-weight: 700;">Toplam Görev</div>
            </div>
            <div class="stat-box">
              <div class="num" style="font-size: 0.98rem; font-weight: 800; color: var(--accent-emerald);">${completedTasks}</div>
              <div class="lbl" style="font-size: 0.68rem; color: var(--text-muted); font-weight: 700;">Tamamlandı</div>
            </div>
          </div>
        </div>

        <!-- Dikey Alt Aksiyon Butonları -->
        <div style="padding: 10px 14px; background: var(--bg-card-inner); border-top: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 6px;">
          <button onclick="app.openProjectDetailView('${p.id}')" class="btn btn-cyan btn-sm" style="width: 100%; font-weight: 800; justify-content: center; text-decoration: none; padding: 6px 8px; font-size: 0.82rem;">
            ${p.projectType === 'weekly' ? '🗓️ Haftalık Süreç Sayfasına Git' : '🚀 Çalışma Sayfasına Git'}
          </button>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;" class="admin-only">
            <button class="btn btn-sm btn-secondary" onclick="app.openProjectModal('${p.id}')">✏️ Düzenle</button>
            <button class="btn btn-sm btn-danger" onclick="app.deleteProject('${p.id}')">🗑️ Sil</button>
          </div>
        </div>

      </div>
    `;
  }

  saveProjectFromForm(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission()) return;
    const id = document.getElementById('proj-id').value;
    const title = document.getElementById('proj-title').value;
    const compSelect = document.getElementById('proj-competition');
    const competitionId = (compSelect && compSelect.value) ? compSelect.value : (this.data.competitions[0] ? this.data.competitions[0].id : 'comp-1');
    const category = document.getElementById('proj-category').value || 'Robotik & Yazılım';
    const status = document.getElementById('proj-status').value || 'coding';
    const progress = parseInt(document.getElementById('proj-progress').value) || 0;
    const description = document.getElementById('proj-description').value || '';

    if (!title || title.trim() === '') {
      this.showToast('Lütfen proje/robot adını giriniz.', 'warning');
      return;
    }

    if (id) {
      const p = this.data.projects.find(x => x.id === id);
      if (p) {
        p.title = title.trim();
        p.competitionId = competitionId;
        p.category = category;
        p.status = status;
        p.progress = progress;
        p.description = description;
      }
      this.showToast('Proje başarıyla güncellendi.', 'success');
    } else {
      const newId = 'proj-' + Date.now();
      const newProject = {
        id: newId,
        title: title.trim(),
        competitionId: competitionId,
        category: category,
        status: status,
        progress: progress,
        description: description,
        captain: 'Bilgisayar Öğretmeni',
        assignedStudents: [],
        assignedComponents: []
      };
      this.data.projects.push(newProject);
      this.showToast('Yeni proje/robot başarıyla eklendi! 🚀', 'success');
    }

    this.saveData();
    this.closeAllModals();
    this.render();
  }

  openProjectModal(projectId = null) {
    if (!this.checkAdminPermission()) return;
    const modal = document.getElementById('modal-project');
    const form = document.getElementById('form-project');
    const titleEl = document.getElementById('modal-project-title');
    
    // Select seçeneklerini doldur (Yarışmalar)
    const compSelect = document.getElementById('proj-competition');
    if (compSelect) {
      if (this.data.competitions && this.data.competitions.length > 0) {
        compSelect.innerHTML = this.data.competitions.map(c => `<option value="${c.id}">${c.title}</option>`).join('');
      } else {
        compSelect.innerHTML = '<option value="comp-1">MEB Robot Yarışması 2026</option>';
      }
    }

    if (projectId) {
      const p = this.data.projects.find(x => x.id === projectId);
      if (p) {
        if (titleEl) titleEl.textContent = 'Proje / Robot Düzenle';
        const idInput = document.getElementById('proj-id'); if (idInput) idInput.value = p.id;
        const titleInput = document.getElementById('proj-title'); if (titleInput) titleInput.value = p.title;
        if (compSelect && p.competitionId) compSelect.value = p.competitionId;
        const catInput = document.getElementById('proj-category'); if (catInput) catInput.value = p.category || '';
        const statusSelect = document.getElementById('proj-status'); if (statusSelect) statusSelect.value = p.status || 'coding';
        const progInput = document.getElementById('proj-progress'); if (progInput) progInput.value = p.progress || 0;
        const descInput = document.getElementById('proj-description'); if (descInput) descInput.value = p.description || '';
      }
    } else {
      if (titleEl) titleEl.textContent = 'Yeni Proje / Robot Ekle';
      if (form) form.reset();
      const idInput = document.getElementById('proj-id'); if (idInput) idInput.value = '';
    }

    if (modal) modal.classList.add('active');
  }

  deleteProject(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu projeyi ve projeye bağlı görevleri silmek istediğinize emin misiniz?')) {
      this.data.projects = this.data.projects.filter(p => p.id !== id);
      this.data.tasks = this.data.tasks.filter(t => t.projectId !== id);
      this.saveData();
      this.render();
      this.showToast('Proje silindi.', 'warning');
    }
  }

  filterTasksByWeek(week) {
    this.activeWeekFilter = week;
    this.render();
  }

  // 6. GÖREV PANOSU (KANBAN BOARD)
  renderTasksKanban() {
    const container = document.getElementById('tab-tasks');
    const tasks = this.data.tasks;
    const projects = this.getFilteredProjects();
    const projectIds = projects.map(p => p.id);

    // Okul seviyesi filtresine uyan görevler
    const filteredTasks = tasks.filter(t => projectIds.includes(t.projectId));

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">📋 Görev Panosu (Kanban) <span>(${filteredTasks.length})</span></div>
        <div class="filter-bar">
          <button class="btn btn-primary admin-only" onclick="app.openTaskModal()">+ Yeni Görev Ekle</button>
        </div>
      </div>

      <div class="kanban-board">
        <!-- 1. Beklemede / Todo -->
        <div class="kanban-col" ondragover="app.allowDrop(event)" ondrop="app.dropTask(event, 'todo')">
          <div class="col-header">
            <div class="col-title">📝 Beklemede</div>
            <span class="col-count">${filteredTasks.filter(t => t.status === 'todo').length}</span>
          </div>
          <div class="kanban-cards-container">
            ${filteredTasks.filter(t => t.status === 'todo').map(t => this.createTaskCardHtml(t)).join('')}
          </div>
        </div>

        <!-- 2. Yapılıyor / Doing -->
        <div class="kanban-col" ondragover="app.allowDrop(event)" ondrop="app.dropTask(event, 'doing')">
          <div class="col-header">
            <div class="col-title" style="color: var(--primary);">⚡ Yapılıyor</div>
            <span class="col-count" style="background: var(--primary); color: white;">
              ${filteredTasks.filter(t => t.status === 'doing').length}
            </span>
          </div>
          <div class="kanban-cards-container">
            ${filteredTasks.filter(t => t.status === 'doing').map(t => this.createTaskCardHtml(t)).join('')}
          </div>
        </div>

        <!-- 3. Test / Kontrol -->
        <div class="kanban-col" ondragover="app.allowDrop(event)" ondrop="app.dropTask(event, 'testing')">
          <div class="col-header">
            <div class="col-title" style="color: var(--accent-purple);">🔍 Test / Saha Kontrolü</div>
            <span class="col-count">${filteredTasks.filter(t => t.status === 'testing').length}</span>
          </div>
          <div class="kanban-cards-container">
            ${filteredTasks.filter(t => t.status === 'testing').map(t => this.createTaskCardHtml(t)).join('')}
          </div>
        </div>

        <!-- 4. Tamamlandı / Done -->
        <div class="kanban-col" ondragover="app.allowDrop(event)" ondrop="app.dropTask(event, 'done')">
          <div class="col-header">
            <div class="col-title" style="color: var(--accent-emerald);">✅ Tamamlandı</div>
            <span class="col-count" style="background: var(--accent-emerald); color: white;">
              ${filteredTasks.filter(t => t.status === 'done').length}
            </span>
          </div>
          <div class="kanban-cards-container">
            ${filteredTasks.filter(t => t.status === 'done').map(t => this.createTaskCardHtml(t)).join('')}
          </div>
        </div>
      </div>
    `;
  }

  createTaskCardHtml(task) {
    const project = this.data.projects.find(p => p.id === task.projectId);
    const discClass = `disc-${task.discipline}`;
    const discText = task.discipline === 'software' ? 'Yazılım' : task.discipline === 'mechanic' ? 'Mekanik' : task.discipline === 'electric' ? 'Elektronik' : 'Rapor';

    return `
      <div class="task-card priority-${task.priority}" draggable="true" ondragstart="app.dragTask(event, '${task.id}')">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px;">
          <span class="badge-disc ${discClass}">${discText}</span>
          <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: 600;">📅 ${this.formatDateTR(task.dueDate) || 'Tarih Yok'}</span>
        </div>

        <div class="task-title">${task.title}</div>
        <div style="font-size: 0.8rem; color: var(--text-muted); font-weight: 500;">🤖 ${project ? project.title : 'Genel'}</div>

        <div class="task-meta">
          <span>👤 ${task.assignedTo || 'Atanmadı'}</span>
        </div>

        <div class="task-actions admin-only" style="display: flex; justify-content: space-between; gap: 8px;">
          <button class="btn btn-sm btn-secondary" onclick="app.moveTaskStatus('${task.id}', 'prev')" title="Önceki Sütuna Taşı">← Önceki</button>
          <button class="btn btn-sm btn-secondary" onclick="app.moveTaskStatus('${task.id}', 'next')" title="Sonraki Sütuna Taşı">Sonraki →</button>
        </div>
      </div>
    `;
  }

  // HTML5 Drag & Drop Mantığı
  dragTask(event, taskId) {
    if (!this.isAdmin) {
      event.preventDefault();
      return false;
    }
    event.dataTransfer.setData('text/plain', taskId);
  }
  allowDrop(event) {
    if (!this.isAdmin) return;
    event.preventDefault();
  }
  dropTask(event, newStatus) {
    event.preventDefault();
    if (!this.checkAdminPermission()) return;
    const taskId = event.dataTransfer.getData('text/plain');
    if (taskId) {
      this.updateTaskStatus(taskId, newStatus);
    }
  }

  moveTaskStatus(taskId, direction) {
    if (!this.checkAdminPermission()) return;
    const statuses = ['todo', 'doing', 'testing', 'done'];
    const task = this.data.tasks.find(t => t.id === taskId);
    if (!task) return;

    let currentIndex = statuses.indexOf(task.status);
    if (direction === 'next' && currentIndex < statuses.length - 1) {
      this.updateTaskStatus(taskId, statuses[currentIndex + 1]);
    } else if (direction === 'prev' && currentIndex > 0) {
      this.updateTaskStatus(taskId, statuses[currentIndex - 1]);
    }
  }

  updateTaskStatus(taskId, newStatus) {
    if (!this.checkAdminPermission()) return;
    const task = this.data.tasks.find(t => t.id === taskId);
    if (task) {
      task.status = newStatus;
      this.saveData();
      this.render();
      this.showToast(`Görev durumu güncellendi: ${newStatus.toUpperCase()}`, 'info');
    }
  }

  openTaskModal(taskId = null) {
    const modal = document.getElementById('modal-task');
    const form = document.getElementById('form-task');
    const titleEl = document.getElementById('modal-task-title');

    // Projeler listesini doldur
    const projSelect = document.getElementById('task-project');
    if (projSelect) {
      projSelect.innerHTML = this.data.projects.map(p => `<option value="${p.id}">${p.title} (${p.schoolLevel})</option>`).join('');
    }

    // Öğrenci listesini doldur ve görevin disiplinine uygun olanları tavsiye et
    const discSelect = document.getElementById('task-discipline');
    const studentSelect = document.getElementById('task-assigned');
    const currentDisc = discSelect ? discSelect.value : 'software';

    const updateTaskStudentOptions = (disc) => {
      if (!studentSelect) return;
      const recStudents = this.getRecommendedStudentsForDiscipline(disc);
      const recIds = recStudents.map(s => s.id);
      const prevVal = studentSelect.value;

      studentSelect.innerHTML = `<option value="">Öğrenci / Öğretmen Seçin</option>` + 
        this.data.students.map(s => {
          const isRec = recIds.includes(s.id);
          return `<option value="${s.fullName}">${isRec ? '⭐ [ÖNERİLEN] ' : ''}${s.fullName} (${s.schoolLevel})</option>`;
        }).join('');

      if (prevVal) studentSelect.value = prevVal;
    };

    updateTaskStudentOptions(currentDisc);
    if (discSelect) {
      discSelect.onchange = (e) => updateTaskStudentOptions(e.target.value);
    }

    if (taskId) {
      const t = this.data.tasks.find(x => x.id === taskId);
      if (t) {
        if (titleEl) titleEl.textContent = 'Görev Düzenle';
        document.getElementById('task-id').value = t.id;
        document.getElementById('task-title').value = t.title;
        if (projSelect) projSelect.value = t.projectId;
        document.getElementById('task-discipline').value = t.discipline;
        document.getElementById('task-priority').value = t.priority;
        document.getElementById('task-status').value = t.status;
        document.getElementById('task-duedate').value = t.dueDate || '';
        const weekSelect = document.getElementById('task-week'); if (weekSelect) weekSelect.value = t.week || '';
        const taskDesc = document.getElementById('task-desc');
        if (taskDesc) taskDesc.value = t.description || '';
      }
    } else {
      if (titleEl) titleEl.textContent = 'Yeni Görev Ekle';
      if (form) form.reset();
      document.getElementById('task-id').value = '';
    }

    if (modal) modal.classList.add('active');
  }

  deleteTask(id) {
    if (confirm('Bu görevi silmek istediğinize emin misiniz?')) {
      this.data.tasks = this.data.tasks.filter(t => t.id !== id);
      this.saveData();
      this.render();
      this.showToast('Görev silindi.', 'warning');
    }
  }

  // 7. YARIŞMALAR VE KONTROL LİSTESİ
  renderCompetitions() {
    const container = document.getElementById('tab-competitions');
    const comps = this.data.competitions || [];

    if (!comps || comps.length === 0) {
      container.innerHTML = `
        <div class="section-header">
          <div class="section-title" style="white-space: nowrap; font-size: clamp(0.95rem, 2.2vw, 1.45rem);">🏆 Yarışma Takvimi ve Rapor Teslimleri <span>(0)</span></div>
          <div class="filter-bar">
            <button class="btn btn-primary admin-only" onclick="app.openCompetitionModal()">+ Yeni Yarışma Ekle</button>
          </div>
        </div>

        <div class="empty-state-card" style="text-align: center; padding: 48px 20px; background: var(--bg-card); border: 1px dashed var(--border-color); border-radius: var(--radius-lg); margin-top: 14px;">
          <div style="font-size: 3.2rem; margin-bottom: 12px;">🏆</div>
          <h3 style="font-size: 1.25rem; font-weight: 800; color: var(--text-main); margin-bottom: 8px;">Kayıtlı Yarışma Bulunmuyor</h3>
          <p style="font-size: 0.88rem; color: var(--text-muted); max-width: 480px; margin: 0 auto 20px; line-height: 1.5;">
            Takviminizde henüz kayıtlı bir yarışma yok. Yeni yarışma ekleyebilir veya Yönetim Panelinden örnek yarışmaları (MEB Robot, TEKNOFEST) yükleyebilirsiniz.
          </p>
          <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
            <button class="btn btn-primary admin-only" onclick="app.openCompetitionModal()">+ Yeni Yarışma Ekle</button>
            <a href="admin.html" class="btn btn-secondary">💾 Yönetim Paneli & Örnek Veri</a>
          </div>
        </div>
      `;
      return;
    }

    const bagItems = this.data.travelBagChecklist || [];
    const bagTotal = bagItems.length;
    const bagDone = bagItems.filter(i => i.checked).length;
    const bagPct = bagTotal > 0 ? Math.round((bagDone / bagTotal) * 100) : 0;

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title" style="white-space: nowrap; font-size: clamp(0.95rem, 2.2vw, 1.45rem);">🏆 Yarışma Takvimi ve Rapor Teslimleri <span>(${comps.length})</span></div>
        <div class="filter-bar">
          <button class="btn btn-primary admin-only" onclick="app.openCompetitionModal()">+ Yeni Yarışma Ekle</button>
        </div>
      </div>

      <!-- 🎒 YARIŞMA ÇANTASI HAZIRLIK BANNERI -->
      <div class="card" style="margin-bottom: 24px; padding: 14px 18px; border: 1px solid rgba(245, 158, 11, 0.3); background: linear-gradient(135deg, rgba(245, 158, 11, 0.08), rgba(59, 130, 246, 0.06)); border-radius: var(--radius-lg); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <div style="font-size: 2rem; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; background: var(--bg-card); border-radius: var(--radius-md); border: 1px solid var(--border-color);">🎒</div>
          <div>
            <div style="font-size: 0.95rem; font-weight: 800; color: var(--text-main);">Turnuva & Yarışma Çantası Hazırlık Durumu</div>
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 2px;">Turnuva sabahı atölyeden eksiksiz çıkmak için ekipman kontrol listesi</div>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 14px; flex-wrap: wrap;">
          <div style="text-align: right;">
            <div style="font-size: 0.92rem; font-weight: 800; color: ${bagPct === 100 ? '#10b981' : '#f59e0b'};">${bagDone}/${bagTotal} Ekipman Hazır (%${bagPct})</div>
            <div style="width: 140px; height: 6px; background: rgba(0,0,0,0.1); border-radius: 4px; overflow: hidden; margin-top: 4px;">
              <div style="width: ${bagPct}%; height: 100%; background: linear-gradient(90deg, #3b82f6, #10b981);"></div>
            </div>
          </div>
          <a href="admin.html" class="btn btn-sm btn-secondary" style="font-size: 0.78rem; text-decoration: none; padding: 6px 12px; white-space: nowrap;">
            📋 Çantayı Yönet & A4 Yazdır →
          </a>
        </div>
      </div>

      <div class="grid-2">
        ${comps.map(c => this.createCompetitionCardHtml(c)).join('')}
      </div>
    `;
  }

  createCompetitionCardHtml(c) {
    return `
      <div class="card competition-card">
        <div class="comp-header">
          <div>
            <h3 style="font-size: 1.2rem; font-weight: 800; color: var(--text-main);">${c.title}</h3>
            <div style="font-size: 0.82rem; color: var(--text-muted); margin-top: 2px;">🏢 ${c.organizer}</div>
          </div>
          <span class="badge-status status-coding">
            ${c.targetLevel ? c.targetLevel.join(', ') : 'Tüm Okullar'}
          </span>
        </div>

        <div class="comp-dates">
          <div>
            <div style="font-size: 0.7rem; color: var(--text-muted);">YARIŞMA TARİHİ</div>
            <div style="font-weight: 700; color: var(--accent-cyan);">📅 ${this.formatDateTR(c.date)}</div>
          </div>
          <div>
            <div style="font-size: 0.7rem; color: var(--text-muted);">RAPOR TESLİM TARİHİ</div>
            <div style="font-weight: 700; color: var(--accent-amber);">📄 ${this.formatDateTR(c.reportDeadline)}</div>
          </div>
        </div>

        <details class="comp-checklist-accordion" style="margin-top: 10px; border: 1px solid var(--border-color); border-radius: var(--radius-md); background: var(--bg-card-inner); padding: 8px 12px;">
          <summary style="font-size: 0.84rem; font-weight: 700; color: var(--text-main); cursor: pointer; user-select: none; display: flex; align-items: center; justify-content: space-between;">
            <span>📋 Rapor & Şartname Kontrol Listesi (${c.checklist ? c.checklist.filter(i => i.done).length + '/' + c.checklist.length : 0})</span>
            <span style="font-size: 0.75rem; color: var(--text-muted);">▼ Göster / Gizle</span>
          </summary>
          <div class="comp-checklist" style="display: flex; flex-direction: column; gap: 6px; margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--border-color);">
            ${c.checklist && c.checklist.length > 0 ? c.checklist.map(item => `
              <div class="check-item ${item.done ? 'done' : ''}" onclick="app.toggleChecklistItem('${c.id}', '${item.id}')" style="cursor: pointer; display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; background: var(--bg-card); border-radius: var(--radius-md); border: 1px solid var(--border-color);">
                <div style="display: flex; align-items: center; gap: 8px;">
                  <span style="font-size: 1.1rem; line-height: 1;">${item.done ? '☑️' : '⏹️'}</span>
                  <span style="font-size: 0.82rem; ${item.done ? 'text-decoration: line-through; opacity: 0.75;' : 'color: var(--text-main); font-weight: 600;'}">${this.escapeHtml(item.text)}</span>
                </div>
                <span style="font-size: 0.75rem; color: var(--accent-cyan); background: rgba(56, 189, 248, 0.12); padding: 3px 8px; border-radius: var(--radius-full); border: 1px solid rgba(56, 189, 248, 0.25); font-weight: 700; white-space: nowrap; margin-left: 8px;">📅 ${this.formatDateTR(item.date || c.reportDeadline || c.date)}</span>
              </div>
            `).join('') : '<span style="font-size:0.78rem; color:var(--text-muted);">Kontrol maddesi henüz eklenmedi.</span>'}
          </div>
        </details>

        <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--border-color); flex-wrap: wrap;">
          <button class="btn btn-sm btn-secondary" onclick="app.exportCompetitionCalendarICS('${c.id}')" title="Takvim Dosyası (.ics) İndir">📅 Takvim (.ics)</button>
          <button class="btn btn-sm btn-secondary admin-only" onclick="app.openCompetitionModal('${c.id}')">Düzenle</button>
          <button class="btn btn-sm btn-danger admin-only" onclick="app.deleteCompetition('${c.id}')">Sil</button>
        </div>
      </div>
    `;
  }

  toggleChecklistItem(compId, itemId) {
    if (!this.checkAdminPermission()) return;
    const comp = this.data.competitions.find(c => c.id === compId);
    if (comp && comp.checklist) {
      const item = comp.checklist.find(i => i.id === itemId);
      if (item) {
        item.done = !item.done;
        this.saveData();
        this.render();
      }
    }
  }

  addChecklistItemRow(text = '', date = '', done = false, itemId = '') {
    const container = document.getElementById('comp-checklist-editor');
    if (!container) return;

    const row = document.createElement('div');
    row.className = 'checklist-edit-row';
    row.style.cssText = 'display: flex; gap: 8px; align-items: center; background: var(--bg-card-inner); padding: 6px 10px; border-radius: var(--radius-md); border: 1px solid var(--border-color);';

    row.innerHTML = `
      <input type="hidden" class="item-id" value="${itemId || ''}">
      <input type="checkbox" class="item-done" ${done ? 'checked' : ''} style="width: 18px; height: 18px; cursor: pointer; flex-shrink: 0;" title="Tamamlandı olarak işaretle">
      <input type="text" class="form-control item-text" value="${(text || '').replace(/"/g, '&quot;')}" placeholder="Madde açıklaması (Örn: Şartname Okundu)..." style="flex: 1;" required>
      <input type="date" class="form-control item-date" value="${date || ''}" style="width: 135px; flex-shrink: 0;" title="Hedef / Son Tarih">
      <button type="button" class="btn btn-sm btn-danger" onclick="this.parentElement.remove()" style="padding: 4px 8px;" title="Maddeyi Sil">🗑️</button>
    `;

    container.appendChild(row);
  }

  openCompetitionModal(compId = null) {
    if (!this.checkAdminPermission()) return;
    const modal = document.getElementById('modal-competition');
    const form = document.getElementById('form-competition');
    const titleEl = document.getElementById('modal-comp-title');
    const editor = document.getElementById('comp-checklist-editor');

    if (editor) editor.innerHTML = '';

    if (compId) {
      const c = this.data.competitions.find(x => x.id === compId);
      titleEl.textContent = 'Yarışma Düzenle';
      document.getElementById('comp-id').value = c.id;
      document.getElementById('comp-title').value = c.title;
      document.getElementById('comp-organizer').value = c.organizer;
      document.getElementById('comp-date').value = c.date;
      document.getElementById('comp-reportdate').value = c.reportDeadline;
      document.getElementById('comp-location').value = c.location || '';

      if (c.checklist && c.checklist.length > 0) {
        c.checklist.forEach(item => {
          this.addChecklistItemRow(item.text, item.date || '', item.done || false, item.id || '');
        });
      } else {
        this.addChecklistItemRow('', '', false, '');
      }
    } else {
      titleEl.textContent = 'Yeni Yarışma Ekle';
      if (form) form.reset();
      document.getElementById('comp-id').value = '';
      this.addChecklistItemRow('', '', false, '');
    }

    if (modal) modal.classList.add('active');
  }

  saveCompetitionFromForm(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission()) return;

    const id = document.getElementById('comp-id').value;
    const title = document.getElementById('comp-title').value;
    const organizer = document.getElementById('comp-organizer').value;
    const date = document.getElementById('comp-date').value;
    const reportDeadline = document.getElementById('comp-reportdate').value;
    const location = document.getElementById('comp-location').value;

    // Kontrol listesi maddelerini topla
    const checklist = [];
    const rows = document.querySelectorAll('#comp-checklist-editor .checklist-edit-row');
    rows.forEach((r, idx) => {
      const itemText = r.querySelector('.item-text').value.trim();
      const itemDate = r.querySelector('.item-date').value;
      const itemDone = r.querySelector('.item-done').checked;
      const itemIdInput = r.querySelector('.item-id');
      const itemId = (itemIdInput && itemIdInput.value) ? itemIdInput.value : ('citem-' + Date.now() + '-' + idx);

      if (itemText) {
        checklist.push({
          id: itemId,
          text: itemText,
          date: itemDate,
          done: itemDone
        });
      }
    });

    if (id) {
      const c = this.data.competitions.find(x => x.id === id);
      if (c) {
        c.title = title;
        c.organizer = organizer;
        c.date = date;
        c.reportDeadline = reportDeadline;
        c.location = location;
        c.checklist = checklist;
      }
      this.showToast('Yarışma ve kontrol listesi güncellendi.', 'success');
    } else {
      const newId = 'comp-' + (Date.now());
      this.data.competitions.push({
        id: newId,
        title,
        organizer,
        date,
        reportDeadline,
        location,
        categories: ['Genel'],
        checklist
      });
      this.showToast('Yeni yarışma takvime eklendi!', 'success');
    }

    this.saveData();
    this.closeAllModals();
    this.render();
  }

  deleteCompetition(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu yarışmayı silmek istediğinize emin misiniz?')) {
      this.data.competitions = this.data.competitions.filter(c => c.id !== id);
      this.saveData();
      this.render();
      this.showToast('Yarışma silindi.', 'warning');
    }
  }

  // 8. ATÖLYE ENVANTERİ
  renderInventory() {
    const container = document.getElementById('tab-inventory');
    if (!container) return;

    const items = this.data.inventory || [];
    
    // Stok İstatistikleri Hesabı
    const totalItems = items.length;
    const okCount = items.filter(i => (i.totalStock - i.usedStock) > 2).length;
    const lowCount = items.filter(i => (i.totalStock - i.usedStock) <= 2 && (i.totalStock - i.usedStock) > 0).length;
    const emptyCount = items.filter(i => (i.totalStock - i.usedStock) <= 0).length;

    // Aktif Filtre & Görünüm Modu
    this.selectedInvCategory = this.selectedInvCategory || 'Tümü';
    this.inventoryViewMode = this.inventoryViewMode || 'grid';
    this.inventorySearchQuery = this.inventorySearchQuery || '';

    // Kategorileri Dinamik Topla
    const categories = ['Tümü', ...new Set(items.map(i => i.category || 'Genel'))];

    // Filtrelenmiş Parçalar
    const filteredItems = items.filter(i => {
      let matchesCategory = true;
      if (this.selectedInvCategory === 'AZALAN') {
        matchesCategory = (i.totalStock - i.usedStock) <= 2 && (i.totalStock - i.usedStock) > 0;
      } else if (this.selectedInvCategory === 'TUKENDI') {
        matchesCategory = (i.totalStock - i.usedStock) <= 0;
      } else if (this.selectedInvCategory !== 'Tümü') {
        matchesCategory = i.category === this.selectedInvCategory;
      }

      const q = this.inventorySearchQuery.toLowerCase();
      const matchesSearch = !q || i.name.toLowerCase().includes(q) || (i.category && i.category.toLowerCase().includes(q)) || (i.location && i.location.toLowerCase().includes(q));
      return matchesCategory && matchesSearch;
    });

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">📦 Atölye Malzeme ve Envanter Takibi <span>(${filteredItems.length}/${totalItems})</span></div>
        <div class="filter-bar">
          <button class="btn btn-primary admin-only" onclick="app.openInventoryModal()">+ Yeni Malzeme Ekle</button>
        </div>
      </div>

      <!-- 4'lü Özet İstatistik Metrik Kartları (2 Sütunlu Grid - SADELEŞTİRİLMİŞ) -->
      <div class="dashboard-metrics-grid" style="margin-bottom: 24px;">
        <div class="card metric-card" style="cursor: pointer;" onclick="app.filterInventoryByCategory('Tümü')">
          <div class="metric-icon" style="background: rgba(59, 130, 246, 0.15); color: #3b82f6;">📦</div>
          <div class="metric-info">
            <h4>Toplam Kalem Sayısı</h4>
            <div class="value">${totalItems}</div>
          </div>
        </div>

        <div class="card metric-card">
          <div class="metric-icon" style="background: rgba(16, 185, 129, 0.15); color: #10b981;">🟢</div>
          <div class="metric-info">
            <h4>Yeterli Stoklu</h4>
            <div class="value" style="color: var(--accent-emerald);">${okCount}</div>
          </div>
        </div>

        <div class="card metric-card" style="cursor: pointer;" onclick="app.filterInventoryByCategory('AZALAN')">
          <div class="metric-icon" style="background: rgba(245, 158, 11, 0.15); color: #f59e0b;">⚠️</div>
          <div class="metric-info">
            <h4>Kritik / Azalan</h4>
            <div class="value" style="color: var(--accent-amber);">${lowCount}</div>
          </div>
        </div>

        <div class="card metric-card" style="cursor: pointer;" onclick="app.filterInventoryByCategory('TUKENDI')">
          <div class="metric-icon" style="background: rgba(244, 63, 94, 0.15); color: #f43f5e;">🚫</div>
          <div class="metric-info">
            <h4>Tükenen Stoklar</h4>
            <div class="value" style="color: var(--accent-rose);">${emptyCount}</div>
          </div>
        </div>
      </div>

      <!-- Arama Kutusu (Sadece Arama Inputu) -->
      <div class="card" style="margin-bottom: 24px; padding: 14px 18px;">
        <input type="text" class="search-input" style="width: 100%;" value="${this.escapeHtml(this.inventorySearchQuery)}" placeholder="🔍 Malzeme adı veya çekmece ara..." oninput="app.onInventorySearchInput(this.value)">
      </div>

      <!-- ENVANTER KARTLARI GRID -->
      <div class="grid-3">
        ${filteredItems.length > 0 ? filteredItems.map(item => this.createInventoryCardHtml(item)).join('') : `
          <div style="grid-column: span 3; text-align: center; color: var(--text-muted); padding: 40px; background: var(--bg-card); border-radius: var(--radius-lg); border: 1px dashed var(--border-color);">
            🔍 Seçilen filtreye uygun malzeme bulunamadı.
          </div>
        `}
      </div>
    `;
  }

  setInventoryViewMode(mode) {
    this.inventoryViewMode = mode;
    this.renderInventory();
  }

  filterInventoryByCategory(category) {
    this.selectedInvCategory = category;
    this.renderInventory();
  }

  onInventorySearchInput(query) {
    this.inventorySearchQuery = query;
    this.renderInventory();
  }

  createInventoryCardHtml(item) {
    const remaining = item.totalStock - item.usedStock;
    let stockBadgeClass = 'stock-ok';
    let stockText = `${remaining} / ${item.totalStock} ${this.escapeHtml(item.unit)}`;
    let percent = item.totalStock > 0 ? Math.min(100, Math.round((remaining / item.totalStock) * 100)) : 0;
    let barColor = percent <= 0 ? 'var(--accent-rose)' : percent <= 30 ? 'var(--accent-amber)' : 'var(--accent-emerald)';

    if (remaining <= 0) {
      stockBadgeClass = 'stock-empty';
      stockText = `TÜKENDİ (0 ${this.escapeHtml(item.unit)})`;
    } else if (remaining <= 2) {
      stockBadgeClass = 'stock-low';
      stockText = `AZALDI (${remaining} ${this.escapeHtml(item.unit)})`;
    }

    return `
      <div class="card inventory-card" style="display: flex; flex-direction: column; justify-content: space-between; gap: 14px;">
        <div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; gap: 8px;">
            <span class="badge-disc disc-software" style="font-size: 0.72rem;">📂 ${this.escapeHtml(item.category || 'Genel')}</span>
            <span class="stock-badge ${stockBadgeClass}" style="font-size: 0.72rem; padding: 2px 8px;">${stockText}</span>
          </div>

          <h3 style="font-size: 1.1rem; font-weight: 800; color: var(--text-main); margin-bottom: 6px;">${this.escapeHtml(item.name)}</h3>
          
          <div style="font-size: 0.8rem; color: var(--text-muted); display: flex; align-items: center; gap: 6px; margin-bottom: 12px;">
            📍 <span>${this.escapeHtml(item.location || 'Atölye Depo')}</span>
          </div>

          <!-- İlerleme Çubuğu (Stok Doluluk) -->
          <div style="margin-bottom: 10px;">
            <div style="display: flex; justify-content: space-between; font-size: 0.72rem; color: var(--text-muted); font-weight: 700; margin-bottom: 4px;">
              <span>Kalan Stok Oranı</span>
              <span style="color: ${barColor};">%${percent}</span>
            </div>
            <div class="progress-bar-bg" style="height: 6px;">
              <div class="progress-bar-fill" style="width: ${percent}%; background: ${barColor};"></div>
            </div>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--border-color); padding-top: 10px;">
          <button class="btn btn-sm btn-secondary" style="width: 100%; font-size: 0.78rem;" onclick="app.showInventoryUsageDetails('${this.escapeHtml(item.id)}')">
            🔍 Proje Kullanımlarını Gör
          </button>

          <div class="admin-only" style="display: flex; gap: 6px;">
            <button class="btn btn-sm btn-secondary" style="flex: 1;" onclick="app.adjustStock('${this.escapeHtml(item.id)}', 1)" title="Stok Artır">+ Stok</button>
            <button class="btn btn-sm btn-secondary" style="flex: 1;" onclick="app.adjustStock('${this.escapeHtml(item.id)}', -1)" title="Stok Azalt">- Stok</button>
            <button class="btn btn-sm btn-secondary" onclick="app.openInventoryModal('${this.escapeHtml(item.id)}')">✏️</button>
            <button class="btn btn-sm btn-danger" onclick="app.deleteInventoryItem('${this.escapeHtml(item.id)}')">🗑️</button>
          </div>
        </div>
      </div>
    `;
  }

  createInventoryRowHtml(item) {
    const remaining = item.totalStock - item.usedStock;
    let stockBadgeClass = 'stock-ok';
    let stockText = `${remaining} / ${item.totalStock} ${this.escapeHtml(item.unit)}`;

    if (remaining <= 0) {
      stockBadgeClass = 'stock-empty';
      stockText = `TÜKENDİ (0 ${this.escapeHtml(item.unit)})`;
    } else if (remaining <= 2) {
      stockBadgeClass = 'stock-low';
      stockText = `AZALDI (${remaining} ${this.escapeHtml(item.unit)})`;
    }

    return `
      <tr>
        <td>
          <div style="font-weight: 700; color: var(--text-main);">${this.escapeHtml(item.name)}</div>
        </td>
        <td><span class="badge-disc disc-software">${this.escapeHtml(item.category)}</span></td>
        <td><span class="stock-badge ${stockBadgeClass}">${stockText}</span></td>
        <td style="color: var(--text-muted); font-size: 0.82rem;">📍 ${this.escapeHtml(item.location || 'Atölye')}</td>
        <td style="font-size: 0.8rem; color: var(--text-muted);">
          <button class="btn btn-sm btn-secondary" style="padding: 2px 8px; font-size: 0.75rem;" onclick="app.showInventoryUsageDetails('${this.escapeHtml(item.id)}')" title="Kullanımları Gör">🔍 Proje Kullanımları</button>
        </td>
        <td class="admin-only">
          <div style="display: flex; gap: 4px;">
            <button class="btn btn-sm btn-secondary" onclick="app.adjustStock('${this.escapeHtml(item.id)}', 1)" title="Stok Artır">+</button>
            <button class="btn btn-sm btn-secondary" onclick="app.adjustStock('${this.escapeHtml(item.id)}', -1)" title="Stok Azalt">-</button>
            <button class="btn btn-sm btn-secondary" onclick="app.openInventoryModal('${this.escapeHtml(item.id)}')">Düzenle</button>
            <button class="btn btn-sm btn-danger" onclick="app.deleteInventoryItem('${this.escapeHtml(item.id)}')">Sil</button>
          </div>
        </td>
      </tr>
    `;
  }

  showInventoryUsageDetails(itemId) {
    const item = this.data.inventory.find(i => i.id === itemId);
    if (!item) return;

    const modal = document.getElementById('modal-inventory-details');
    const titleEl = document.getElementById('inv-detail-title');
    const bodyEl = document.getElementById('inv-detail-body');

    if (titleEl) titleEl.textContent = `📦 ${item.name} - Detaylar & Kullanım`;

    // Projeler arasında bu malzemenin nerelerde ve kaç tane kullanıldığını bul
    const projectUsages = [];
    this.data.projects.forEach(p => {
      if (p.assignedComponents && p.assignedComponents.length > 0) {
        const found = p.assignedComponents.find(c => c.name.toLowerCase().trim() === item.name.toLowerCase().trim());
        if (found) {
          projectUsages.push({
            projectTitle: p.title,
            projectId: p.id,
            qty: found.qty
          });
        }
      }
    });

    const remaining = item.totalStock - item.usedStock;

    if (bodyEl) {
      bodyEl.innerHTML = `
        <div style="background: var(--bg-card-inner); padding: 14px; border-radius: var(--radius-md); border: 1px solid var(--border-color); margin-bottom: 16px;">
          <div style="font-weight: 800; font-size: 1.1rem; color: var(--text-main);">${this.escapeHtml(item.name)}</div>
          <div style="font-size: 0.82rem; color: var(--accent-cyan); font-weight: 700; margin-top: 2px;">📂 Kategori: ${this.escapeHtml(item.category)} | 📍 Konum: ${this.escapeHtml(item.location || 'Atölye')}</div>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-top: 12px; text-align: center;">
            <div style="background: var(--bg-card); padding: 8px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
              <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700;">TOPLAM STOK</div>
              <div style="font-size: 1.1rem; font-weight: 800; color: var(--text-main);">${item.totalStock} ${this.escapeHtml(item.unit)}</div>
            </div>
            <div style="background: var(--bg-card); padding: 8px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
              <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700;">KULLANILAN</div>
              <div style="font-size: 1.1rem; font-weight: 800; color: var(--accent-amber);">${item.usedStock} ${this.escapeHtml(item.unit)}</div>
            </div>
            <div style="background: var(--bg-card); padding: 8px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
              <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700;">KALAN STOK</div>
              <div style="font-size: 1.1rem; font-weight: 800; color: var(--accent-emerald);">${remaining} ${this.escapeHtml(item.unit)}</div>
            </div>
          </div>
        </div>

        <h4 style="font-size: 0.95rem; font-weight: 800; color: var(--text-main); margin-bottom: 10px;">🤖 Kullanıldığı Projeler ve Miktarları:</h4>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${projectUsages.length > 0 ? projectUsages.map(u => `
            <div style="background: var(--bg-card-inner); padding: 10px 14px; border-radius: var(--radius-md); border: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center;">
              <div>
                <strong style="color: var(--text-main); font-size: 0.9rem;">${this.escapeHtml(u.projectTitle)}</strong>
              </div>
              <span class="stock-badge stock-ok" style="font-size: 0.82rem; font-weight: 800;">${u.qty} Adet Kullanılıyor</span>
            </div>
          `).join('') : '<div style="font-size:0.85rem; color:var(--text-muted); padding: 10px; background: var(--bg-card-inner); border-radius: var(--radius-md);">Henüz hiçbir projeye tahsis edilmedi.</div>'}
        </div>
      `;
    }

    if (modal) modal.classList.add('active');
  }

  adjustStock(itemId, delta) {
    if (!this.checkAdminPermission()) return;
    const item = this.data.inventory.find(i => i.id === itemId);
    if (item) {
      item.totalStock = Math.max(0, item.totalStock + delta);
      this.saveData();
      this.render();
      this.showToast(`Stok güncellendi: ${item.name}`, 'info');
    }
  }

  filterInventoryTable(query) {
    const tbody = document.getElementById('inventory-tbody');
    const q = query.toLowerCase();
    const filtered = this.data.inventory.filter(i => i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q));
    tbody.innerHTML = filtered.map(item => this.createInventoryRowHtml(item)).join('');
  }

  openInventoryModal(itemId = null) {
    if (!this.checkAdminPermission()) return;
    const modal = document.getElementById('modal-inventory');
    const form = document.getElementById('form-inventory');
    const titleEl = document.getElementById('modal-inv-title');

    if (itemId) {
      const i = this.data.inventory.find(x => x.id === itemId);
      titleEl.textContent = 'Malzeme Düzenle';
      document.getElementById('inv-id').value = i.id;
      document.getElementById('inv-name').value = i.name;
      document.getElementById('inv-category').value = i.category;
      document.getElementById('inv-totalstock').value = i.totalStock;
      document.getElementById('inv-usedstock').value = i.usedStock;
      document.getElementById('inv-unit').value = i.unit;
      document.getElementById('inv-location').value = i.location || '';
    } else {
      titleEl.textContent = 'Yeni Malzeme Ekle';
      form.reset();
      document.getElementById('inv-id').value = '';
    }

    modal.classList.add('active');
  }

  deleteInventoryItem(id) {
    if (confirm('Bu malzemeyi listeden silmek istediğinize emin misiniz?')) {
      this.data.inventory = this.data.inventory.filter(i => i.id !== id);
      this.saveData();
      this.render();
      this.showToast('Malzeme silindi.', 'warning');
    }
  }

  // 9. ÖĞRENCİ & TAKIM YETENEKLERİ
  renderStudents() {
    const container = document.getElementById('tab-students');
    const students = this.data.students || [];

    if (!students || students.length === 0) {
      container.innerHTML = `
        <div class="section-header">
          <div class="section-title">👥 Öğrenciler ve Yetenek Havuzu <span>(0)</span></div>
          <div class="filter-bar">
            <button class="btn btn-primary admin-only" onclick="app.openStudentModal()">+ Yeni Öğrenci Ekle</button>
          </div>
        </div>

        <div class="empty-state-card" style="text-align: center; padding: 48px 20px; background: var(--bg-card); border: 1px dashed var(--border-color); border-radius: var(--radius-lg); margin-top: 14px;">
          <div style="font-size: 3.2rem; margin-bottom: 12px;">👥</div>
          <h3 style="font-size: 1.25rem; font-weight: 800; color: var(--text-main); margin-bottom: 8px;">Takım Listesi Boş</h3>
          <p style="font-size: 0.88rem; color: var(--text-muted); max-width: 480px; margin: 0 auto 20px; line-height: 1.5;">
            Henüz sisteme kayıtlı öğrenci veya takım üyesi bulunmuyor. Yeni öğrenci kaydı oluşturabilir veya örnek takım listesini yükleyebilirsiniz.
          </p>
          <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
            <button class="btn btn-primary admin-only" onclick="app.openStudentModal()">+ Yeni Öğrenci Ekle</button>
            <a href="admin.html" class="btn btn-secondary">💾 Yönetim Paneli & Örnek Veri</a>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">👥 Öğrenciler ve Yetenek Havuzu <span>(${students.length})</span></div>
        <div class="filter-bar">
          <button class="btn btn-primary admin-only" onclick="app.openStudentModal()">+ Yeni Öğrenci Ekle</button>
        </div>
      </div>

      <div class="grid-3">
        ${students.map(s => this.createStudentCardHtml(s)).join('')}
      </div>
    `;
  }

  createStudentCardHtml(s) {
    const studentProjects = this.data.projects.filter(p => p.assignedStudents && p.assignedStudents.includes(s.id));
    const badges = s.badges || ['Lehim Ustası 🛠️'];

    return `
      <div class="card student-card">
        <div class="student-avatar">${s.fullName.substring(0, 2).toUpperCase()}</div>
        <div class="student-info" style="flex: 1;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start;">
            <h4>${s.fullName}</h4>
          </div>
          <div style="font-size: 0.78rem; color: var(--accent-cyan); margin-top: 2px;">🎓 ${s.grade || 'Sınıf Belirtilmedi'} • ${s.role || 'Takım Üyesi'}</div>

          <!-- KAZANILAN ÖĞRENCİ ROZETLERİ (SİLİNEBİLİR) -->
          <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px;">
            ${badges.map(b => `
              <span class="badge-award-pill">
                ${b}
                <button class="admin-only" style="background: none; border: none; color: var(--accent-rose); font-weight: 800; cursor: pointer; margin-left: 4px; padding: 0;" onclick="app.removeStudentBadge('${s.id}', '${b.replace(/'/g, "\\'")}')" title="Rozeti Sil">×</button>
              </span>
            `).join('')}
          </div>

          <div class="skills-tags" style="margin-top: 6px;">
            ${s.skills ? s.skills.map(sk => `<span class="skill-tag">${sk}</span>`).join('') : ''}
          </div>

          <!-- Görevli Olduğu Projeler -->
          <div style="margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--border-color);">
            <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase;">🤖 GÖREVLİ OLDUĞU PROJELER (${studentProjects.length})</div>
            <div style="display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px;">
              ${studentProjects.length > 0 ? studentProjects.map(p => `
                <button onclick="app.openProjectDetailView('${p.id}')" class="file-chip" style="font-size: 0.75rem; border: none; cursor: pointer;">
                  🤖 ${p.title}
                </button>
              `).join('') : '<span style="color: var(--text-muted); font-size: 0.78rem;">Henüz bir projeye atanmadı</span>'}
            </div>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-top: 14px;">
            <select class="form-control admin-only" style="font-size: 0.72rem; padding: 4px 6px; width: 130px;" onchange="if(this.value){app.awardStudentBadge('${s.id}', this.value); this.value='';}">
              <option value="">+ Rozet Ver</option>
              <option value="Lehim Ustası 🛠️">Lehim Ustası 🛠️</option>
              <option value="Yazılım Mimarı 💻">Yazılım Mimarı 💻</option>
              <option value="Pist Rekortmeni 🏆">Pist Rekortmeni 🏆</option>
              <option value="Devre Tasarımcısı ⚡">Devre Tasarımcısı ⚡</option>
              <option value="Takım Kaptanı 🎗️">Takım Kaptanı 🎗️</option>
            </select>
            <div class="admin-only" style="display: flex; gap: 4px;">
              <button class="btn btn-sm btn-secondary" onclick="app.openStudentModal('${s.id}')">Düzenle</button>
              <button class="btn btn-sm btn-danger" onclick="app.deleteStudent('${s.id}')">Sil</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  openStudentModal(studentId = null) {
    if (!this.checkAdminPermission()) return;
    const modal = document.getElementById('modal-student');
    const form = document.getElementById('form-student');
    const titleEl = document.getElementById('modal-stud-title');

    if (studentId) {
      const s = this.data.students.find(x => x.id === studentId);
      titleEl.textContent = 'Öğrenci Düzenle';
      document.getElementById('stud-id').value = s.id;
      document.getElementById('stud-fullname').value = s.fullName;
      const levelEl = document.getElementById('stud-level'); if (levelEl) levelEl.value = s.schoolLevel || '';
      document.getElementById('stud-grade').value = s.grade || '';
      document.getElementById('stud-role').value = s.role || '';
      document.getElementById('stud-skills').value = s.skills ? s.skills.join(', ') : '';
    } else {
      titleEl.textContent = 'Yeni Öğrenci Ekle';
      form.reset();
      document.getElementById('stud-id').value = '';
    }

    modal.classList.add('active');
  }

  saveStudentFromForm(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission()) return;

    const id = document.getElementById('stud-id').value;
    const fullName = document.getElementById('stud-fullname').value.trim();
    const grade = document.getElementById('stud-grade').value.trim();
    const role = document.getElementById('stud-role').value.trim();
    const skillsRaw = document.getElementById('stud-skills').value;
    const skills = skillsRaw ? skillsRaw.split(',').map(s => s.trim()).filter(Boolean) : [];

    if (id) {
      const s = this.data.students.find(x => x.id === id);
      if (s) {
        s.fullName = fullName;
        s.grade = grade;
        s.role = role;
        s.skills = skills;
      }
      this.showToast('Öğrenci bilgileri güncellendi.', 'success');
    } else {
      const newId = 'stud-' + (Date.now());
      this.data.students.push({
        id: newId,
        fullName,
        grade,
        role,
        skills,
        schoolLevel: 'Lise'
      });
      this.showToast('Yeni öğrenci havuza eklendi!', 'success');
    }

    this.saveData();
    this.closeAllModals();
    this.render();
  }

  deleteStudent(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu öğrenciyi silmek istediğinize emin misiniz?')) {
      this.data.students = this.data.students.filter(s => s.id !== id);
      this.saveData();
      this.render();
      this.showToast('Öğrenci kaydı silindi.', 'warning');
    }
  }

  saveInventoryFromForm(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission()) return;

    const id = document.getElementById('inv-id').value;
    const name = document.getElementById('inv-name').value.trim();
    const category = document.getElementById('inv-category').value;
    const unit = document.getElementById('inv-unit').value || 'Adet';
    const totalStock = parseInt(document.getElementById('inv-totalstock').value) || 0;
    const usedStock = parseInt(document.getElementById('inv-usedstock').value) || 0;
    const location = document.getElementById('inv-location').value.trim();

    if (id) {
      const i = this.data.inventory.find(x => x.id === id);
      if (i) {
        i.name = name;
        i.category = category;
        i.unit = unit;
        i.totalStock = totalStock;
        i.usedStock = usedStock;
        i.location = location;
      }
      this.showToast('Malzeme bilgileri güncellendi.', 'success');
    } else {
      const newId = 'inv-' + (Date.now());
      this.data.inventory.push({
        id: newId,
        name,
        category,
        unit,
        totalStock,
        usedStock,
        location,
        assignedProjects: []
      });
      this.showToast('Yeni malzeme envantere eklendi!', 'success');
    }

    this.saveData();
    this.closeAllModals();
    this.render();
  }

  // 10. VERİ VE AYARLAR
  renderSettings() {
    const container = document.getElementById('tab-settings');

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">⚙️ Veri Yönetimi & Dışa Aktarım</div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 style="font-size: 1.1rem; font-weight: 700; color: var(--text-main); margin-bottom: 8px;">💾 Veri Yedekleme & Aktarım (JSON)</h3>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 16px;">
            Tüm proje, yarışma, görev ve envanter verilerinizi bilgisayarınıza JSON formatında indirebilir veya daha önce aldığınız yedeği geri yükleyebilirsiniz.
          </p>

          <div style="display: flex; gap: 12px; flex-wrap: wrap;">
            <button class="btn btn-primary" onclick="app.exportJSON()">📥 Yedeği İndir (JSON)</button>
            <label class="btn btn-secondary" style="cursor: pointer;">
              📤 Yedek Yükle (JSON)
              <input type="file" accept=".json" onchange="app.importJSON(event)" style="display: none;">
            </label>
          </div>
        </div>

        <div class="card">
          <h3 style="font-size: 1.1rem; font-weight: 700; color: var(--text-main); margin-bottom: 8px;">🖨️ Rapor Yazdır / PDF Al</h3>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 16px;">
            Aktif projeleri ve yarışma rapor checklist'ini yazdırılabilir formatta açın veya PDF olarak saklayın.
          </p>

          <button class="btn btn-cyan" onclick="window.print()">🖨️ Rapor Sayfasını Yazdır / PDF Yap</button>
        </div>

        <div class="card" style="border-color: rgba(244, 63, 94, 0.3);">
          <h3 style="font-size: 1.1rem; font-weight: 700; color: var(--accent-rose); margin-bottom: 8px;">⚠️ Varsayılan Verilere Sıfırla</h3>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 16px;">
            Tüm mevcut verileri siler ve MEB Robot, TEKNOFEST, Robokaratay varsayılan hazır projelerini yeniden yükler.
          </p>

          <button class="btn btn-danger" onclick="app.resetData()">Varsayılan Hazır Verileri Yükle</button>
        </div>
      </div>
    `;
  }

  exportJSON() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(this.data, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", `atolye_pro_yedek_${new Date().toISOString().slice(0,10)}.json`);
    document.body.appendChild(dlAnchorElem);
    dlAnchorElem.click();
    dlAnchorElem.remove();
    this.showToast('Yedek JSON dosyası indirildi.', 'success');
  }

  importJSON(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const importedData = JSON.parse(e.target.result);
        if (importedData.projects && importedData.tasks) {
          this.saveData(importedData);
          this.render();
          this.showToast('Yedek başarıyla geri yüklendi!', 'success');
        } else {
          alert('Geçersiz yedek dosyası formatı!');
        }
      } catch (err) {
        alert('JSON dosyası okunamadı!');
      }
    };
    reader.readAsText(file);
  }

  // 11. FORM SUBMITS & MODAL DİNLERİ
  setupFormSubmissions() {
    // Proje Formu
    document.getElementById('form-project').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('proj-id').value;
      const title = document.getElementById('proj-title').value;
      const level = document.getElementById('proj-level').value;
      const compId = document.getElementById('proj-competition').value;
      const cat = document.getElementById('proj-category').value;
      const projType = document.getElementById('proj-type') ? document.getElementById('proj-type').value : 'standard_robot';
      const status = document.getElementById('proj-status').value;
      const progress = parseInt(document.getElementById('proj-progress').value) || 0;
      const desc = document.getElementById('proj-description').value;

      const studentSelect = document.getElementById('proj-students');
      const selectedStudents = studentSelect ? Array.from(studentSelect.selectedOptions).map(opt => opt.value) : [];

      if (id) {
        const p = this.data.projects.find(x => x.id === id);
        if (p) {
          p.title = title;
          p.schoolLevel = level;
          p.competitionId = compId;
          p.category = cat;
          p.projectType = projType;
          p.status = status;
          p.progress = progress;
          p.description = desc;
          p.assignedStudents = selectedStudents;
        }
      } else {
        const newProj = {
          id: 'proj-' + Date.now(),
          title,
          schoolLevel: level,
          competitionId: compId,
          category: cat,
          projectType: projType,
          status,
          progress,
          description: desc,
          assignedStudents: selectedStudents,
          assignedComponents: []
        };

        if (projType === 'mblock_weekly') {
          newProj.weeklySchedule = Array.from({ length: 12 }, (_, i) => ({
            week: i + 1,
            title: `Hafta ${i + 1} Çalışması & Kod Blokları`,
            done: i < 3,
            notes: i === 0 ? 'Fikir & kural incelemesi' : '-'
          }));
        } else if (projType === 'ai_film') {
          newProj.aiFilmPipeline = [
            { step: 1, name: "📝 1. Senaryo & Storyboard", status: "doing", details: "Prompt mühendisliği ile senaryo yazımı" },
            { step: 2, name: "🎨 2. AI Görsel & Video Üretimi", status: "todo", details: "Midjourney/Runway klip üretimi" },
            { step: 3, name: "🎙️ 3. AI Seslendirme & Müzik", status: "todo", details: "ElevenLabs ve Suno AI müzik" },
            { step: 4, name: "✂️ 4. Kurgu, Montaj & Altyazı", status: "todo", details: "CapCut/Premiere ile birleştirme" },
            { step: 5, name: "🎬 5. Final Render & Telif Kontrolü", status: "todo", details: "4K Master Render & Şartname" }
          ];
        }

        this.data.projects.push(newProj);
      }

      this.saveData();
      this.closeAllModals();
      this.render();
      this.showToast('Proje kaydedildi.', 'success');
    });

    // Görev Formu
    document.getElementById('form-task').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('task-id').value;
      const title = document.getElementById('task-title').value;
      const projId = document.getElementById('task-project').value;
      const disc = document.getElementById('task-discipline').value;
      const priority = document.getElementById('task-priority').value;
      const status = document.getElementById('task-status').value;
      const assigned = document.getElementById('task-assigned').value;
      const dueDate = document.getElementById('task-duedate').value;

      if (id) {
        const t = this.data.tasks.find(x => x.id === id);
        if (t) {
          t.title = title;
          t.projectId = projId;
          t.discipline = disc;
          t.priority = priority;
          t.status = status;
          t.assignedTo = assigned;
          t.dueDate = dueDate;
        }
      } else {
        this.data.tasks.push({
          id: 'task-' + Date.now(),
          title,
          projectId: projId,
          discipline: disc,
          priority,
          status,
          assignedTo: assigned,
          dueDate
        });
      }

      this.saveData();
      this.closeAllModals();
      this.render();
      this.showToast('Görev kaydedildi.', 'success');
    });

    // Yarışma Formu
    document.getElementById('form-competition').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('comp-id').value;
      const title = document.getElementById('comp-title').value;
      const organizer = document.getElementById('comp-organizer').value;
      const date = document.getElementById('comp-date').value;
      const reportDate = document.getElementById('comp-reportdate').value;
      const location = document.getElementById('comp-location').value;

      if (id) {
        const c = this.data.competitions.find(x => x.id === id);
        if (c) {
          c.title = title;
          c.organizer = organizer;
          c.date = date;
          c.reportDeadline = reportDate;
          c.location = location;
        }
      } else {
        this.data.competitions.push({
          id: 'comp-' + Date.now(),
          title,
          organizer,
          date,
          reportDeadline: reportDate,
          location,
          checklist: [
            { id: 'c1', text: 'Ön Tasarım Raporu (ÖTR)', done: false },
            { id: 'c2', text: 'Saha Test Videosu', done: false }
          ]
        });
      }

      this.saveData();
      this.closeAllModals();
      this.render();
      this.showToast('Yarışma kaydedildi.', 'success');
    });

    // Malzeme Formu
    document.getElementById('form-inventory').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('inv-id').value;
      const name = document.getElementById('inv-name').value;
      const cat = document.getElementById('inv-category').value;
      const total = parseInt(document.getElementById('inv-totalstock').value) || 0;
      const used = parseInt(document.getElementById('inv-usedstock').value) || 0;
      const unit = document.getElementById('inv-unit').value;
      const loc = document.getElementById('inv-location').value;

      if (id) {
        const i = this.data.inventory.find(x => x.id === id);
        if (i) {
          i.name = name;
          i.category = cat;
          i.totalStock = total;
          i.usedStock = used;
          i.unit = unit;
          i.location = loc;
        }
      } else {
        this.data.inventory.push({
          id: 'inv-' + Date.now(),
          name,
          category: cat,
          totalStock: total,
          usedStock: used,
          unit,
          location: loc,
          assignedProjects: []
        });
      }

      this.saveData();
      this.closeAllModals();
      this.render();
      this.showToast('Malzeme kaydedildi.', 'success');
    });

    // Öğrenci Formu
    document.getElementById('form-student').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('stud-id').value;
      const fullName = document.getElementById('stud-fullname').value;
      const level = document.getElementById('stud-level').value;
      const grade = document.getElementById('stud-grade').value;
      const role = document.getElementById('stud-role').value;
      const skillsStr = document.getElementById('stud-skills').value;
      const skills = skillsStr ? skillsStr.split(',').map(s => s.trim()) : [];

      if (id) {
        const s = this.data.students.find(x => x.id === id);
        if (s) {
          s.fullName = fullName;
          s.schoolLevel = level;
          s.grade = grade;
          s.role = role;
          s.skills = skills;
        }
      } else {
        this.data.students.push({
          id: 'stud-' + Date.now(),
          fullName,
          schoolLevel: level,
          grade,
          role,
          skills,
          projectsCount: 0
        });
      }

      this.saveData();
      this.closeAllModals();
      this.render();
      this.showToast('Öğrenci kaydedildi.', 'success');
    });
  }

  // 12. GELİŞMİŞ MODÜLLER: BOM, KÜNYE, TAKVİM, AKILLI EŞLEŞTİRME & KRONOMETRE

  // A) BOM MALZEME REÇETESİ HESAPLAMA VE STOKTAN DÜŞÜM
  calculateProjectBOMTotal(project) {
    if (!project || !project.assignedComponents) return 0;
    let totalCost = 0;
    project.assignedComponents.forEach(comp => {
      const invMatch = this.data.inventory.find(i => 
        i.name.toLowerCase().includes(comp.name.toLowerCase()) || 
        comp.name.toLowerCase().includes(i.name.toLowerCase())
      );
      const unitPrice = invMatch && invMatch.unitCost ? invMatch.unitCost : 150;
      totalCost += (comp.qty || 1) * unitPrice;
    });
    return totalCost;
  }

  deductProjectBOMFromStock(projectId) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p || !p.assignedComponents || p.assignedComponents.length === 0) {
      this.showToast('Bu projede tanımlı parça reçetesi yok.', 'warning');
      return;
    }

    let count = 0;
    p.assignedComponents.forEach(comp => {
      const invMatch = this.data.inventory.find(i => 
        i.name.toLowerCase().includes(comp.name.toLowerCase()) || 
        comp.name.toLowerCase().includes(i.name.toLowerCase())
      );
      if (invMatch) {
        invMatch.usedStock = Math.min(invMatch.totalStock, invMatch.usedStock + (comp.qty || 1));
        count++;
      }
    });

    this.saveData();
    this.render();
    this.showToast(`📦 ${p.title} için ${count} parça stoktan düşüldü!`, 'success');
  }

  // B) AKILLI ÖĞRENCİ & GÖREV EŞLEŞTİRME (SKILL MATCHING)
  getRecommendedStudentsForDiscipline(discipline) {
    const disciplineKeywords = {
      software: ['C++', 'Python', 'STM32', 'Arduino', 'OpenCV', 'ROS', 'PID', 'Yazılım', 'mBlock', 'Git', 'Flutter'],
      mechanic: ['SolidWorks', '3D Baskı', 'CNC', 'Mekanik', 'Montaj', 'Tinkercad', 'Tasarım'],
      electric: ['Devre', 'Lehimleme', 'Sensör', 'ESP32', 'Pixhawk', 'ESC', 'Elektronik', 'Röle', 'IoT'],
      report: ['LaTeX', 'Canva', 'TEKNOFEST', 'İngilizce', 'Rapor', 'Sunum']
    };

    const keywords = disciplineKeywords[discipline] || [];
    return this.data.students.filter(student => {
      if (!student.skills) return false;
      return student.skills.some(skill => 
        keywords.some(kw => skill.toLowerCase().includes(kw.toLowerCase()) || kw.toLowerCase().includes(skill.toLowerCase()))
      );
    });
  }

  // C) RESMİ A4 PROJE KÜNYESİ YAZDIRMA / PDF ÇIKTISI
  printProjectCard(projectId) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p) return;

    const comp = this.data.competitions.find(c => c.id === p.competitionId);
    const tasks = this.data.tasks.filter(t => t.projectId === p.id);
    const students = this.data.students.filter(s => p.assignedStudents && p.assignedStudents.includes(s.id));
    const totalCost = this.calculateProjectBOMTotal(p);

    const container = document.getElementById('printable-project-card');
    if (!container) return;

    container.innerHTML = `
      <div class="a4-print-card">
        <div class="a4-header">
          <div>
            <h1 style="font-size: 1.8rem; margin: 0; color: #000;">🤖 ${p.title}</h1>
            <div style="font-size: 1rem; color: #555; font-weight: 600;">AtölyePro Resmi Proje & Robot Künye Kartı</div>
          </div>
          <div style="text-align: right;">
            <div style="font-size: 1rem; font-weight: 800; color: #000;">${p.schoolLevel}</div>
            <div style="font-size: 0.85rem; color: #666;">Tarih: ${new Date().toLocaleDateString('tr-TR')}</div>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; background: #f5f5f5; padding: 12px; border-radius: 6px;">
          <div>
            <strong>Hedef Yarışma:</strong> ${comp ? comp.title : 'Genel Proje'}<br>
            <strong>Yarışma Kategorisi:</strong> ${p.category || '-'}<br>
            <strong>Proje Durumu:</strong> ${p.status.toUpperCase()} (%${p.progress} İlerleme)
          </div>
          <div>
            <strong>Takım Öğrencileri:</strong> ${students.map(s => s.fullName).join(', ') || 'Belirtilmedi'}<br>
            <strong>Tahmini BOM Maliyeti:</strong> ₺${totalCost.toLocaleString('tr-TR')}
          </div>
        </div>

        <div style="margin-bottom: 16px;">
          <strong>Proje Açıklaması & Mimari Yaklaşım:</strong>
          <p style="margin-top: 4px; background: #fafafa; padding: 10px; border-left: 4px solid #2563eb; font-size: 0.9rem;">${p.description || 'Detay açıklama girilmemiş.'}</p>
        </div>

        <h3 style="font-size: 1.1rem; border-bottom: 2px solid #000; padding-bottom: 4px; margin-top: 16px;">📦 Malzeme Reçetesi (BOM)</h3>
        <table class="a4-table">
          <thead>
            <tr>
              <th>Parça Adı</th>
              <th>Miktar</th>
              <th>Tahmini Birim Fiyat</th>
              <th>Toplam Tutar</th>
            </tr>
          </thead>
          <tbody>
            ${(p.assignedComponents && p.assignedComponents.length > 0) ? p.assignedComponents.map(c => {
              const invMatch = this.data.inventory.find(i => i.name.toLowerCase().includes(c.name.toLowerCase()));
              const price = invMatch && invMatch.unitCost ? invMatch.unitCost : 150;
              return `<tr><td>${c.name}</td><td>${c.qty} Adet</td><td>₺${price}</td><td>₺${price * c.qty}</td></tr>`;
            }).join('') : '<tr><td colspan="4">Parça reçetesi eklenmemiş.</td></tr>'}
          </tbody>
        </table>

        <h3 style="font-size: 1.1rem; border-bottom: 2px solid #000; padding-bottom: 4px; margin-top: 20px;">📋 Görev & Algoritma Takip Listesi (${tasks.length} Görev)</h3>
        <table class="a4-table">
          <thead>
            <tr>
              <th>Görev Başlığı</th>
              <th>Disiplin</th>
              <th>Sorumlu</th>
              <th>Durum</th>
            </tr>
          </thead>
          <tbody>
            ${tasks.length > 0 ? tasks.map(t => `
              <tr>
                <td>${t.title}</td>
                <td>${t.discipline}</td>
                <td>${t.assignedTo || '-'}</td>
                <td>${t.status.toUpperCase()}</td>
              </tr>
            `).join('') : '<tr><td colspan="4">Görev eklenmemiş.</td></tr>'}
          </tbody>
        </table>

        <div style="margin-top: 30px; text-align: right; font-size: 0.85rem; font-style: italic; border-top: 1px solid #ccc; padding-top: 8px;">
          AtölyePro Robotik & Bilişim Takım Otomasyonu Tarafından Oluşturulmuştur.
        </div>
      </div>
    `;

    window.print();
  }

  // D) YARIŞMA TAKVİMİ (.ICS) İNDİRME
  exportCompetitionCalendarICS(compId) {
    const comp = this.data.competitions.find(c => c.id === compId);
    if (!comp) return;

    const formatDate = (dateStr) => dateStr ? dateStr.replace(/-/g, '') + 'T090000Z' : '20260515T090000Z';
    const eventDate = formatDate(comp.date);

    const icsData = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//AtolyePro//MEB TEKNOFEST Calendar//TR',
      'BEGIN:VEVENT',
      `SUMMARY:🏆 ${comp.title}`,
      `DESCRIPTION:Organizatör: ${comp.organizer}\\nKonum: ${comp.location || ''}\\nRapor Teslim Tarihi: ${comp.reportDeadline || ''}`,
      `LOCATION:${comp.location || ''}`,
      `DTSTART:${eventDate}`,
      `DTEND:${eventDate}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([icsData], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${comp.title.replace(/[^a-zA-Z0-9]/g, '_')}_takvim.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    this.showToast('📅 Takvim (.ics) dosyası başarıyla indirildi!', 'success');
  }

  // E) KRONOMETRE & SAHA TESTİ TELEMETRİSİ
  formatStopwatchTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const centiseconds = Math.floor((ms % 1000) / 10);

    const pad = (n) => n.toString().padStart(2, '0');
    return `${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`;
  }

  startStopwatch() {
    if (this.stopwatchInterval) return;
    const startTime = Date.now() - (this.stopwatchTime || 0);
    this.stopwatchInterval = setInterval(() => {
      this.stopwatchTime = Date.now() - startTime;
      const display = document.getElementById('stopwatch-display');
      if (display) display.textContent = this.formatStopwatchTime(this.stopwatchTime);
    }, 30);
    this.showToast('⏱️ Kronometre başlatıldı', 'info');
  }

  pauseStopwatch() {
    if (this.stopwatchInterval) {
      clearInterval(this.stopwatchInterval);
      this.stopwatchInterval = null;
      this.showToast('⏱️ Kronometre durduruldu', 'warning');
    }
  }

  resetStopwatch() {
    this.pauseStopwatch();
    this.stopwatchTime = 0;
    this.stopwatchLaps = [];
    const display = document.getElementById('stopwatch-display');
    if (display) display.textContent = '00:00.00';
    this.renderTests();
  }

  recordLap() {
    if (this.stopwatchTime === 0) return;
    const formatted = this.formatStopwatchTime(this.stopwatchTime);
    this.stopwatchLaps.push(formatted);
    this.renderTests();
    this.showToast(`🏁 Tur Kaydedildi: ${formatted}`, 'success');
  }

  saveTestRun() {
    const projId = document.getElementById('test-project').value;
    const name = document.getElementById('test-name').value;
    const notes = document.getElementById('test-notes').value;
    const status = document.getElementById('test-status').value;

    if (!projId || !name) {
      alert('Lütfen Proje ve Test Adı seçiniz!');
      return;
    }

    const laps = [...this.stopwatchLaps];
    if (laps.length === 0 && this.stopwatchTime > 0) {
      laps.push(this.formatStopwatchTime(this.stopwatchTime));
    }

    const bestLap = laps.length > 0 ? laps.slice().sort()[0] : '-';

    if (!this.data.testRuns) this.data.testRuns = [];

    this.data.testRuns.unshift({
      id: 'test-' + Date.now(),
      projectId: projId,
      testName: name,
      date: new Date().toISOString().slice(0, 10),
      bestLap: bestLap,
      laps: laps,
      notes: notes || 'Test notu eklenmedi.',
      status: status || 'Başarılı'
    });

    this.saveData();
    this.resetStopwatch();
    this.showToast('🏆 Saha Test Kaydı Saklandı!', 'success');
  }

  deleteTestRun(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu saha testi kaydını silmek istediğinize emin misiniz?')) {
      this.data.testRuns = (this.data.testRuns || []).filter(r => r.id !== id);
      this.saveData();
      this.render();
      this.showToast('Test kaydı silindi.', 'warning');
    }
  }

  renderStopwatchTab() {
    this.renderTests();
  }

  renderTroubleshooterTab() {
    const container = document.getElementById('tab-troubleshooter');
    if (!container) return;

    if (!this.data.troubleshootList) {
      this.data.troubleshootList = [
        { id: 'tr-1', title: 'Robot Çizgiden Aniden Çıkıyor veya Sallanıyor', category: '💻 PID & Yazılım', severity: 'Kritik', solution: 'PID Kp katsayısını %20 düşürün. Kd (Türev) katsayısını 0.2 artırarak frenleme sönümlemesini güçlendirin. Sensör yüksekliğinin pistten 3-5mm arasında olduğunu doğrulayın.' },
        { id: 'tr-2', title: 'Motorlar Güç Kesiyor / Arduino Reset Atıyor', category: '⚡ Elektronik & Güç', severity: 'Kritik', solution: 'LiPo batarya voltajını multimetre ile ölçün. 2S LiPo için 7.4V altı voltaj çökmesine neden olur. Motor sürücüsüne diyot ve 100uF kondansatör ekleyin.' },
        { id: 'tr-3', title: 'QTR Sensör Okumaları Yanlış / Eşik Sıfırlanıyor', category: '📡 Sensörler', severity: 'Orta', solution: 'QTR sensör kalibrasyonunu robotu beyaz ve siyah zemin üzerinde manuel sağa-sola gezdirerek tekrarlayın. Ortam ışığı değiştiyse dahili eşik değerlerini güncelleyin.' },
        { id: 'tr-4', title: 'Robot Düz Çizgide Sağa/Sola Çekiyor', category: '⚙️ Mekanik & Şasi', severity: 'Orta', solution: 'Sol ve sağ motor tekerlek çaplarını dijital kumpas ile ölçün. Ağırlık merkezinin şasi ortasında olduğunu ve silikon tekerleklerin temiz olduğunu kontrol edin.' },
        { id: 'tr-5', title: 'HC-05 Bluetooth / Telemetri Bağlantısı Kopuyor', category: '📶 Haberleşme', severity: 'Düşük', solution: 'Bluetooth baud rate oranının (9600 / 38400 / 115200) kod ile aynı olduğunu kontrol edin. TX/RX pinlerinin çapraz (TX->RX, RX->TX) bağlı olduğunu teyit edin.' },
        { id: 'tr-6', title: 'LiPo Batarya Hücre Voltaj Dengesizliği (Cell Imbalance)', category: '⚡ Elektronik & Güç', severity: 'Kritik', solution: 'LiPo bataryayı asla normal şarj etmeyin, daima "LiPo Balance Charge" modunu kullanın. Hücre voltajı 3.3V altına düşmüşse kullanımı derhal durdurun.' }
      ];
      this.saveData();
    }

    const items = this.data.troubleshootList;
    this.troubleSearchQuery = this.troubleSearchQuery || '';

    const filteredItems = items.filter(i => {
      const q = this.troubleSearchQuery.toLowerCase();
      return !q || i.title.toLowerCase().includes(q) || i.solution.toLowerCase().includes(q) || i.category.toLowerCase().includes(q);
    });

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">🤖 Hata Çözücü & PID Ayar Rehberi <span>(${filteredItems.length}/${items.length})</span></div>
        <div class="filter-bar">
          <button class="btn btn-primary admin-only" onclick="app.openTroubleshooterModal()">+ Yeni Hata Kaydı Ekle</button>
        </div>
      </div>

      <!-- 1. İNTERAKTİF PID SİMÜLATÖRÜ VE HESAPLAYICI -->
      <div class="card" style="margin-bottom: 24px; border: 1px solid var(--border-color); background: var(--bg-card);">
        <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 14px; display: flex; align-items: center; gap: 8px;">
          🧮 İnteraktif PID Katsayı Simülatörü & Davranış Tahmincisi
        </h3>

        <div class="grid-2" style="gap: 20px; align-items: center;">
          <div style="display: flex; flex-direction: column; gap: 14px;">
            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 700; margin-bottom: 4px;">
                <span>Kp (Oransal Kazanç): <strong style="color: var(--accent-cyan);" id="pid-kp-val">0.25</strong></span>
                <span style="font-size: 0.75rem; color: var(--text-muted);">Tepki Şiddeti</span>
              </div>
              <input type="range" class="form-control-range" id="pid-kp" min="0" max="2" step="0.05" value="0.25" oninput="app.updatePIDSimulator()" style="width: 100%;">
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 700; margin-bottom: 4px;">
                <span>Kd (Türev Kazancı): <strong style="color: var(--accent-amber);" id="pid-kd-val">1.50</strong></span>
                <span style="font-size: 0.75rem; color: var(--text-muted);">Viraj Frenleme / Sönümleme</span>
              </div>
              <input type="range" class="form-control-range" id="pid-kd" min="0" max="5" step="0.1" value="1.5" oninput="app.updatePIDSimulator()" style="width: 100%;">
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 700; margin-bottom: 4px;">
                <span>Ki (İntegral Kazanç): <strong style="color: var(--accent-emerald);" id="pid-ki-val">0.0001</strong></span>
                <span style="font-size: 0.75rem; color: var(--text-muted);">Birikmiş Hata Düzeltme</span>
              </div>
              <input type="range" class="form-control-range" id="pid-ki" min="0" max="0.005" step="0.0001" value="0.0001" oninput="app.updatePIDSimulator()" style="width: 100%;">
            </div>

            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 700; margin-bottom: 4px;">
                <span>Temel Motor Hızı (Base Speed): <strong style="color: var(--text-main);" id="pid-speed-val">200</strong></span>
                <span style="font-size: 0.75rem; color: var(--text-muted);">PWM (0-255)</span>
              </div>
              <input type="range" class="form-control-range" id="pid-speed" min="50" max="255" step="5" value="200" oninput="app.updatePIDSimulator()" style="width: 100%;">
            </div>
          </div>

          <!-- Canlı Tahmin Kutusu -->
          <div id="pid-simulation-result" style="background: var(--bg-card-inner); padding: 18px; border-radius: var(--radius-md); border: 1px solid var(--border-color); text-align: left;">
            <div style="font-size: 0.8rem; font-weight: 700; color: var(--text-muted); margin-bottom: 6px;">TAHMİNİ ROBOT DAVRANIŞI:</div>
            <div style="font-size: 1.1rem; font-weight: 800; color: var(--accent-emerald); margin-bottom: 10px;" id="pid-status-text">🟢 Dengeli Viraj & Yüksek Hızlı Çizgi Takibi</div>
            <div style="font-size: 0.84rem; color: var(--text-muted); line-height: 1.5;" id="pid-status-desc">
              Kp ve Kd değerleri birbiriyle uyumlu. Robot virajlara girmeden önce Kd ile yumuşak fren yapacak, Kp ile çizgiden sapmadan akıcı ilerleyecektir.
            </div>
            <div style="margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--border-color); font-family: monospace; font-size: 0.8rem; color: var(--accent-cyan);" id="pid-formula-preview">
              motorSpeed = (0.25 * error) + (0.0001 * integral) + (1.50 * derivative);
            </div>
          </div>
        </div>
      </div>

      <!-- CANLI ARAMA BARI -->
      <div class="card" style="margin-bottom: 24px; padding: 14px 18px;">
        <input type="text" class="search-input" style="width: 100%;" value="${this.escapeHtml(this.troubleSearchQuery)}" placeholder="🔍 Hata, arıza veya belirti ara..." oninput="app.onTroubleSearchInput(this.value)">
      </div>

      <!-- 3. ARIZA & ÇÖZÜM VERİTABANI KARTLARI (DİKEY LİSTE) -->
      <div style="display: flex; flex-direction: column; gap: 14px;">
        ${filteredItems.length > 0 ? filteredItems.map(item => `
          <div class="card" style="border: 1px solid var(--border-color); padding: 16px; margin: 0; background: var(--bg-card); word-break: break-word; overflow-wrap: anywhere;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span class="badge-disc disc-software" style="font-size: 0.75rem;">${this.escapeHtml(item.category)}</span>
                <span class="badge-status ${item.severity === 'Kritik' ? 'status-ready' : item.severity === 'Orta' ? 'status-building' : 'status-design'}" style="font-size: 0.75rem;">
                  ${item.severity === 'Kritik' ? '🔴 Kritik' : item.severity === 'Orta' ? '🟡 Orta' : '🔵 Düşük'}
                </span>
              </div>

              <div class="admin-only" style="display: flex; gap: 6px;">
                <button class="btn btn-sm btn-secondary" style="font-size: 0.75rem; padding: 3px 8px;" onclick="app.openTroubleshooterModal('${item.id}')">✏️ Düzenle</button>
                <button class="btn btn-sm btn-danger" style="font-size: 0.75rem; padding: 3px 8px;" onclick="app.deleteTroubleItem('${item.id}')">🗑️ Sil</button>
              </div>
            </div>

            <h4 style="font-size: 1.08rem; font-weight: 800; color: var(--text-main); margin-bottom: 8px; line-height: 1.3;">
              ❓ ${this.escapeHtml(item.title)}
            </h4>

            <div style="background: var(--bg-card-inner); padding: 12px 14px; border-radius: var(--radius-md); border: 1px solid var(--border-color); font-size: 0.85rem; color: var(--text-main); line-height: 1.6;">
              💡 <strong>Önerilen Çözüm:</strong> ${this.escapeHtml(item.solution)}
            </div>
          </div>
        `).join('') : `
          <div style="text-align: center; color: var(--text-muted); padding: 30px; background: var(--bg-card); border-radius: var(--radius-md); border: 1px dashed var(--border-color);">
            🔍 Seçilen süzgece veya aramaya uygun arıza kaydı bulunamadı.
          </div>
        `}
      </div>
    `;

    setTimeout(() => this.updatePIDSimulator(), 50);
  }

  updatePIDSimulator() {
    const kpEl = document.getElementById('pid-kp');
    const kdEl = document.getElementById('pid-kd');
    const kiEl = document.getElementById('pid-ki');
    const speedEl = document.getElementById('pid-speed');

    if (!kpEl || !kdEl || !kiEl || !speedEl) return;

    const kp = parseFloat(kpEl.value) || 0;
    const kd = parseFloat(kdEl.value) || 0;
    const ki = parseFloat(kiEl.value) || 0;
    const speed = parseInt(speedEl.value) || 200;

    const kpVal = document.getElementById('pid-kp-val'); if (kpVal) kpVal.textContent = kp.toFixed(2);
    const kdVal = document.getElementById('pid-kd-val'); if (kdVal) kdVal.textContent = kd.toFixed(2);
    const kiVal = document.getElementById('pid-ki-val'); if (kiVal) kiVal.textContent = ki.toFixed(4);
    const speedVal = document.getElementById('pid-speed-val'); if (speedVal) speedVal.textContent = speed;

    const statusText = document.getElementById('pid-status-text');
    const statusDesc = document.getElementById('pid-status-desc');
    const formulaPreview = document.getElementById('pid-formula-preview');

    if (formulaPreview) {
      formulaPreview.textContent = `motorSpeed = (${kp.toFixed(2)} * error) + (${ki.toFixed(4)} * integral) + (${kd.toFixed(2)} * derivative); [BaseSpeed: ${speed}]`;
    }

    if (!statusText || !statusDesc) return;

    if (kp > 0.8 && kd < 0.5) {
      statusText.textContent = '🔴 Aşırı Titreme & Çizgiden Çıkma Riski Yüksek';
      statusText.style.color = 'var(--accent-rose)';
      statusDesc.textContent = 'Kp katsayısı çok yüksek iken frenleme yapan Kd değeri yetersiz kalmaktadır. Robot çizgi üzerinde yüksek frekanslı sallantı yapacak ve virajda pist dışına savrulacaktır.';
    } else if (kp < 0.1) {
      statusText.textContent = '🟡 Virajlarda Yavaş Tepki & Geç Dönüş';
      statusText.style.color = 'var(--accent-amber)';
      statusDesc.textContent = 'Kp oransal kazancı çok düşük. Robot çizgiden sapmayı algılasa da motorlara yeterli direksiyon komutu üretemeyecek, dik virajlarda çizgiyi kaçıracaktır.';
    } else if (speed > 230 && kd < 1.0) {
      statusText.textContent = '⚠️ Yüksek Hızda Savrulma Eğilimi';
      statusText.style.color = 'var(--accent-amber)';
      statusDesc.textContent = 'Temel motor hızı çok yüksek seviyede. Virajlarda robotun merkezcil ivmeyle savrulmaması için Kd katsayısını 1.5 seviyesinin üzerine çıkarın.';
    } else {
      statusText.textContent = '🟢 Dengeli Viraj & Yüksek Hızlı Çizgi Takibi';
      statusText.style.color = 'var(--accent-emerald)';
      statusDesc.textContent = 'Kp ve Kd değerleri birbiriyle son derece uyumlu. Robot virajlara girmeden önce Kd ile yumuşak fren yapacak, Kp ile çizgiden sapmadan akıcı ilerleyecektir.';
    }
  }

  filterTroubleshootByCategory(cat) {
    this.selectedTroubleCategory = cat;
    this.renderTroubleshooterTab();
  }

  onTroubleSearchInput(query) {
    this.troubleSearchQuery = query;
    this.renderTroubleshooterTab();
  }

  openTroubleshooterModal(id = null) {
    if (!this.checkAdminPermission()) return;
    const modal = document.getElementById('modal-trouble');
    const titleEl = document.getElementById('modal-trouble-title');

    if (id) {
      const item = (this.data.troubleshootList || []).find(x => x.id === id);
      if (item) {
        titleEl.textContent = '🛠️ Arıza & Çözüm Kaydı Düzenle';
        document.getElementById('trouble-id').value = item.id;
        document.getElementById('trouble-title').value = item.title;
        document.getElementById('trouble-category').value = item.category;
        document.getElementById('trouble-severity').value = item.severity || 'Orta';
        document.getElementById('trouble-solution').value = item.solution;
      }
    } else {
      titleEl.textContent = '🛠️ Yeni Arıza & Çözüm Kaydı Ekle';
      document.getElementById('trouble-id').value = '';
      document.getElementById('trouble-title').value = '';
      document.getElementById('trouble-solution').value = '';
    }

    if (modal) modal.classList.add('active');
  }

  saveTroubleItemFromForm(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission()) return;

    const id = document.getElementById('trouble-id').value;
    const title = document.getElementById('trouble-title').value.trim();
    const category = document.getElementById('trouble-category').value;
    const severity = document.getElementById('trouble-severity').value;
    const solution = document.getElementById('trouble-solution').value.trim();

    if (!title || !solution) {
      alert('Lütfen başlık ve çözüm alanlarını doldurunuz.');
      return;
    }

    if (!this.data.troubleshootList) this.data.troubleshootList = [];

    if (id) {
      const item = this.data.troubleshootList.find(x => x.id === id);
      if (item) {
        item.title = title;
        item.category = category;
        item.severity = severity;
        item.solution = solution;
      }
      this.showToast('Arıza kaydı güncellendi.', 'success');
    } else {
      this.data.troubleshootList.unshift({
        id: 'tr-' + Date.now(),
        title,
        category,
        severity,
        solution
      });
      this.showToast('Yeni arıza ve çözüm rehbere eklendi!', 'success');
    }

    this.saveData();
    this.closeAllModals();
    this.renderTroubleshooterTab();
  }

  deleteTroubleItem(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu arıza rehberi kaydını silmek istediğinize emin misiniz?')) {
      this.data.troubleshootList = (this.data.troubleshootList || []).filter(i => i.id !== id);
      this.saveData();
      this.renderTroubleshooterTab();
      this.showToast('Arıza kaydı silindi.', 'warning');
    }
  }

  renderTests() {
    const container = document.getElementById('tab-stopwatch') || document.getElementById('tab-tests');
    if (!container) return;

    const testRuns = this.data.testRuns || [];
    const projects = this.getFilteredProjects();

    const totalTests = testRuns.length;
    const successCount = testRuns.filter(r => r.status === 'Başarılı').length;
    const allLaps = testRuns.flatMap(r => r.laps || []).filter(l => l && l !== '-');
    const bestAllTime = allLaps.length > 0 ? allLaps.slice().sort()[0] : '00:00.00';

    // 🏆 PİST LİDERLİK TABLOSU (LEADERBOARD) HESAPLAMA
    const robotRecordsMap = {};
    testRuns.forEach(run => {
      const proj = this.data.projects.find(p => p.id === run.projectId);
      const projTitle = proj ? proj.title : 'Robot / Proje';
      const projCategory = proj ? proj.category : 'Genel';
      const lapTime = run.bestLap;
      if (!lapTime || lapTime === '-' || lapTime === '00:00.00') return;

      if (!robotRecordsMap[run.projectId] || lapTime < robotRecordsMap[run.projectId].lapTime) {
        robotRecordsMap[run.projectId] = {
          projectId: run.projectId,
          projectTitle: projTitle,
          category: projCategory,
          lapTime: lapTime,
          pilot: run.pilot || 'Belirtilmedi',
          date: run.date,
          testName: run.testName
        };
      }
    });

    const rankedRobots = Object.values(robotRecordsMap).sort((a, b) => a.lapTime.localeCompare(b.lapTime));

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">⏱️ Canlı Saha Testleri & Robot Telemetrisi <span>(${totalTests})</span></div>
      </div>

      <!-- 3'lü Özet İstatistik Metrik Kartları -->
      <div class="grid-3" style="margin-bottom: 24px;">
        <div class="card metric-card">
          <div class="metric-icon" style="background: rgba(59, 130, 246, 0.15); color: #3b82f6;">🏎️</div>
          <div class="metric-info">
            <h4>Toplam Saha Testi</h4>
            <div class="value">${totalTests}</div>
            <div class="trend" style="color: var(--text-muted);">Tamamlanan Parkur Testleri</div>
          </div>
        </div>

        <div class="card metric-card">
          <div class="metric-icon" style="background: rgba(16, 185, 129, 0.15); color: #10b981;">🟢</div>
          <div class="metric-info">
            <h4>Başarılı Sürüşler</h4>
            <div class="value" style="color: var(--accent-emerald);">${successCount}</div>
            <div class="trend" style="color: var(--accent-emerald);">Hedef Tuttu / Tam Verim</div>
          </div>
        </div>

        <div class="card metric-card">
          <div class="metric-icon" style="background: rgba(56, 189, 248, 0.15); color: #38bdf8;">🏆</div>
          <div class="metric-info">
            <h4>Tüm Zamanların Rekor Turu</h4>
            <div class="value" style="font-family: monospace; color: var(--accent-cyan); font-size: 1.4rem;">${bestAllTime}</div>
            <div class="trend" style="color: var(--accent-cyan);">En Hızlı Pist Turu</div>
          </div>
        </div>
      </div>

      <!-- 🏆 ATÖLYE PİST REKORLARI & LİDERLİK PODYUMU (LEADERBOARD) -->
      <div class="card" style="margin-bottom: 24px; padding: 20px; border: 1px solid var(--border-color); background: var(--bg-card); border-radius: var(--radius-lg); position: relative; overflow: hidden;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; border-bottom: 1px solid var(--border-color); padding-bottom: 12px; flex-wrap: wrap; gap: 8px;">
          <div>
            <h3 style="margin: 0; font-size: 1.15rem; font-weight: 900; color: var(--text-main); display: flex; align-items: center; gap: 8px;">
              <span>🏆</span> Atölye Pist Liderlik Tablosu (Leaderboard)
            </h3>
            <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 3px;">Robotların tüm zamanlardaki en hızlı tur rekorları ve resmi pist sıralaması</div>
          </div>
          <span class="ticker-badge" style="background: rgba(56, 189, 248, 0.12); color: var(--accent-cyan); font-weight: 800; padding: 4px 10px;">
            🏁 Resmi Parkur Dereceleri
          </span>
        </div>

        ${rankedRobots.length > 0 ? `
          <!-- Podyum Grid (İlk 3 Sıra) -->
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; margin-bottom: 16px;">
            ${rankedRobots.slice(0, 3).map((r, index) => {
              const medals = ['🥇', '🥈', '🥉'];
              const titles = ['1. PİST ŞAMPİYONU', '2. GÜMÜŞ DERECE', '3. BRONZ DERECE'];
              const colors = ['#f59e0b', '#94a3b8', '#d97706'];
              const bgGradients = [
                'linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(234, 88, 12, 0.08))',
                'linear-gradient(135deg, rgba(148, 163, 184, 0.15), rgba(71, 85, 105, 0.08))',
                'linear-gradient(135deg, rgba(217, 119, 6, 0.15), rgba(180, 83, 9, 0.08))'
              ];

              return `
                <div style="background: ${bgGradients[index]}; border: 2px solid ${colors[index]}; border-radius: var(--radius-md); padding: 16px; position: relative; display: flex; flex-direction: column; justify-content: space-between; box-shadow: var(--shadow-sm);">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <span style="font-size: 0.75rem; font-weight: 900; color: ${colors[index]}; text-transform: uppercase; letter-spacing: 0.5px;">
                      ${titles[index]}
                    </span>
                    <span style="font-size: 1.6rem;">${medals[index]}</span>
                  </div>

                  <div>
                    <h4 style="font-size: 1.05rem; font-weight: 800; color: var(--text-main); margin: 0 0 4px;">
                      ${this.escapeHtml(r.projectTitle)}
                    </h4>
                    <div style="font-size: 0.78rem; color: var(--text-muted); margin-bottom: 12px;">
                      📁 ${this.escapeHtml(r.category)} • 👤 Pilot: ${this.escapeHtml(r.pilot)}
                    </div>
                  </div>

                  <div style="background: var(--bg-card); padding: 8px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700;">EN İYİ TUR:</span>
                    <span style="font-family: monospace; font-size: 1.25rem; font-weight: 900; color: ${colors[index]};">
                      ${r.lapTime}
                    </span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          ${rankedRobots.length > 3 ? `
            <!-- Diğer Sıralamadaki Robotlar Tablosu (4+) -->
            <div style="background: var(--bg-card-inner); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 10px 14px;">
              <div style="font-size: 0.78rem; font-weight: 800; color: var(--text-muted); text-transform: uppercase; margin-bottom: 8px;">DİĞER PARKUR DERECELERİ:</div>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                ${rankedRobots.slice(3).map((r, idx) => `
                  <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--bg-card); border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
                    <div style="display: flex; align-items: center; gap: 10px;">
                      <span style="font-weight: 800; font-size: 0.82rem; color: var(--text-muted); width: 24px;">#${idx + 4}</span>
                      <strong style="font-size: 0.9rem; color: var(--text-main);">${this.escapeHtml(r.projectTitle)}</strong>
                      <span style="font-size: 0.75rem; color: var(--text-muted);">(${this.escapeHtml(r.pilot)})</span>
                    </div>
                    <span style="font-family: monospace; font-weight: 800; font-size: 0.95rem; color: var(--accent-cyan);">${r.lapTime}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        ` : `
          <div style="text-align: center; padding: 30px 16px; color: var(--text-muted);">
            <div style="font-size: 2.2rem; margin-bottom: 8px;">🏎️</div>
            <div style="font-weight: 700; font-size: 0.95rem; color: var(--text-main); margin-bottom: 4px;">Henüz Pist Rekoru Kaydedilmedi</div>
            <div style="font-size: 0.82rem;">Aşağıdaki canlı kronometreyi kullanarak robotlarınızın tur sürelerini kaydedin; en hızlı robotlar otomatik olarak podyuma yerleşecektir.</div>
          </div>
        `}
      </div>

      <div class="grid-2" style="margin-bottom: 24px;">
        <!-- Kronometre Modülü -->
        <div class="stopwatch-box">
          <h3 style="font-size: 1.1rem; color: var(--text-main); margin-bottom: 12px;">⏱️ Canlı Tur & Pist Kronometresi</h3>
          <div class="stopwatch-display" id="stopwatch-display">${this.formatStopwatchTime(this.stopwatchTime || 0)}</div>
          
          <div style="display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin-bottom: 16px;">
            <button class="btn btn-primary" onclick="app.startStopwatch()">▶️ Başlat</button>
            <button class="btn btn-secondary" onclick="app.pauseStopwatch()">⏸️ Durdur</button>
            <button class="btn btn-cyan" onclick="app.recordLap()">🏁 Tur Ekle (Lap)</button>
            <button class="btn btn-danger" onclick="app.resetStopwatch()">🔄 Sıfırla</button>
          </div>

          <!-- Dikey Tur Skorları Listesi -->
          ${this.stopwatchLaps.length > 0 ? `
            <div style="text-align: left; font-size: 0.82rem; font-weight: 700; color: var(--text-main); margin-bottom: 8px;">Pist Tur Dereceleri (${this.stopwatchLaps.length}):</div>
            <div style="display: flex; flex-direction: column; gap: 6px; max-height: 200px; overflow-y: auto;">
              ${this.stopwatchLaps.map((lap, idx) => {
                const isBest = idx === 0;
                return `
                  <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: var(--bg-card-inner); border-radius: var(--radius-md); border: 1px solid ${isBest ? 'rgba(56, 189, 248, 0.4)' : 'var(--border-color)'};">
                    <div style="display: flex; align-items: center; gap: 8px;">
                      <span style="font-weight: 800; font-size: 0.82rem; color: var(--text-muted);">Tur ${idx + 1}</span>
                      ${isBest ? '<span class="badge-status status-design" style="font-size: 0.68rem; padding: 2px 6px;">🏆 En Hızlı</span>' : ''}
                    </div>
                    <div style="font-family: monospace; font-weight: 800; font-size: 1rem; color: ${isBest ? 'var(--accent-cyan)' : 'var(--text-main)'};">
                      ${lap}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : '<div style="font-size:0.8rem; color:var(--text-muted);">Henüz tur süresi kaydedilmedi.</div>'}
        </div>

        <!-- Test Kaydetme Formu -->
        <div class="card">
          <h3 style="font-size: 1.1rem; font-weight: 700; color: var(--text-main); margin-bottom: 12px;">📝 Test Sonucunu Projeye Kaydet</h3>
          <div class="form-group">
            <label>Test Edilen Robot / Proje *</label>
            <select class="form-control" id="test-project">
              ${projects.map(p => `<option value="${p.id}">${this.escapeHtml(p.title)}</option>`).join('')}
            </select>
          </div>

          <div class="form-group">
            <label>Test Adı / Parkur *</label>
            <input type="text" class="form-control" id="test-name" placeholder="Örn: 90 Derece Keskin Viraj PID Testi">
          </div>

          <div class="form-group">
            <label>Test Durumu</label>
            <select class="form-control" id="test-status">
              <option value="Başarılı">🟢 Başarılı (Hedef Tuttu)</option>
              <option value="İyileştirilmeli">🟡 İyileştirilmeli</option>
              <option value="Revizyon Gerekli">🔴 Revizyon Gerekli</option>
            </select>
          </div>

          <div class="form-group">
            <label>Telemetri & Test Notları (PID, Voltaj, Sensör)</label>
            <textarea class="form-control" id="test-notes" rows="2" placeholder="Kp=12.5, Pil Voltajı: 7.8V, Sensör mesafesi 10cm..."></textarea>
          </div>

          <button class="btn btn-primary" style="width: 100%;" onclick="app.saveTestRun()">💾 Test Sonucunu Sakla</button>
        </div>
      </div>

      <!-- Geçmiş Saha Test Günlüğü (Açılır/Kapanır Akordeon, Varsayılan Kapalı & Dikey Liste) -->
      <details class="card" style="margin-top: 16px; padding: 14px 18px; border: 1px solid var(--border-color); background: var(--bg-card);">
        <summary style="font-size: 1.05rem; font-weight: 800; color: var(--text-main); cursor: pointer; user-select: none; display: flex; align-items: center; justify-content: space-between;">
          <span>📊 Kaydedilen Saha Test Dereceleri & Geçmiş <span>(${testRuns.length})</span></span>
          <span style="font-size: 0.78rem; color: var(--accent-cyan); font-weight: 700;">▼ Göster / Gizle</span>
        </summary>

        <div style="display: flex; flex-direction: column; gap: 12px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--border-color); width: 100%; box-sizing: border-box;">
          ${testRuns.length > 0 ? testRuns.map(run => {
            const project = this.data.projects.find(p => p.id === run.projectId);
            const isSuccess = run.status === 'Başarılı';
            return `
              <div class="card test-run-card" style="display: flex; flex-direction: column; justify-content: space-between; gap: 10px; border: 1px solid var(--border-color); padding: 14px; margin: 0; background: var(--bg-card-inner); width: 100%; box-sizing: border-box; word-break: break-word; overflow-wrap: anywhere;">
                <div>
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 6px;">
                    <span class="badge-status ${isSuccess ? 'status-ready' : 'status-building'}" style="font-weight: 800; font-size: 0.75rem;">
                      ${this.escapeHtml(run.status)}
                    </span>
                    <span style="font-size: 0.75rem; color: var(--text-muted); font-weight: 700;">📅 ${run.date}</span>
                  </div>

                  <h4 style="font-size: 1rem; font-weight: 800; color: var(--text-main); margin-bottom: 4px; line-height: 1.3;">
                    🤖 ${project ? this.escapeHtml(project.title) : 'Robot / Proje'}
                  </h4>
                  <div style="font-size: 0.82rem; font-weight: 700; color: var(--accent-cyan); margin-bottom: 8px; line-height: 1.3;">
                    🎯 ${this.escapeHtml(run.testName)}
                  </div>

                  <div style="background: var(--bg-card); padding: 8px 10px; border-radius: var(--radius-md); border: 1px solid var(--border-color); margin-bottom: 8px;">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                      <span style="font-size: 0.75rem; color: var(--text-muted); font-weight: 700;">🏆 En Hızlı Tur (Best Lap):</span>
                      <span style="font-family: monospace; font-weight: 800; font-size: 1rem; color: var(--accent-cyan);">${run.bestLap}</span>
                    </div>
                  </div>

                  <div style="font-size: 0.78rem; color: var(--text-muted); background: var(--bg-card); padding: 8px 10px; border-radius: var(--radius-sm); border: 1px dashed var(--border-color); margin-bottom: 6px; word-break: break-word; overflow-wrap: anywhere;">
                    📝 <strong>Notlar:</strong> ${this.escapeHtml(run.notes || 'Not eklenmedi.')}
                  </div>
                </div>

                <div class="admin-only" style="display: flex; justify-content: flex-end; border-top: 1px solid var(--border-color); padding-top: 8px;">
                  <button class="btn btn-sm btn-danger" style="font-size: 0.75rem; padding: 3px 10px;" onclick="app.deleteTestRun('${run.id}')">🗑️ Sil</button>
                </div>
              </div>
            `;
          }).join('') : `
            <div style="text-align: center; color: var(--text-muted); padding: 24px; background: var(--bg-card-inner); border-radius: var(--radius-md); border: 1px dashed var(--border-color);">
              Henüz kaydedilmiş bir saha testi bulunmuyor.
            </div>
          `}
        </div>
      </details>
    `;
  }

  // F) mBLOCK HAFTALIK ÇALIŞMA TAKİBİ & SPRINT MODÜLÜ
  openWeeklyTrackerModal(projectId) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p) return;

    if (!p.weeklySchedule || p.weeklySchedule.length === 0) {
      p.weeklySchedule = Array.from({ length: 12 }, (_, i) => ({
        week: i + 1,
        title: `Hafta ${i + 1} Çalışması & Kod Blokları`,
        done: false,
        notes: '-'
      }));
    }

    const titleEl = document.getElementById('weekly-tracker-title');
    const bodyEl = document.getElementById('weekly-tracker-body');

    if (titleEl) titleEl.textContent = `⏱️ ${p.title} - 12 Haftalık mBlock İlerleme Çizelgesi`;

    if (bodyEl) {
      const completedWeeks = p.weeklySchedule.filter(w => w.done).length;
      bodyEl.innerHTML = `
        <div style="margin-bottom: 16px; background: var(--bg-elevated); padding: 12px 16px; border-radius: 8px;">
          <div style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 700; margin-bottom: 4px;">
            <span>Tamamlanan Hafta Oranı</span>
            <span style="color: var(--accent-emerald);">${completedWeeks} / 12 Hafta (%${Math.round(completedWeeks / 12 * 100)})</span>
          </div>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" style="width: ${Math.round(completedWeeks / 12 * 100)}%;"></div>
          </div>
        </div>

        <div class="weekly-list">
          ${p.weeklySchedule.map(w => `
            <div class="weekly-item ${w.done ? 'done' : ''}">
              <div style="display: flex; align-items: center; gap: 12px;">
                <input type="checkbox" ${w.done ? 'checked' : ''} onchange="app.toggleWeekStatus('${p.id}', ${w.week})" style="width: 18px; height: 18px; cursor: pointer;">
                <div>
                  <div class="week-num">${w.week}. Hafta</div>
                  <div style="font-weight: 700; font-size: 0.9rem; color: var(--text-main);">${w.title}</div>
                  <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 2px;">📝 ${w.notes}</div>
                </div>
              </div>
              <span class="stock-badge ${w.done ? 'stock-ok' : 'stock-low'}">${w.done ? '✅ Tamamlandı' : '⏳ Bekliyor'}</span>
            </div>
          `).join('')}
        </div>
      `;
    }

    const modal = document.getElementById('modal-weekly-tracker');
    if (modal) modal.classList.add('active');
  }

  toggleWeekStatus(projectId, weekNum) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (p && p.weeklySchedule) {
      const item = p.weeklySchedule.find(w => w.week === weekNum);
      if (item) {
        item.done = !item.done;
        const completedWeeks = p.weeklySchedule.filter(w => w.done).length;
        p.progress = Math.round(completedWeeks / 12 * 100);
        this.saveData();
        this.openWeeklyTrackerModal(projectId);
        this.render();
        this.showToast(`${weekNum}. Hafta durumu güncellendi!`, 'success');
      }
    }
  }

  // G) YAPAY ZEKA FİLM PRODÜKSİYON PIPELINE MODÜLÜ
  openAIFilmPipelineModal(projectId) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p) return;

    if (!p.aiFilmPipeline || p.aiFilmPipeline.length === 0) {
      p.aiFilmPipeline = [
        { step: 1, name: "📝 1. Senaryo & Storyboard", status: "todo", details: "Prompt mühendisliği ile senaryo yazımı" },
        { step: 2, name: "🎨 2. AI Görsel & Video Üretimi", status: "todo", details: "Midjourney/Runway klip üretimi" },
        { step: 3, name: "🎙️ 3. AI Seslendirme & Müzik", status: "todo", details: "ElevenLabs ve Suno AI müzik" },
        { step: 4, name: "✂️ 4. Kurgu, Montaj & Altyazı", status: "todo", details: "CapCut/Premiere ile birleştirme" },
        { step: 5, name: "🎬 5. Final Render & Telif Kontrolü", status: "todo", details: "4K Master Render & Şartname" }
      ];
    }

    const titleEl = document.getElementById('ai-film-title');
    const bodyEl = document.getElementById('ai-film-body');

    if (titleEl) titleEl.textContent = `🎬 ${p.title} - Yapay Zeka Film Üretim Hattı`;

    if (bodyEl) {
      const completedSteps = p.aiFilmPipeline.filter(s => s.status === 'done').length;
      bodyEl.innerHTML = `
        <div style="margin-bottom: 16px; background: var(--bg-elevated); padding: 12px 16px; border-radius: 8px;">
          <div style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 700; margin-bottom: 4px;">
            <span>Prodüksiyon İlerlemesi</span>
            <span style="color: var(--accent-cyan);">${completedSteps} / 5 Aşama (%${completedSteps * 20})</span>
          </div>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" style="width: ${completedSteps * 20}%;"></div>
          </div>
        </div>

        <div class="pipeline-list">
          ${p.aiFilmPipeline.map(s => `
            <div class="pipeline-step-card step-${s.status}">
              <div>
                <div style="font-weight: 800; font-size: 0.95rem; color: var(--text-main);">${s.name}</div>
                <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 2px;">${s.details}</div>
              </div>
              <div>
                <select class="form-control" style="font-size: 0.8rem; padding: 4px 8px;" onchange="app.updatePipelineStepStatus('${p.id}', ${s.step}, this.value)">
                  <option value="todo" ${s.status === 'todo' ? 'selected' : ''}>⏳ Bekliyor</option>
                  <option value="doing" ${s.status === 'doing' ? 'selected' : ''}>⚙️ Sürüyor</option>
                  <option value="done" ${s.status === 'done' ? 'selected' : ''}>✅ Tamamlandı</option>
                </select>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    const modal = document.getElementById('modal-ai-film-pipeline');
    if (modal) modal.classList.add('active');
  }

  updatePipelineStepStatus(projectId, stepNum, newStatus) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (p && p.aiFilmPipeline) {
      const step = p.aiFilmPipeline.find(s => s.step === stepNum);
      if (step) {
        step.status = newStatus;
        const completedSteps = p.aiFilmPipeline.filter(s => s.status === 'done').length;
        p.progress = completedSteps * 20;
        this.saveData();
        this.openAIFilmPipelineModal(projectId);
        this.render();
        this.showToast(`Film aşama durumu güncellendi: ${newStatus.toUpperCase()}`, 'info');
      }
    }
  }

  // H) ÖZEL PROJE DETAY ÇALIŞMA SAYFASI (PROJECT WORKSPACE)
  openProjectDetailView(projectId, subTab = 'overview') {
    this.currentProjectId = projectId;
    this.activeProjectSubTab = subTab;
    this.switchTab('project-detail');
  }

  switchProjectSubTab(subTab) {
    this.activeProjectSubTab = subTab;
    this.renderProjectDetailView();
  }

  saveProjectCodeNotes(projectId) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p) return;

    const textarea = document.getElementById('project-code-textarea');
    if (textarea) {
      p.codeNotes = textarea.value;
      this.saveData();
      this.showToast('💻 Kod & Prompt Notları Saklandı!', 'success');
    }
  }

  addProjectBOMItem(projectId) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p) return;

    const nameEl = document.getElementById('new-bom-name');
    const qtyEl = document.getElementById('new-bom-qty');
    const priceEl = document.getElementById('new-bom-price');

    if (!nameEl || !nameEl.value) {
      alert('Lütfen parça adı giriniz.');
      return;
    }

    if (!p.assignedComponents) p.assignedComponents = [];
    p.assignedComponents.push({
      name: nameEl.value,
      qty: parseInt(qtyEl ? qtyEl.value : 1) || 1,
      unitCost: parseFloat(priceEl ? priceEl.value : 150) || 150
    });

    this.saveData();
    this.renderProjectDetailView();
    this.showToast(`🔧 ${nameEl.value} reçeteye eklendi!`, 'success');
  }

  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  getInputValue(id, fallback = '') {
    const el = document.getElementById(id);
    return el ? el.value.trim() : fallback;
  }

  getNumberInput(id, fallback = 0) {
    const val = this.getInputValue(id, '');
    const parsed = parseFloat(val);
    return isNaN(parsed) ? fallback : parsed;
  }

  // 11. ORTA PANEL ÇALIŞMA SAYFALARI VE HAFTALIK SÜREÇ İŞLEYİCİLERİ
  openProjectDetailView(projectId) {
    this.currentProjectWorkspaceId = projectId;
    this.workspaceActiveTab = 'overview';
    this.switchTab('project-detail');
  }

  switchWorkspaceSubTab(tabName) {
    this.workspaceActiveTab = tabName;
    const project = this.data.projects.find(p => p.id === (this.currentProjectWorkspaceId || 'proj-1')) || this.data.projects[0];
    if (!project) return;

    const comp = this.data.competitions.find(c => c.id === project.competitionId);
    const tasks = this.data.tasks.filter(t => t.projectId === project.id);
    const completedTasks = tasks.filter(t => t.status === 'done').length;
    const students = this.data.students.filter(s => project.assignedStudents && project.assignedStudents.includes(s.id));
    const bom = project.assignedComponents || [];
    const devlog = project.devlog || [];
    const weeklySteps = project.weeklySteps || [];
    const codeSnippet = project.codeSnippet || '// Kod bloğu henüz eklenmedi.';
    const codeLanguage = project.codeLanguage || 'C++ / Arduino IDE';
    const codeLink = project.codeLink || '';

    // Active subnav-tab button styling
    document.querySelectorAll('.subnav-tab').forEach(b => b.classList.remove('active'));
    const activeBtn = document.querySelector(`.subnav-tab[data-subtab="${tabName}"]`);
    if (activeBtn) activeBtn.classList.add('active');

    // Update inner content container
    const contentBox = document.getElementById('workspace-tab-content');
    if (contentBox) {
      contentBox.innerHTML = this.renderWorkspaceSubTabContent(project, comp, tasks, completedTasks, students, bom, devlog, weeklySteps, codeSnippet, codeLanguage, codeLink);
    } else {
      this.renderProjectDetailView();
    }
  }

  renderProjectDetailView() {
    const container = document.getElementById('tab-project-detail');
    if (!container) return;

    const project = this.data.projects.find(p => p.id === (this.currentProjectWorkspaceId || 'proj-1')) || this.data.projects[0];
    if (!project) {
      container.innerHTML = `<div class="card" style="padding: 30px; text-align: center;">Proje bulunamadı. <button class="btn btn-primary" onclick="app.switchTab('projects')">← Projelere Dön</button></div>`;
      return;
    }

    const comp = this.data.competitions.find(c => c.id === project.competitionId);
    const tasks = this.data.tasks.filter(t => t.projectId === project.id);
    const completedTasks = tasks.filter(t => t.status === 'done').length;
    const students = this.data.students.filter(s => project.assignedStudents && project.assignedStudents.includes(s.id));
    const bom = project.assignedComponents || [];
    const devlog = project.devlog || [];
    const weeklySteps = project.weeklySteps || [];
    const codeSnippet = project.codeSnippet || '// Kod bloğu henüz eklenmedi.';
    const codeLanguage = project.codeLanguage || 'C++ / Arduino IDE';
    const codeLink = project.codeLink || '';

    if (!this.workspaceActiveTab) this.workspaceActiveTab = 'overview';

    container.innerHTML = `
      <div class="workspace-top-bar" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
        <button class="btn btn-secondary" onclick="app.switchTab('projects')">← Tüm Projelere Dön</button>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-primary admin-only" onclick="app.openProjectModal('${project.id}')">✏️ Projeyi Düzenle</button>
          <button class="btn btn-secondary" onclick="window.print()">🖨️ Rapor Yazdır</button>
        </div>
      </div>

      <!-- HERO BANNER -->
      <div class="card workspace-hero-card" style="margin-bottom: 24px; background: linear-gradient(135deg, rgba(59, 130, 246, 0.12), rgba(16, 185, 129, 0.12)); border: 1px solid var(--primary);">
        <div class="workspace-hero-content" style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px;">
          <div class="workspace-hero-title-box">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px; flex-wrap: wrap;">
              <span class="badge-status status-${project.status}">
                ${project.status === 'idea' ? '💡 Fikir' : project.status === 'design' ? '✏️ Tasarım' : project.status === 'building' ? '🛠️ Montaj' : project.status === 'coding' ? '💻 Kodlama' : project.status === 'testing' ? '🔍 Test' : '🏆 Hazır!'}
              </span>
              <span style="font-size: 0.85rem; color: var(--accent-cyan); font-weight: 700;">🏆 ${comp ? comp.title : 'Genel Kategori'}</span>
            </div>
            <h1 class="workspace-hero-title" style="font-size: 1.7rem; font-weight: 800; color: var(--text-main); margin-bottom: 6px;">${project.title}</h1>
            <p style="color: var(--text-muted); font-size: 0.9rem; margin: 0;">${project.description || 'Proje açıklaması ve teknik detaylar.'}</p>
          </div>

          <div class="workspace-hero-progress-box" style="text-align: right; background: var(--bg-card); padding: 12px 18px; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
            <div style="font-size: 1.4rem; font-weight: 800; color: var(--accent-cyan);">%${project.progress}</div>
            <div style="font-size: 0.78rem; color: var(--text-muted); font-weight: 700;">İlerleme Tamamlandı</div>
          </div>
        </div>
      </div>

      <!-- PC WORKSPACE SUB-TABS NAV BAR -->
      <div class="workspace-subnav-bar" style="display: flex; gap: 8px; border-bottom: 2px solid var(--border-color); margin-bottom: 24px; overflow-x: auto; padding-bottom: 8px;">
        <button class="subnav-tab ${this.workspaceActiveTab === 'overview' ? 'active' : ''}" data-subtab="overview" onclick="app.switchWorkspaceSubTab('overview')">📌 Genel Özet</button>
        ${project.projectType === 'weekly' || weeklySteps.length > 0 ? `
          <button class="subnav-tab ${this.workspaceActiveTab === 'weekly' ? 'active' : ''}" data-subtab="weekly" onclick="app.switchWorkspaceSubTab('weekly')">🗓️ Haftalık Süreç (${weeklySteps.length})</button>
        ` : ''}
        <button class="subnav-tab ${this.workspaceActiveTab === 'code' ? 'active' : ''}" data-subtab="code" onclick="app.switchWorkspaceSubTab('code')">💻 Kodlar</button>
        <button class="subnav-tab ${this.workspaceActiveTab === 'devlog' ? 'active' : ''}" data-subtab="devlog" onclick="app.switchWorkspaceSubTab('devlog')">📝 Günlük (${devlog.length})</button>
        <button class="subnav-tab ${this.workspaceActiveTab === 'bom' ? 'active' : ''}" data-subtab="bom" onclick="app.switchWorkspaceSubTab('bom')">🛠️ Malzemeler (${bom.length})</button>
        <button class="subnav-tab ${this.workspaceActiveTab === 'team' ? 'active' : ''}" data-subtab="team" onclick="app.switchWorkspaceSubTab('team')">👥 Ekip (${students.length})</button>
        <button class="subnav-tab ${this.workspaceActiveTab === 'tasks' ? 'active' : ''}" data-subtab="tasks" onclick="app.switchWorkspaceSubTab('tasks')">📋 Görevler (${tasks.length})</button>
      </div>

      <!-- MOBİL AKILLI AÇILIR MENÜ (DROPDOWN SELECT) -->
      <div class="workspace-mobile-tab-select">
        <label style="font-size: 0.76rem; font-weight: 800; color: var(--text-dim); text-transform: uppercase; margin-bottom: 6px; display: block;">📂 Aktif Çalışma Bölümü:</label>
        <div class="workspace-dropdown-wrapper">
          <select class="workspace-tab-dropdown" onchange="app.switchWorkspaceSubTab(this.value)">
            <option value="overview" ${this.workspaceActiveTab === 'overview' ? 'selected' : ''}>📌 Genel Özet</option>
            ${project.projectType === 'weekly' || weeklySteps.length > 0 ? `
              <option value="weekly" ${this.workspaceActiveTab === 'weekly' ? 'selected' : ''}>🗓️ Haftalık Süreç (${weeklySteps.length})</option>
            ` : ''}
            <option value="code" ${this.workspaceActiveTab === 'code' ? 'selected' : ''}>💻 Kodlar & Yazılım</option>
            <option value="devlog" ${this.workspaceActiveTab === 'devlog' ? 'selected' : ''}>📝 Gelişim Günlüğü (${devlog.length})</option>
            <option value="bom" ${this.workspaceActiveTab === 'bom' ? 'selected' : ''}>🛠️ Malzeme Listesi (${bom.length})</option>
            <option value="team" ${this.workspaceActiveTab === 'team' ? 'selected' : ''}>👥 Ekip & Görevliler (${students.length})</option>
            <option value="tasks" ${this.workspaceActiveTab === 'tasks' ? 'selected' : ''}>📋 Görevler (${tasks.length})</option>
          </select>
          <span class="dropdown-chevron">▼</span>
        </div>
      </div>

      <!-- SUB-TAB CONTENT PANEL -->
      <div id="workspace-tab-content">
        ${this.renderWorkspaceSubTabContent(project, comp, tasks, completedTasks, students, bom, devlog, weeklySteps, codeSnippet, codeLanguage, codeLink)}
      </div>
    `;
  }

  renderWorkspaceSubTabContent(project, comp, tasks, completedTasks, students, bom, devlog, weeklySteps, codeSnippet, codeLanguage, codeLink) {
    const tab = this.workspaceActiveTab;

    if (tab === 'code') {
      return `
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
            <div>
              <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 4px;">💻 Proje Yazılım & Versiyon Kodları</h3>
              <span class="badge-status btn-secondary" style="font-weight: 700;">📂 Dil / Ortam: ${codeLanguage}</span>
            </div>
            <div style="display: flex; gap: 8px;">
              ${codeLink ? `<a href="${codeLink}" target="_blank" class="btn btn-sm btn-secondary">🔗 GitHub / Repo</a>` : ''}
              <button class="btn btn-sm btn-primary admin-only" onclick="app.openEditCodeModal('${project.id}')">✏️ Kodları Düzenle (Yönetici)</button>
            </div>
          </div>

          <!-- 3 ADET KOD VERSİYON VE DOSYA SEÇİM AÇILIR KUTULARI -->
          <div style="background: var(--bg-card-inner); padding: 12px 14px; border-radius: var(--radius-md); border: 1px solid var(--border-color); margin-bottom: 16px; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px;">
            <div>
              <label style="font-size: 0.76rem; color: var(--text-muted); font-weight: 700; display: block; margin-bottom: 4px;">📦 Sürüm Versiyonu</label>
              <select class="form-control" id="code-ver-select" style="font-size: 0.82rem;" onchange="app.changeCodeVariant()">
                <option value="v1">v1.0 - Temel Sürüm (Arduino C++)</option>
                <option value="v2" selected>v2.0 - PID Çizgi İzleyen & Sensör Kalibrasyonu</option>
                <option value="v3">v3.0 - ESP32 Wifi Web & AI Kamera</option>
              </select>
            </div>
            <div>
              <label style="font-size: 0.76rem; color: var(--text-muted); font-weight: 700; display: block; margin-bottom: 4px;">📄 Kod Modülü / Dosya</label>
              <select class="form-control" id="code-file-select" style="font-size: 0.82rem;" onchange="app.changeCodeVariant()">
                <option value="main" selected>main.cpp (Ana Döngü)</option>
                <option value="motor">motor_driver.h (Motor Sürücü Kütüphanesi)</option>
                <option value="sensor">sensor_calib.ino (Sensör Test Yazılımı)</option>
              </select>
            </div>
            <div>
              <label style="font-size: 0.76rem; color: var(--text-muted); font-weight: 700; display: block; margin-bottom: 4px;">🛠️ Çalışma Ortamı</label>
              <select class="form-control" id="code-env-select" style="font-size: 0.82rem;" onchange="app.changeCodeVariant()">
                <option value="arduino" selected>Arduino IDE (C/C++)</option>
                <option value="mblock">mBlock 5 (Python/Blok)</option>
                <option value="ros">ROS2 / MicroPython</option>
              </select>
            </div>
          </div>

          <pre id="code-snippet-pre" style="background: #0f172a; color: #38bdf8; padding: 18px; border-radius: var(--radius-md); font-family: monospace; font-size: 0.88rem; overflow-x: auto; max-height: 500px; border: 1px solid var(--border-color); line-height: 1.5;">${this.escapeHtml(codeSnippet)}</pre>
        </div>
      `;
    }

    if (tab === 'weekly') {
      return `
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
            <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main);">🗓️ Haftalık Müfredat Süreç Adımları</h3>
            <button class="btn btn-sm btn-primary admin-only" onclick="app.openAddWeekModal('${project.id}')">+ Yeni Hafta Adımı Ekle</button>
          </div>
          <div style="display: flex; flex-direction: column; gap: 12px;">
            ${weeklySteps.map((step, idx) => `
              <div class="weekly-step-card" style="background: var(--bg-card-inner); border-left: 4px solid ${step.status === 'done' ? 'var(--accent-emerald)' : step.status === 'in_progress' ? 'var(--primary)' : 'var(--border-color)'}; border-top: 1px solid var(--border-color); border-right: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color); padding: 14px 16px; border-radius: var(--radius-md);">
                <div class="weekly-step-header" style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 10px;">
                  <div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
                      <span class="ticker-badge" style="background: rgba(59, 130, 246, 0.12); color: var(--primary);">Hafta ${step.week}</span>
                      <strong class="weekly-step-title" style="color: var(--text-main); font-size: 0.98rem;">${this.escapeHtml(step.title)}</strong>
                    </div>
                    <div class="weekly-step-meta" style="font-size: 0.82rem; color: var(--text-muted); margin-top: 6px;">📅 <strong>Tarih:</strong> ${step.date || 'Tarih belirtilmedi'} • 💬 <strong>Not:</strong> ${this.escapeHtml(step.note || 'Not yok')}</div>
                  </div>
                  <div class="weekly-step-actions" style="display: flex; align-items: center; gap: 8px;">
                    <span class="stock-badge ${step.status === 'done' ? 'stock-ok' : step.status === 'in_progress' ? 'stock-low' : 'stock-out'}">
                      ${step.status === 'done' ? '✅ Tamamlandı' : step.status === 'in_progress' ? '🚧 Devam Ediyor' : '⏳ Bekliyor'}
                    </span>
                    <button class="btn btn-sm btn-secondary admin-only" onclick="app.openEditWeekModal('${project.id}', ${idx})">✏️ Düzenle</button>
                  </div>
                </div>
              </div>
            `).join('')}
            ${weeklySteps.length === 0 ? '<p style="color: var(--text-muted);">Henüz haftalık süreç adımı eklenmedi.</p>' : ''}
          </div>
        </div>
      `;
    }

    if (tab === 'devlog') {
      return `
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
            <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main);">📝 Gelişim Günlüğü Kayıtları</h3>
            <button class="btn btn-sm btn-primary admin-only" onclick="app.openAddDevLogModal('${project.id}')">+ Yeni Günlük Kaydı Ekle</button>
          </div>
          <div style="display: flex; flex-direction: column; gap: 14px;">
            ${devlog.map((log, idx) => `
              <div style="background: var(--bg-card-inner); border-left: 4px solid var(--accent-cyan); padding: 14px 16px; border-radius: var(--radius-md); border-top: 1px solid var(--border-color); border-right: 1px solid var(--border-color); border-bottom: 1px solid var(--border-color);">
                <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                  <strong style="color: var(--text-main); font-size: 1rem;">${log.title}</strong>
                  <span style="font-size: 0.78rem; color: var(--text-muted);">📅 ${log.date} • 👤 ${log.author || 'Atölye Ekibi'}</span>
                </div>
                <p style="color: var(--text-muted); font-size: 0.88rem; margin-top: 8px; line-height: 1.4;">${log.notes || log.text || ''}</p>
                <div class="admin-only" style="margin-top: 8px; text-align: right;">
                  <button class="btn btn-sm btn-secondary" onclick="app.openEditDevLogModal('${project.id}', ${idx})">✏️ Düzenle</button>
                  <button class="btn btn-sm btn-danger" onclick="app.deleteDevLogEntry('${project.id}', ${idx})">🗑️ Sil</button>
                </div>
              </div>
            `).join('')}
            ${devlog.length === 0 ? '<p style="color: var(--text-muted);">Henüz gelişim günlüğü kaydı bulunmuyor.</p>' : ''}
          </div>
        </div>
      `;
    }

    if (tab === 'bom') {
      return `
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
            <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main);">🛠️ Proje Malzeme Listesi (BOM)</h3>
            <button class="btn btn-sm btn-primary admin-only" onclick="app.openAddBOMModal('${project.id}')">+ Envanterden Malzeme Ekle</button>
          </div>

          <!-- PC TABLO GÖRÜNÜMÜ -->
          <div class="bom-desktop-table">
            <table class="data-table" style="width: 100%;">
              <thead>
                <tr>
                  <th>Malzeme Adı</th>
                  <th>Miktar</th>
                  <th>Envanter Durumu</th>
                  <th class="admin-only" style="text-align: right;">İşlem</th>
                </tr>
              </thead>
              <tbody>
                ${bom.map((item, idx) => {
                  const invItem = this.data.inventory.find(i => i.name.toLowerCase().trim() === item.name.toLowerCase().trim());
                  return `
                    <tr>
                      <td><strong style="color: var(--text-main);">${this.escapeHtml(item.name)}</strong></td>
                      <td><span class="badge-status btn-secondary" style="font-weight: 800;">${item.qty} Adet</span></td>
                      <td>${invItem ? `<button class="btn btn-sm btn-secondary" onclick="app.showInventoryUsageDetails('${invItem.id}')">📍 ${this.escapeHtml(invItem.location || 'Atölye')} (${invItem.totalStock - invItem.usedStock} Kalan)</button>` : '<span style="color: var(--text-muted);">Özel Malzeme</span>'}</td>
                      <td class="admin-only" style="text-align: right;">
                        <button class="btn btn-sm btn-danger" onclick="app.deleteBOMItem('${project.id}', ${idx})">🗑️ Kaldır</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
                ${bom.length === 0 ? '<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">Henüz eklenmiş malzeme bulunmuyor.</td></tr>' : ''}
              </tbody>
            </table>
          </div>

          <!-- MOBİL KART LİSTESİ GÖRÜNÜMÜ -->
          <div class="bom-mobile-list" style="display: flex; flex-direction: column; gap: 10px;">
            ${bom.map((item, idx) => {
              const invItem = this.data.inventory.find(i => i.name.toLowerCase().trim() === item.name.toLowerCase().trim());
              return `
                <div class="bom-mobile-card" style="background: var(--bg-card-inner); border: 1px solid var(--border-color); padding: 12px 14px; border-radius: var(--radius-md);">
                  <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px; gap: 10px;">
                    <strong style="font-size: 0.95rem; color: var(--text-main); line-height: 1.3;">🛠️ ${this.escapeHtml(item.name)}</strong>
                    <span class="badge-status btn-secondary" style="font-weight: 800; font-size: 0.78rem; white-space: nowrap;">${item.qty} Adet</span>
                  </div>
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 6px; font-size: 0.82rem; gap: 8px; flex-wrap: wrap;">
                    <div>
                      ${invItem ? `
                        <button class="btn btn-sm btn-secondary" style="font-size: 0.75rem; padding: 4px 8px;" onclick="app.showInventoryUsageDetails('${invItem.id}')">
                          📍 ${this.escapeHtml(invItem.location || 'Atölye')} (${invItem.totalStock - invItem.usedStock} Kalan)
                        </button>
                      ` : '<span style="color: var(--text-muted); font-weight: 600;">🏷️ Özel Malzeme</span>'}
                    </div>
                    <div class="admin-only">
                      <button class="btn btn-sm btn-danger" style="font-size: 0.75rem; padding: 4px 8px;" onclick="app.deleteBOMItem('${project.id}', ${idx})">🗑️ Kaldır</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
            ${bom.length === 0 ? '<p style="color: var(--text-muted); text-align: center; margin: 10px 0;">Henüz malzeme eklenmedi.</p>' : ''}
          </div>
        </div>
      `;
    }

    if (tab === 'team') {
      return `
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
            <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main);">👥 Görevli Proje Ekibi</h3>
            <button class="btn btn-sm btn-primary admin-only" onclick="app.switchTab('students')">🎓 Öğrencileri Yönet</button>
          </div>
          <div class="grid-3">
            ${students.map(s => `
              <div style="background: var(--bg-card-inner); border: 1px solid var(--border-color); padding: 14px; border-radius: var(--radius-md);">
                <strong style="color: var(--text-main); font-size: 0.95rem;">🎓 ${s.fullName}</strong>
                <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 4px;">🏫 ${s.grade || 'Öğrenci'} • 🛠️ ${s.role || 'Takım Üyesi'}</div>
              </div>
            `).join('')}
            ${students.length === 0 ? '<p style="color: var(--text-muted);">Projeye henüz öğrenci atanmadı.</p>' : ''}
          </div>
        </div>
      `;
    }

    if (tab === 'tasks') {
      return `
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
            <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main);">📋 Projeye Ait Görevler</h3>
            <button class="btn btn-sm btn-primary admin-only" onclick="app.openTaskModal()">+ Yeni Görev Ekle</button>
          </div>
          <div style="display: flex; flex-direction: column; gap: 10px;">
            ${tasks.map(t => this.createTaskMiniRowHtml(t)).join('')}
            ${tasks.length === 0 ? '<p style="color: var(--text-muted);">Henüz projeye atanmış görev yok.</p>' : ''}
          </div>
        </div>
      `;
    }

    // Default Overview Tab
    return `
      <div class="grid-2">
        <div class="card">
          <h3 style="font-size: 1.1rem; font-weight: 800; color: var(--text-main); margin-bottom: 12px;">📌 Proje Durum Özeti</h3>
          <p style="color: var(--text-muted); font-size: 0.9rem; line-height: 1.5;">${project.description || 'Detay açıklaması.'}</p>
          
          <div style="margin-top: 18px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
            <div style="background: var(--bg-card-inner); padding: 10px; border-radius: var(--radius-md); text-align: center; border: 1px solid var(--border-color);">
              <div style="font-size: 1.1rem; font-weight: 800; color: var(--text-main);">${tasks.length}</div>
              <div style="font-size: 0.75rem; color: var(--text-muted);">Toplam Görev</div>
            </div>
            <div style="background: var(--bg-card-inner); padding: 10px; border-radius: var(--radius-md); text-align: center; border: 1px solid var(--border-color);">
              <div style="font-size: 1.1rem; font-weight: 800; color: var(--accent-emerald);">${completedTasks}</div>
              <div style="font-size: 0.75rem; color: var(--text-muted);">Tamamlanan</div>
            </div>
          </div>
        </div>

        <div class="card">
          <h3 style="font-size: 1.1rem; font-weight: 800; color: var(--text-main); margin-bottom: 12px;">👥 Ekip & Malzeme Özet</h3>
          <div style="font-size: 0.88rem; color: var(--text-muted); display: flex; flex-direction: column; gap: 8px;">
            <div>👥 <strong>Görevli Öğrenciler (${students.length}):</strong> ${students.map(s => s.fullName).join(', ') || 'Atanmadı'}</div>
            <div>🛠️ <strong>Ekli Malzeme Çeşidi:</strong> ${bom.length} Adet Malzeme</div>
            <div>📝 <strong>Gelişim Günlüğü:</strong> ${devlog.length} Kayıt Girildi</div>
          </div>
        </div>
      </div>
    `;
  }

  // Workspace Modals Openers & Handlers
  openEditCodeModal(projectId) {
    const project = this.data.projects.find(p => p.id === projectId);
    if (!project) return;
    this.currentEditProjectId = projectId;
    document.getElementById('code-language').value = project.codeLanguage || 'C++ / Arduino IDE';
    document.getElementById('code-link').value = project.codeLink || '';
    document.getElementById('code-snippet').value = project.codeSnippet || '';
    document.getElementById('modal-edit-code').classList.add('active');
  }

  saveCodeFromModal(e) {
    if (e) e.preventDefault();
    const p = this.data.projects.find(x => x.id === this.currentEditProjectId);
    if (!p) return;
    p.codeLanguage = document.getElementById('code-language').value;
    p.codeLink = document.getElementById('code-link').value;
    p.codeSnippet = document.getElementById('code-snippet').value;
    this.saveData();
    this.closeAllModals();
    this.renderProjectDetailView();
    this.showToast('Proje kodları güncellendi!', 'success');
  }

  openAddDevLogModal(projectId) {
    this.currentEditProjectId = projectId;
    document.getElementById('devlog-index').value = "-1";
    document.getElementById('devlog-date').value = new Date().toISOString().split('T')[0];
    document.getElementById('devlog-author').value = "";
    document.getElementById('devlog-entry-title').value = "";
    document.getElementById('devlog-notes').value = "";
    document.getElementById('modal-devlog-title').textContent = "📝 Gelişim Günlüğü Kaydı Ekle";
    document.getElementById('modal-edit-devlog').classList.add('active');
  }

  openEditDevLogModal(projectId, idx) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p || !p.devlog || !p.devlog[idx]) return;
    this.currentEditProjectId = projectId;
    const log = p.devlog[idx];
    document.getElementById('devlog-index').value = idx;
    document.getElementById('devlog-date').value = log.date || new Date().toISOString().split('T')[0];
    document.getElementById('devlog-author').value = log.author || "";
    document.getElementById('devlog-entry-title').value = log.title || "";
    document.getElementById('devlog-notes').value = log.notes || log.text || "";
    document.getElementById('modal-devlog-title').textContent = "📝 Gelişim Günlüğü Kaydını Düzenle";
    document.getElementById('modal-edit-devlog').classList.add('active');
  }

  saveDevLogFromModal(e) {
    if (e) e.preventDefault();
    const p = this.data.projects.find(x => x.id === this.currentEditProjectId);
    if (!p) return;
    if (!p.devlog) p.devlog = [];

    const idx = parseInt(document.getElementById('devlog-index').value);
    const date = document.getElementById('devlog-date').value;
    const author = document.getElementById('devlog-author').value;
    const title = document.getElementById('devlog-entry-title').value;
    const notes = document.getElementById('devlog-notes').value;

    if (idx >= 0 && p.devlog[idx]) {
      p.devlog[idx] = { date, author, title, notes, text: notes };
    } else {
      p.devlog.unshift({ date, author, title, notes, text: notes });
    }

    this.saveData();
    this.closeAllModals();
    this.renderProjectDetailView();
    this.showToast('Gelişim günlüğü güncellendi!', 'success');
  }

  deleteDevLogEntry(projectId, idx) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p || !p.devlog) return;
    p.devlog.splice(idx, 1);
    this.saveData();
    this.renderProjectDetailView();
    this.showToast('Günlük kaydı silindi.', 'info');
  }

  openAddBOMModal(projectId) {
    this.currentEditProjectId = projectId;
    const select = document.getElementById('bom-select-inventory');
    select.innerHTML = '<option value="">-- Atölye Envanterinden Malzeme Seçin --</option>';
    this.data.inventory.forEach(inv => {
      const rem = inv.totalStock - inv.usedStock;
      select.innerHTML += `<option value="${inv.id}" data-name="${inv.name}">${inv.name} (Kalan: ${rem} ${inv.unit})</option>`;
    });
    document.getElementById('bom-item-name').value = "";
    document.getElementById('bom-item-qty').value = "1";
    document.getElementById('modal-edit-bom').classList.add('active');
  }

  onBOMInventorySelectChange(sel) {
    const opt = sel.options[sel.selectedIndex];
    if (opt && opt.dataset.name) {
      document.getElementById('bom-item-name').value = opt.dataset.name;
    }
  }

  saveBOMFromModal(e) {
    if (e) e.preventDefault();
    const p = this.data.projects.find(x => x.id === this.currentEditProjectId);
    if (!p) return;
    if (!p.assignedComponents) p.assignedComponents = [];

    const select = document.getElementById('bom-select-inventory');
    const invId = select.value;
    const name = document.getElementById('bom-item-name').value.trim();
    const qty = parseInt(document.getElementById('bom-item-qty').value) || 1;

    if (!name) return;

    if (invId) {
      const invItem = this.data.inventory.find(i => i.id === invId);
      if (invItem) {
        invItem.usedStock = (invItem.usedStock || 0) + qty;
      }
    }

    const existing = p.assignedComponents.find(c => c.name.toLowerCase().trim() === name.toLowerCase().trim());
    if (existing) {
      existing.qty += qty;
    } else {
      p.assignedComponents.push({ name, qty });
    }

    this.saveData();
    this.closeAllModals();
    this.renderProjectDetailView();
    this.showToast('Malzeme eklendi ve stoktan düşüldü!', 'success');
  }

  deleteBOMItem(projectId, idx) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p || !p.assignedComponents || !p.assignedComponents[idx]) return;
    const item = p.assignedComponents[idx];
    const invItem = this.data.inventory.find(i => i.name.toLowerCase().trim() === item.name.toLowerCase().trim());
    if (invItem) {
      invItem.usedStock = Math.max(0, (invItem.usedStock || 0) - item.qty);
    }
    p.assignedComponents.splice(idx, 1);
    this.saveData();
    this.renderProjectDetailView();
    this.showToast('Malzeme kaldırıldı ve stok iade edildi.', 'info');
  }

  openAddWeekModal(projectId) {
    this.currentEditProjectId = projectId;
    const p = this.data.projects.find(x => x.id === projectId);
    const nextWeek = p && p.weeklySteps ? p.weeklySteps.length + 1 : 1;
    document.getElementById('week-index').value = "-1";
    document.getElementById('week-num').value = nextWeek;
    document.getElementById('week-status').value = "pending";
    document.getElementById('week-step-title').value = "";
    document.getElementById('week-date').value = "";
    document.getElementById('week-note').value = "";
    document.getElementById('modal-week-title').textContent = "🗓️ Yeni Haftalık Adım Ekle";
    document.getElementById('modal-edit-week').classList.add('active');
  }

  openEditWeekModal(projectId, idx) {
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p || !p.weeklySteps || !p.weeklySteps[idx]) return;
    this.currentEditProjectId = projectId;
    const step = p.weeklySteps[idx];
    document.getElementById('week-index').value = idx;
    document.getElementById('week-num').value = step.week || (idx + 1);
    document.getElementById('week-status').value = step.status || "pending";
    document.getElementById('week-step-title').value = step.title || "";
    document.getElementById('week-date').value = step.date || "";
    document.getElementById('week-note').value = step.note || "";
    document.getElementById('modal-week-title').textContent = "🗓️ Haftalık Adımı Düzenle";
    document.getElementById('modal-edit-week').classList.add('active');
  }

  saveWeekStepFromModal(e) {
    if (e) e.preventDefault();
    const p = this.data.projects.find(x => x.id === this.currentEditProjectId);
    if (!p) return;
    if (!p.weeklySteps) p.weeklySteps = [];

    const idx = parseInt(document.getElementById('week-index').value);
    const week = parseInt(document.getElementById('week-num').value) || 1;
    const status = document.getElementById('week-status').value;
    const title = document.getElementById('week-step-title').value;
    const date = document.getElementById('week-date').value;
    const note = document.getElementById('week-note').value;

    if (idx >= 0 && p.weeklySteps[idx]) {
      p.weeklySteps[idx] = { week, title, date, status, note };
    } else {
      p.weeklySteps.push({ week, title, date, status, note });
    }

    const doneCount = p.weeklySteps.filter(s => s.status === 'done').length;
    p.progress = Math.round((doneCount / p.weeklySteps.length) * 100);

    this.saveData();
    this.closeAllModals();
    this.renderProjectDetailView();
    this.showToast('Haftalık süreç güncellendi!', 'success');
  }

  // 12. KOD SEÇENEKLERİ DİNAMİK DEĞİŞTİRİCİ
  changeCodeVariant() {
    const ver = document.getElementById('code-ver-select')?.value || 'v2';
    const file = document.getElementById('code-file-select')?.value || 'main';
    const env = document.getElementById('code-env-select')?.value || 'arduino';
    const pre = document.getElementById('code-snippet-pre');

    if (!pre) return;

    let snippet = '';

    if (ver === 'v1') {
      snippet = `// ========================================================\n// Kovan - v1.0 Temel Motor & Çizgi İzleyen Yazılımı\n// Kart: Arduino UNO / Nano (Ortam: ${env.toUpperCase()})\n// Dosya: ${file}\n// ========================================================\n\n#define MOTOR_LEFT_PWM 5\n#define MOTOR_LEFT_DIR 4\n#define MOTOR_RIGHT_PWM 6\n#define MOTOR_RIGHT_DIR 7\n#define SENSOR_CENTER A0\n\nvoid setup() {\n  pinMode(MOTOR_LEFT_PWM, OUTPUT);\n  pinMode(MOTOR_LEFT_DIR, OUTPUT);\n  pinMode(MOTOR_RIGHT_PWM, OUTPUT);\n  pinMode(MOTOR_RIGHT_DIR, OUTPUT);\n  Serial.begin(9600);\n  Serial.println("Kovan v1.0 Baslatildi...");\n}\n\nvoid loop() {\n  int sensorVal = analogRead(SENSOR_CENTER);\n  if (sensorVal > 500) {\n    // Siyah cizgi algilandi - İleri git\n    digitalWrite(MOTOR_LEFT_DIR, HIGH);\n    analogWrite(MOTOR_LEFT_PWM, 180);\n    digitalWrite(MOTOR_RIGHT_DIR, HIGH);\n    analogWrite(MOTOR_RIGHT_PWM, 180);\n  } else {\n    // Sol duzeltme\n    digitalWrite(MOTOR_LEFT_DIR, HIGH);\n    analogWrite(MOTOR_LEFT_PWM, 100);\n    digitalWrite(MOTOR_RIGHT_DIR, HIGH);\n    analogWrite(MOTOR_RIGHT_PWM, 220);\n  }\n}`;
    } else if (ver === 'v2') {
      snippet = `// ========================================================\n// Kovan - v2.0 PID Kontrollü Hızlı Çizgi İzleyen\n// Kütüphane: QTRSensors PID & TB6612FNG (Ortam: ${env.toUpperCase()})\n// Dosya: ${file}\n// ========================================================\n\n#include <QTRSensors.h>\n\nfloat Kp = 0.25;\nfloat Ki = 0.0001;\nfloat Kd = 1.8;\n\nint lastError = 0;\nint integral = 0;\nconst int baseSpeed = 200;\nconst int maxSpeed = 255;\n\nvoid applyPID() {\n  int position = qtr.readLineBlack(sensorValues);\n  int error = position - 3500;\n\n  integral += error;\n  int derivative = error - lastError;\n  int motorSpeed = (Kp * error) + (Ki * integral) + (Kd * derivative);\n  lastError = error;\n\n  int leftSpeed = baseSpeed + motorSpeed;\n  int rightSpeed = baseSpeed - motorSpeed;\n\n  setMotorSpeeds(constrain(leftSpeed, 0, maxSpeed), constrain(rightSpeed, 0, maxSpeed));\n}`;
    } else {
      snippet = `# ========================================================\n# Kovan - v3.0 ESP32 Cam Wifi & Yapay Zeka Kamera\n# Dil: MicroPython / Python 3.10 (Ortam: ${env.toUpperCase()})\n# Dosya: ${file}\n# ========================================================\n\nimport camera\nimport socket\nimport time\n\ndef start_stream():\n    camera.init(0, format=camera.JPEG)\n    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)\n    server.bind(('0.0.0.0', 80))\n    server.listen(5)\n    print("Kovan Kamera Yayini Aktif: http://192.168.1.100")\n\n    while True:\n        conn, addr = server.accept()\n        img = camera.capture()\n        conn.sendall(b'--frame\\r\\nContent-Type: image/jpeg\\r\\n\\r\\n' + img + b'\\r\\n')\n        conn.close()\n\nif __name__ == '__main__':\n    start_stream()`;
    }

    pre.textContent = snippet;
  }

  // BİLDİRİM SİSTEMİ MANTIGI (NOTIFICATIONS SYSTEM)
  loadNotifications() {
    const saved = localStorage.getItem('atolye_pro_notifs_v1');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      { id: 'notif-1', title: '⚠️ Kritik Stok Uyarısı', text: 'Hızlı Çizgi İzleyen Sensör Kartı stoku kritik seviyede (1 Adet).', isRead: false, type: 'rose', date: '10 dk önce' },
      { id: 'notif-2', title: '🏆 TEKNOFEST Başvurusu', text: 'İHA ve Elektrikli Araç başvuruları için son 14 gün.', isRead: false, type: 'cyan', date: '1 saat önce' },
      { id: 'notif-3', title: '✅ Görev Tamamlandı', text: 'Motor sürücü kartı lehimlemesi bitirildi.', isRead: false, type: 'emerald', date: 'Dün' }
    ];
  }

  saveNotifications() {
    localStorage.setItem('atolye_pro_notifs_v1', JSON.stringify(this.notifications));
    this.renderNotifications();
  }

  renderNotifications() {
    if (!this.notifications) this.notifications = this.loadNotifications();
    const unreadCount = this.notifications.filter(n => !n.isRead).length;

    // Header Zili Üzerindeki Sayısal Rozeti Güncelle
    const badge = document.getElementById('notif-count-badge');
    if (badge) {
      if (unreadCount > 0) {
        badge.textContent = unreadCount;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    // Popover İçeriğini Dinamik Oluştur
    const popover = document.getElementById('dropdown-notifications');
    if (!popover) return;

    popover.innerHTML = `
      <div style="padding: 12px 14px; border-bottom: 1px solid var(--border-color); font-weight: 800; font-size: 0.88rem; color: var(--text-main); display: flex; justify-content: space-between; align-items: center; background: var(--bg-card-inner);">
        <div style="display: flex; align-items: center; gap: 6px;">
          <span>🔔 Sistem Bildirimleri</span>
          ${unreadCount > 0 ? `<span class="stock-badge stock-low" style="font-size: 0.68rem; padding: 2px 6px;">${unreadCount} Yeni</span>` : '<span class="stock-badge stock-ok" style="font-size: 0.68rem; padding: 2px 6px;">Okundu</span>'}
        </div>
        ${unreadCount > 0 ? `
          <button class="btn btn-sm btn-secondary" onclick="app.markAllNotificationsRead()" style="font-size: 0.72rem; padding: 3px 8px;">✓ Tümünü Okundu Yap</button>
        ` : `
          <button class="btn btn-sm btn-secondary" onclick="app.clearAllNotifications()" style="font-size: 0.72rem; padding: 3px 8px; color: var(--text-muted);">🗑️ Temizle</button>
        `}
      </div>

      <div style="max-height: 280px; overflow-y: auto;">
        ${this.notifications.length > 0 ? this.notifications.map(n => `
          <div style="padding: 12px 14px; border-bottom: 1px solid var(--border-color); font-size: 0.82rem; color: var(--text-main); line-height: 1.4; background: ${n.isRead ? 'transparent' : 'rgba(59, 130, 246, 0.05)'}; display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
            <div style="flex: 1;">
              <strong style="color: var(--accent-${n.type || 'cyan'}); font-size: 0.85rem;">${n.title}</strong>
              <div style="color: var(--text-muted); margin-top: 3px;">${n.text}</div>
              <div style="font-size: 0.7rem; color: var(--text-muted); margin-top: 4px; font-weight: 600;">🕒 ${n.date}</div>
            </div>
            ${!n.isRead ? `
              <button title="Okundu olarak işaretle ve listeden kaldır" class="btn btn-sm btn-secondary" onclick="app.markNotificationRead('${n.id}')" style="font-size: 0.7rem; padding: 2px 6px; border-radius: 50%; min-width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;">✓</button>
            ` : ''}
          </div>
        `).join('') : `
          <div style="padding: 24px; text-align: center; color: var(--text-muted); font-size: 0.85rem;">
            🎉 Yeni bildiriminiz bulunmuyor.
          </div>
        `}
      </div>
    `;
  }

  markNotificationRead(id) {
    const notif = this.notifications.find(n => n.id === id);
    if (notif) {
      notif.isRead = true;
      this.saveNotifications();
    }
  }

  markAllNotificationsRead() {
    if (this.notifications) {
      this.notifications.forEach(n => n.isRead = true);
      this.saveNotifications();
      this.showToast('Tüm bildirimler okundu olarak işaretlendi.', 'info');
    }
  }

  clearAllNotifications() {
    this.notifications = [];
    this.saveNotifications();
    this.showToast('Bildirim kutusu temizlendi.', 'info');
  }

  // 13. HEADER İKON BUTON AKSİYONLARI
  toggleNotificationsDropdown(e) {
    if (e) e.stopPropagation();
    const dropdown = document.getElementById('dropdown-notifications');
    if (dropdown) {
      this.renderNotifications();
      dropdown.classList.toggle('active');
    }
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        this.showToast('Tam ekran modu başlatılamadı.', 'warning');
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  }

  // 14. ⏱️ SAHA TESTİ & CANLI KRONOMETRE MODÜLÜ
  renderStopwatchTab() {
    const container = document.getElementById('tab-stopwatch');
    if (!container) return;

    if (this.stopwatchTime === undefined) this.stopwatchTime = 0;
    if (!this.stopwatchLaps) this.stopwatchLaps = [];
    if (!this.data.testRuns) this.data.testRuns = [];

    const formattedTime = this.formatStopwatchTime(this.stopwatchTime);
    const bestLapMs = this.stopwatchLaps.length > 0 ? Math.min(...this.stopwatchLaps.map(l => l.ms)) : null;
    const savedRuns = this.data.testRuns;

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">⏱️ Saha Testi & Canlı Kronometre Dereceleri</div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 16px; text-align: center;">⏱️ Canlı Milisaniye Kronometresi</h3>
          
          <div class="stopwatch-display" id="stopwatch-val">${formattedTime}</div>

          <div style="display: flex; justify-content: center; gap: 10px; margin-bottom: 20px; flex-wrap: wrap;">
            <button class="btn btn-primary btn-lg" onclick="app.toggleStopwatchTimer()">${this.stopwatchInterval ? '⏸️ Durdur' : '▶️ Başlat'}</button>
            <button class="btn btn-cyan btn-lg" onclick="app.recordStopwatchLap()" ${!this.stopwatchInterval ? 'disabled' : ''}>🚩 Tur (Lap) At</button>
            <button class="btn btn-secondary btn-lg" onclick="app.resetStopwatchTimer()">🔄 Sıfırla</button>
          </div>

          <!-- Test Sonucunu Projeye Kaydetme Formu -->
          <div style="background: var(--bg-card-inner); padding: 14px; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
            <strong style="color: var(--text-main); font-size: 0.9rem; display: block; margin-bottom: 8px;">💾 Dereceyi Projeye Kaydet:</strong>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px;">
              <select class="form-control" id="sw-project-select">
                ${this.data.projects.map(p => `<option value="${p.id}">${p.title}</option>`).join('')}
              </select>
              <input type="text" class="form-control" id="sw-test-name" placeholder="Parkur Adı (Örn: Çizgi İzleyen Pist A)">
            </div>
            <button class="btn btn-emerald" style="width: 100%; justify-content: center;" onclick="app.saveStopwatchRunToProject()">💾 Saha Test Derecesini Kaydet</button>
          </div>
        </div>

        <div class="card">
          <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 12px;">🚩 Tur Dereceleri (${this.stopwatchLaps.length})</h3>
          <div style="max-height: 380px; overflow-y: auto; border: 1px solid var(--border-color); border-radius: var(--radius-md);">
            ${this.stopwatchLaps.map((lap, idx) => `
              <div class="stopwatch-lap-item ${bestLapMs === lap.ms ? 'best-lap' : ''}">
                <div>
                  <strong>${idx + 1}. Tur</strong>
                  ${bestLapMs === lap.ms ? '<span class="stock-badge stock-ok" style="font-size: 0.68rem; margin-left: 6px;">🏆 En Hızlı Tur</span>' : ''}
                </div>
                <div style="font-family: monospace; font-weight: 800; font-size: 1.05rem; color: var(--accent-cyan);">${lap.formatted}</div>
              </div>
            `).join('')}
            ${this.stopwatchLaps.length === 0 ? '<div style="padding: 20px; text-align: center; color: var(--text-muted);">Henüz tur kaydedilmedi. Tur butonuna basarak derece ekleyebilirsiniz.</div>' : ''}
          </div>
        </div>
      </div>

      <!-- KAYDEDİLEN SAHA TEST DERECELERİ VE GEÇMİŞİ -->
      <div class="card" style="margin-top: 20px;">
        <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 12px;">📊 Kaydedilen Saha Test Dereceleri & Geçmiş (${savedRuns.length})</h3>
        <div style="overflow-x: auto;">
          <table class="table">
            <thead>
              <tr>
                <th>PROJE / ROBOT</th>
                <th>PARKUR ADI</th>
                <th>EN HIZLI DERECE</th>
                <th>TOPLAM SÜRE</th>
                <th>KAYIT TARİHİ</th>
                <th class="admin-only">İŞLEM</th>
              </tr>
            </thead>
            <tbody>
              ${savedRuns.length > 0 ? savedRuns.map(r => {
                const p = this.data.projects.find(x => x.id === r.projectId);
                return `
                  <tr>
                    <td><strong style="color: var(--text-main);">${p ? p.title : (r.projectTitle || 'Proje')}</strong></td>
                    <td><span class="file-chip" style="font-size:0.75rem;">🏁 ${r.testName}</span></td>
                    <td><span class="stock-badge stock-ok" style="font-size:0.85rem; font-weight:800; font-family:monospace;">🏆 ${r.bestLap}</span></td>
                    <td style="font-family:monospace; color:var(--text-muted);">${r.totalTime || r.bestLap}</td>
                    <td style="font-size:0.8rem; color:var(--text-muted);">📅 ${r.date}</td>
                    <td class="admin-only"><button class="btn btn-sm btn-danger" onclick="app.deleteTestRun('${r.id}')">Sil</button></td>
                  </tr>
                `;
              }).join('') : '<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:16px;">Henüz kaydedilmiş saha testi derecesi bulunmuyor.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  toggleStopwatchTimer() {
    if (this.stopwatchInterval) {
      clearInterval(this.stopwatchInterval);
      this.stopwatchInterval = null;
    } else {
      const startTime = Date.now() - (this.stopwatchTime || 0);
      this.stopwatchInterval = setInterval(() => {
        this.stopwatchTime = Date.now() - startTime;
        const display = document.getElementById('stopwatch-val');
        if (display) display.textContent = this.formatStopwatchTime(this.stopwatchTime);
      }, 30);
    }
    this.renderStopwatchTab();
  }

  recordStopwatchLap() {
    if (!this.stopwatchLaps) this.stopwatchLaps = [];
    const formatted = this.formatStopwatchTime(this.stopwatchTime);
    this.stopwatchLaps.unshift({ ms: this.stopwatchTime, formatted });
    this.renderStopwatchTab();
  }

  resetStopwatchTimer() {
    if (this.stopwatchInterval) {
      clearInterval(this.stopwatchInterval);
      this.stopwatchInterval = null;
    }
    this.stopwatchTime = 0;
    this.stopwatchLaps = [];
    this.renderStopwatchTab();
  }

  formatStopwatchTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSec / 60).toString().padStart(2, '0');
    const seconds = (totalSec % 60).toString().padStart(2, '0');
    const milli = Math.floor((ms % 1000) / 10).toString().padStart(2, '0');
    return `${minutes}:${seconds}.${milli}`;
  }

  saveStopwatchRunToProject() {
    const projId = document.getElementById('sw-project-select')?.value;
    const testName = document.getElementById('sw-test-name')?.value.trim() || 'Saha Parkur Testi';
    if (!projId) {
      this.showToast('Lütfen testin kaydedileceği projeyi seçiniz.', 'warning');
      return;
    }

    if (!this.data.testRuns) this.data.testRuns = [];
    const proj = this.data.projects.find(p => p.id === projId);

    const bestLapMs = this.stopwatchLaps.length > 0 ? Math.min(...this.stopwatchLaps.map(l => l.ms)) : this.stopwatchTime;
    const bestLapObj = this.stopwatchLaps.find(l => l.ms === bestLapMs);
    const bestLapStr = bestLapObj ? bestLapObj.formatted : this.formatStopwatchTime(this.stopwatchTime);

    const newRun = {
      id: 'tr-' + Date.now(),
      projectId: projId,
      projectTitle: proj ? proj.title : 'Robotik Proje',
      testName: testName,
      bestLap: bestLapStr,
      totalTime: this.formatStopwatchTime(this.stopwatchTime),
      date: new Date().toLocaleDateString('tr-TR') + ' ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      lapsCount: this.stopwatchLaps.length
    };

    this.data.testRuns.unshift(newRun);
    this.saveData();
    this.renderStopwatchTab();
    this.showToast(`🏆 Saha testi "${newRun.projectTitle}" projesine kaydedildi!`, 'success');
  }

  deleteTestRun(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu saha testi derecesini silmek istediğinize emin misiniz?')) {
      this.data.testRuns = (this.data.testRuns || []).filter(t => t.id !== id);
      this.saveData();
      this.renderStopwatchTab();
      this.showToast('Saha testi kaydı silindi.', 'warning');
    }
  }

  // 16. 💾 VERİ YÖNETİMİ & A4 RAPORLAR
  renderDataManagerTab() {
    const container = document.getElementById('tab-datamanager');
    if (!container) return;

    const dataSizeKb = (JSON.stringify(this.data).length / 1024).toFixed(1);

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">💾 Veri Yönetimi & Resmi Proje Raporları</div>
      </div>

      <div class="grid-2">
        <!-- A4 TEKNOFEST PROJE RAPORU -->
        <div class="card" style="display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
              <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); display: flex; align-items: center; gap: 8px;">
                <span>📄</span> TEKNOFEST & MEB Robot A4 Proje Raporu
              </h3>
              <span class="stock-badge stock-ok" style="font-size: 0.72rem;">Baskı Hazır</span>
            </div>
            <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 14px;">Yarışma kurulları için resmi A4 proje künyesi ve ozalit çıktı oluşturun:</p>

            <div style="margin-bottom: 14px;">
              <label style="font-size: 0.75rem; font-weight: 700; color: var(--text-muted); display: block; margin-bottom: 4px;">RAPOR OLUŞTURULACAK PROJE</label>
              <select class="form-control" id="report-project-select" onchange="app.generateA4ReportPreview()">
                ${this.data.projects.map(p => `<option value="${p.id}">${p.title}</option>`).join('')}
              </select>
            </div>
          </div>

          <div id="a4-report-preview-box" style="background: var(--bg-card-inner); padding: 14px; border-radius: var(--radius-md); border: 1px solid var(--border-color); font-size: 0.85rem;">
            Seçilen projenin A4 ozalit künyesi burada hazırlanır.
          </div>
        </div>

        <!-- YENİ ŞIK JSON VERİ KARTINI (Sleek High-Tech Data Card) -->
        <div class="card" style="border: 1px solid var(--border-color); background: var(--bg-card); position: relative; overflow: hidden;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; border-bottom: 1px solid var(--border-color); padding-bottom: 12px;">
            <div>
              <h3 style="font-size: 1.15rem; font-weight: 900; color: var(--text-main); display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 1.3rem;">💾</span> JSON Veri Kasası & Senkronizasyon
              </h3>
              <div style="font-size: 0.82rem; color: var(--text-muted); margin-top: 3px;">Local Storage veritabanı yedeğinizi yönetin ve aktarın</div>
            </div>
            <span class="stock-badge stock-ok" style="font-size: 0.72rem; padding: 4px 8px; font-weight: 800; font-family: monospace;">⚡ ${dataSizeKb} KB</span>
          </div>

          <!-- Canlı Veri İstatistik Pili -->
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 16px; background: var(--bg-card-inner); padding: 10px; border-radius: var(--radius-md); border: 1px solid var(--border-color); text-align: center;">
            <div>
              <div style="font-size: 0.68rem; color: var(--text-muted); font-weight: 800; text-transform: uppercase;">PROJELER</div>
              <div style="font-size: 1rem; font-weight: 900; color: var(--accent-cyan);">${this.data.projects.length} Adet</div>
            </div>
            <div>
              <div style="font-size: 0.68rem; color: var(--text-muted); font-weight: 800; text-transform: uppercase;">ENVANTER</div>
              <div style="font-size: 1rem; font-weight: 900; color: var(--accent-emerald);">${this.data.inventory.length} Parça</div>
            </div>
            <div>
              <div style="font-size: 0.68rem; color: var(--text-muted); font-weight: 800; text-transform: uppercase;">GÖREVLER</div>
              <div style="font-size: 1rem; font-weight: 900; color: var(--accent-amber);">${this.data.tasks.length} Madde</div>
            </div>
          </div>

          <!-- Aksiyon Kartları Grid -->
          <div style="display: flex; flex-direction: column; gap: 10px;">
            <!-- Box 1: Dışa Aktar -->
            <div style="background: var(--bg-card-inner); border: 1px solid var(--border-color); border-left: 4px solid var(--primary); padding: 12px 14px; border-radius: var(--radius-md); display: flex; justify-content: space-between; align-items: center; gap: 10px;">
              <div>
                <strong style="color: var(--text-main); font-size: 0.88rem; display: flex; align-items: center; gap: 6px;">📥 Veri Yedeği İndir</strong>
                <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 2px;">Tüm projeler, envanter ve testleri .json olarak kaydeder.</div>
              </div>
              <button class="btn btn-primary btn-sm" style="flex-shrink: 0;" onclick="app.exportJSON()">📥 İndir (.json)</button>
            </div>

            <!-- Box 2: İçeri Aktar -->
            <div style="background: var(--bg-card-inner); border: 1px solid var(--border-color); border-left: 4px solid var(--accent-cyan); padding: 12px 14px; border-radius: var(--radius-md); display: flex; justify-content: space-between; align-items: center; gap: 10px;">
              <div>
                <strong style="color: var(--text-main); font-size: 0.88rem; display: flex; align-items: center; gap: 6px;">📤 Yedek Veri Yükle</strong>
                <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 2px;">Daha önce aldığınız yedeği geri yükler.</div>
              </div>
              <label class="btn btn-secondary btn-sm" style="cursor: pointer; flex-shrink: 0;">
                📤 Dosya Seç
                <input type="file" accept=".json" onchange="app.importJSON(event)" style="display: none;">
              </label>
            </div>

            <!-- Box 3: Verileri Temizle (Admin Only) -->
            <div class="admin-only" style="background: rgba(225, 29, 72, 0.05); border: 1px solid rgba(225, 29, 72, 0.2); border-left: 4px solid var(--accent-rose); padding: 12px 14px; border-radius: var(--radius-md); display: flex; justify-content: space-between; align-items: center; gap: 10px;">
              <div>
                <strong style="color: var(--accent-rose); font-size: 0.88rem; display: flex; align-items: center; gap: 6px;">🗑️ Verileri Temizle (Boş Duruma Getir)</strong>
                <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 2px;">Tüm proje ve envanter verilerini silerek sistemi sıfırlar.</div>
              </div>
              <button class="btn btn-danger btn-sm" style="flex-shrink: 0;" onclick="app.clearData()">🗑️ Temizle</button>
            </div>

            <!-- Box 4: Örnek Demo Yükle (Admin Only) -->
            <div class="admin-only" style="background: rgba(245, 158, 11, 0.05); border: 1px solid rgba(245, 158, 11, 0.2); border-left: 4px solid var(--accent-amber); padding: 12px 14px; border-radius: var(--radius-md); display: flex; justify-content: space-between; align-items: center; gap: 10px;">
              <div>
                <strong style="color: var(--accent-amber); font-size: 0.88rem; display: flex; align-items: center; gap: 6px;">🔄 Örnek Demo Verileri Yükle</strong>
                <div style="font-size: 0.78rem; color: var(--text-muted); margin-top: 2px;">Test amaçlı örnek Teknofest/MEB proje şablonlarını yükler.</div>
              </div>
              <button class="btn btn-warning btn-sm" style="flex-shrink: 0; background: var(--accent-amber); color: white; border: none; padding: 6px 12px; border-radius: 6px; font-size: 0.82rem; font-weight: 700; cursor: pointer;" onclick="app.resetData()">🔄 Demo Yükle</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.generateA4ReportPreview();
  }

  previewQRLabel() {
    const sel = document.getElementById('qr-item-select');
    if (!sel) return;
    const val = sel.value;
    const titleEl = document.getElementById('qr-label-title');
    const subEl = document.getElementById('qr-label-sub');

    if (val.startsWith('inv-')) {
      const item = this.data.inventory.find(i => i.id === val.replace('inv-', ''));
      if (item) {
        if (titleEl) titleEl.textContent = item.name;
        if (subEl) subEl.textContent = `Konum: ${item.location || 'Atölye'} | Kalan: ${item.totalStock - item.usedStock} ${item.unit}`;
      }
    } else {
      const proj = this.data.projects.find(p => p.id === val.replace('proj-', ''));
      if (proj) {
        if (titleEl) titleEl.textContent = proj.title;
        if (subEl) subEl.textContent = `Proje Kodu: RK-PROJ-${proj.id} | %${proj.progress}`;
      }
    }
  }

  generateA4ReportPreview() {
    const projId = document.getElementById('report-project-select')?.value;
    const box = document.getElementById('a4-report-preview-box');
    if (!box) return;

    const proj = this.data.projects.find(p => p.id === projId) || this.data.projects[0];
    if (!proj) return;

    const comp = this.data.competitions.find(c => c.id === proj.competitionId);
    const students = this.data.students.filter(s => proj.assignedStudents && proj.assignedStudents.includes(s.id));
    const bom = proj.assignedComponents || [];

    box.innerHTML = `
      <div style="background: #ffffff; color: #0f172a; padding: 18px; border-radius: var(--radius-md); border: 2px solid #2563eb;">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #2563eb; padding-bottom: 8px; margin-bottom: 12px;">
          <strong style="font-size: 1.1rem; color: #2563eb;">🐝 KOVAN RESMİ PROJE KÜNYESİ</strong>
          <span style="font-weight: 800; font-size: 0.8rem;">Tarih: ${new Date().toLocaleDateString('tr-TR')}</span>
        </div>

        <h2 style="font-size: 1.3rem; font-weight: 900; margin-bottom: 4px; color: #0f172a;">🤖 ${proj.title}</h2>
        <div style="font-size: 0.82rem; color: #475569; margin-bottom: 10px;">🏆 Hedef Yarışma: <strong>${comp ? comp.title : 'Genel'}</strong> | Kategori: <strong>${proj.category}</strong></div>

        <p style="font-size: 0.85rem; color: #334155; line-height: 1.4; margin-bottom: 12px;">${proj.description || 'Detay açıklama.'}</p>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 0.8rem;">
          <div style="background: #f8fafc; padding: 8px; border-radius: 6px; border: 1px solid #cbd5e1;">
            <strong>👥 Takım Üyeleri (${students.length}):</strong><br>
            ${students.map(s => `• ${s.fullName} (${s.role || 'Üye'})`).join('<br>') || 'Atanmadı'}
          </div>
          <div style="background: #f8fafc; padding: 8px; border-radius: 6px; border: 1px solid #cbd5e1;">
            <strong>🛠️ Ekli Malzemeler (${bom.length}):</strong><br>
            ${bom.slice(0, 4).map(b => `• ${b.name} (${b.qty} Adet)`).join('<br>') || 'Malzeme eklenmedi'}
          </div>
        </div>

        <div style="margin-top: 12px; text-align: right;">
          <button class="btn btn-sm btn-primary" onclick="window.print()">🖨️ A4 Çıktı / PDF Al</button>
        </div>
      </div>
    `;
  }

  // 18. 📝 İHTİYAÇ & SATIN ALMA LİSTESİ MODÜLÜ (ADMIN ONLY)
  renderPurchaseListTab() {
    const container = document.getElementById('tab-purchaselist');
    if (!container) return;

    if (!this.data.purchaseList) {
      this.data.purchaseList = [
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
      ];
      this.saveData();
    }

    const items = this.data.purchaseList;
    this.purchaseSearchQuery = this.purchaseSearchQuery || '';

    const pendingItems = items.filter(i => !i.bought);
    const boughtItems = items.filter(i => i.bought);
    const totalCost = pendingItems.reduce((acc, i) => acc + (i.qty * i.unitPrice), 0);
    const urgentCount = pendingItems.filter(i => i.priority === 'Acil').length;

    const filteredItems = items.filter(item => {
      const q = this.purchaseSearchQuery.toLowerCase();
      return !q || item.name.toLowerCase().includes(q) || (item.projectTitle || '').toLowerCase().includes(q) || item.category.toLowerCase().includes(q);
    });

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">📝 İhtiyaç & Satın Alma Yönetim Paneli <span>(${filteredItems.length}/${items.length} Kalem)</span></div>
        <div class="filter-bar">
          <button class="btn btn-primary admin-only" onclick="app.openPurchaseModal()">+ Yeni İhtiyaç Ekle</button>
          <button class="btn btn-cyan" onclick="window.print()">🖨️ İstek Formunu Yazdır / PDF</button>
        </div>
      </div>

      <!-- METRİK ÖZET KARTLARI (2 SÜTUNLU GRID - SADELEŞTİRİLMİŞ) -->
      <div class="dashboard-metrics-grid" style="margin-bottom: 20px;">
        <div class="card metric-card">
          <div class="metric-icon" style="background: rgba(56, 189, 248, 0.15); color: var(--accent-cyan);">💰</div>
          <div class="metric-info">
            <div class="metric-title">TOPLAM BÜTÇE İHTİYACI</div>
            <div class="metric-value" style="color: var(--accent-cyan); font-family: monospace;">${totalCost.toLocaleString('tr-TR')} ₺</div>
          </div>
        </div>

        <div class="card metric-card">
          <div class="metric-icon" style="background: rgba(251, 191, 36, 0.15); color: var(--accent-amber);">⏳</div>
          <div class="metric-info">
            <div class="metric-title">BEKLEYEN İHTİYAÇLAR</div>
            <div class="metric-value" style="color: var(--accent-amber);">${pendingItems.length} Kalem</div>
          </div>
        </div>

        <div class="card metric-card">
          <div class="metric-icon" style="background: rgba(244, 63, 94, 0.15); color: var(--accent-rose);">🚨</div>
          <div class="metric-info">
            <div class="metric-title">KRİTİK / ACİL PARÇALAR</div>
            <div class="metric-value" style="color: var(--accent-rose);">${urgentCount} Kalem</div>
          </div>
        </div>

        <div class="card metric-card">
          <div class="metric-icon" style="background: rgba(52, 211, 153, 0.15); color: var(--accent-emerald);">✅</div>
          <div class="metric-info">
            <div class="metric-title">TAMAMLANAN TEMİNLER</div>
            <div class="metric-value" style="color: var(--accent-emerald);">${boughtItems.length} Kalem</div>
          </div>
        </div>
      </div>

      <!-- CANLI ARAMA BARI -->
      <div class="card" style="margin-bottom: 20px; padding: 14px 18px;">
        <input type="text" class="search-input" style="width: 100%;" value="${this.escapeHtml(this.purchaseSearchQuery)}" placeholder="🔍 Malzeme adı, proje veya kategori ara..." oninput="app.onPurchaseSearchInput(this.value)">
      </div>

      <!-- İHTİYAÇ LİSTESİ AÇILIR KARTLARI (ACCORDION) -->
      <div style="display: flex; flex-direction: column; gap: 10px;">
        ${filteredItems.length > 0 ? filteredItems.map(i => {
          const total = i.qty * i.unitPrice;
          return `
            <details class="purchase-accordion-card" style="${i.bought ? 'opacity: 0.6;' : ''}">
              <summary class="purchase-accordion-summary">
                <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                  <span style="font-size: 1.1rem;">📦</span>
                  <strong style="color: var(--text-main); font-size: 0.98rem;">${this.escapeHtml(i.name)}</strong>
                  <span class="badge-status ${i.priority === 'Acil' ? 'status-testing' : 'status-design'}" style="font-size:0.72rem;">
                    ${i.priority === 'Acil' ? '🚨 Acil' : '🔷 Normal'}
                  </span>
                  ${i.bought 
                    ? '<span class="stock-badge stock-ok" style="font-size:0.72rem;">✅ Envantere Eklendi</span>' 
                    : '<span class="stock-badge stock-low" style="font-size:0.72rem;">⏳ Satın Alınacak</span>'}
                </div>

                <div style="display: flex; align-items: center; gap: 14px; margin-left: auto;">
                  <div style="text-align: right;">
                    <span style="font-size: 0.76rem; color: var(--text-muted); display: block;">${i.qty} Adet</span>
                    <strong style="font-family: monospace; color: var(--accent-cyan); font-size: 1.02rem;">${total.toLocaleString('tr-TR')} ₺</strong>
                  </div>
                  <span style="font-size: 0.8rem; color: var(--text-muted);">▼</span>
                </div>
              </summary>

              <div class="purchase-accordion-details">
                <div class="grid-3" style="gap: 12px; font-size: 0.85rem;">
                  <div style="background: var(--bg-card-inner); padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
                    <span style="color: var(--text-muted); display: block; font-size: 0.72rem; font-weight: 700; margin-bottom: 2px;">KATEGORİ</span>
                    <span class="stock-badge stock-ok" style="font-size:0.75rem; display: inline-block;">${this.escapeHtml(i.category)}</span>
                  </div>

                  <div style="background: var(--bg-card-inner); padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
                    <span style="color: var(--text-muted); display: block; font-size: 0.72rem; font-weight: 700; margin-bottom: 2px;">İLGİLİ PROJE / ROBOT</span>
                    <span class="file-chip" style="font-size:0.75rem; display: inline-block;">🤖 ${this.escapeHtml(i.projectTitle || 'Atölye Genel')}</span>
                  </div>

                  <div style="background: var(--bg-card-inner); padding: 10px 12px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
                    <span style="color: var(--text-muted); display: block; font-size: 0.72rem; font-weight: 700; margin-bottom: 2px;">BİRİM FİYAT HESABI</span>
                    <strong style="color: var(--accent-cyan); font-family: monospace;">${i.unitPrice.toLocaleString('tr-TR')} ₺ × ${i.qty} Adet = ${total.toLocaleString('tr-TR')} ₺</strong>
                  </div>
                </div>

                <div class="admin-only" style="display: flex; gap: 8px; justify-content: flex-end; padding-top: 10px; border-top: 1px dashed var(--border-color); flex-wrap: wrap;">
                  ${!i.bought ? `
                    <button class="btn btn-sm btn-emerald" onclick="app.markPurchaseItemBought('${i.id}')" title="Satın Alındı olarak işaretle ve envantere aktar">✅ Satın Alındı (Envantere Aktar)</button>
                  ` : ''}
                  <button class="btn btn-sm btn-secondary" onclick="app.openPurchaseModal('${i.id}')">✏️ Düzenle</button>
                  <button class="btn btn-sm btn-danger" onclick="app.deletePurchaseItem('${i.id}')">🗑️ Sil</button>
                </div>
              </div>
            </details>
          `;
        }).join('') : `
          <div style="text-align: center; color: var(--text-muted); padding: 30px; background: var(--bg-card); border-radius: var(--radius-md); border: 1px dashed var(--border-color);">
            🔍 Seçilen arama ve süzgece uygun ihtiyaç kaydı bulunamadı.
          </div>
        `}
      </div>
    `;
  }

  filterPurchaseList(filter) {
    this.selectedPurchaseFilter = filter;
    this.renderPurchaseListTab();
  }

  onPurchaseSearchInput(query) {
    this.purchaseSearchQuery = query;
    this.renderPurchaseListTab();
  }

  openPurchaseModal(id = null) {
    if (!this.checkAdminPermission()) return;
    const modal = document.getElementById('modal-purchase-item');
    const titleEl = document.getElementById('modal-purchase-title');
    const projSelect = document.getElementById('pur-project');

    if (projSelect) {
      projSelect.innerHTML = '<option value="">Atölye Genel</option>' + 
        this.data.projects.map(p => `<option value="${p.id}">${p.title}</option>`).join('');
    }

    if (id) {
      const item = this.data.purchaseList.find(x => x.id === id);
      if (item) {
        titleEl.textContent = '📝 İhtiyaç Kalemi Düzenle';
        document.getElementById('pur-id').value = item.id;
        document.getElementById('pur-name').value = item.name;
        document.getElementById('pur-category').value = item.category;
        document.getElementById('pur-project').value = item.projectId || '';
        document.getElementById('pur-qty').value = item.qty;
        document.getElementById('pur-price').value = item.unitPrice;
        document.getElementById('pur-priority').value = item.priority;
      }
    } else {
      titleEl.textContent = '📝 Yeni İhtiyaç / Satın Alma Kalemi Ekle';
      document.getElementById('pur-id').value = '';
      document.getElementById('pur-name').value = '';
      document.getElementById('pur-qty').value = 1;
      document.getElementById('pur-price').value = 100;
    }

    if (modal) modal.classList.add('active');
  }

  savePurchaseItemFromForm(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission()) return;

    const id = document.getElementById('pur-id').value;
    const name = document.getElementById('pur-name').value.trim();
    const category = document.getElementById('pur-category').value;
    const projectId = document.getElementById('pur-project').value;
    const qty = parseInt(document.getElementById('pur-qty').value) || 1;
    const unitPrice = parseFloat(document.getElementById('pur-price').value) || 0;
    const priority = document.getElementById('pur-priority').value;

    const proj = this.data.projects.find(p => p.id === projectId);
    const projectTitle = proj ? proj.title : 'Atölye Genel';

    if (id) {
      const item = this.data.purchaseList.find(x => x.id === id);
      if (item) {
        item.name = name;
        item.category = category;
        item.projectId = projectId;
        item.projectTitle = projectTitle;
        item.qty = qty;
        item.unitPrice = unitPrice;
        item.priority = priority;
      }
      this.showToast('İhtiyaç kalemi güncellendi.', 'success');
    } else {
      this.data.purchaseList.unshift({
        id: 'pur-' + Date.now(),
        name,
        category,
        projectId,
        projectTitle,
        qty,
        unitPrice,
        priority,
        bought: false
      });
      this.showToast('Yeni ihtiyaç kalemi listeye eklendi!', 'success');
    }

    this.saveData();
    this.closeAllModals();
    this.renderPurchaseListTab();
  }

  deletePurchaseItem(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu ihtiyaç kalemini silmek istediğinize emin misiniz?')) {
      this.data.purchaseList = this.data.purchaseList.filter(i => i.id !== id);
      this.saveData();
      this.renderPurchaseListTab();
      this.showToast('İhtiyaç kalemi silindi.', 'warning');
    }
  }

  markPurchaseItemBought(id) {
    if (!this.checkAdminPermission()) return;
    const item = this.data.purchaseList.find(i => i.id === id);
    if (!item) return;

    item.bought = true;

    // Envantere otomatik ekle veya stoku artır
    let invItem = this.data.inventory.find(inv => inv.name.toLowerCase() === item.name.toLowerCase());
    if (invItem) {
      invItem.totalStock += item.qty;
    } else {
      this.data.inventory.unshift({
        id: 'inv-' + Date.now(),
        name: item.name,
        category: item.category,
        unit: 'Adet',
        totalStock: item.qty,
        usedStock: 0,
        location: 'Atölye Depo',
        assignedProjects: []
      });
    }

    this.saveData();
    this.renderPurchaseListTab();
    this.showToast(`🎉 "${item.name}" satın alındı olarak işaretlendi ve envantere eklendi!`, 'success');
  }

  // 17. ⚙️ SİSTEM AYARLARI
  renderSettings() {
    const container = document.getElementById('tab-settings');
    if (!container) return;

    const notifs = this.notifications || [];
    const unreadCount = notifs.filter(n => !n.read).length;

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">⚙️ Sistem Ayarları & Özelleştirme</div>
      </div>

      <!-- DİKEYDE 1 KART OLACAK ŞEKİLDE YATAY KARTLAR -->
      <div style="display: flex; flex-direction: column; gap: 16px; width: 100%;">
        
        <!-- 1. BİLDİRİM MERKEZİ -->
        <div class="card" style="width: 100%; border: 1px solid var(--border-color); background: var(--bg-card); padding: 20px; border-radius: var(--radius-lg);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; flex-wrap: wrap; gap: 10px;">
            <div>
              <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); display: flex; align-items: center; gap: 8px;">
                🔔 Sistem Bildirimleri & Duyurular (${notifs.length})
                ${unreadCount > 0 ? `<span class="badge-status status-building">${unreadCount} Okunmamış</span>` : ''}
              </h3>
              <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 2px;">Yarışma son teslim tarihleri, stok uyarıları ve yaklaşan etkinlik bildirimleri.</p>
            </div>
            <button class="btn btn-sm btn-secondary" onclick="app.markAllNotificationsRead()">☑️ Tümünü Okundu İşaretle</button>
          </div>

          <div style="display: flex; flex-direction: column; gap: 10px; max-height: 280px; overflow-y: auto;">
            ${notifs.length > 0 ? notifs.map(n => `
              <div style="background: var(--bg-card-inner); padding: 12px 16px; border-radius: var(--radius-md); border: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center; opacity: ${n.read ? '0.75' : '1'}; flex-wrap: wrap; gap: 8px;">
                <div style="display: flex; align-items: center; gap: 12px;">
                  <span style="font-size: 1.3rem;">${n.icon || '🔔'}</span>
                  <div>
                    <div style="font-weight: 700; color: var(--text-main); font-size: 0.92rem;">${this.escapeHtml(n.title)}</div>
                    <div style="font-size: 0.82rem; color: var(--text-muted);">${this.escapeHtml(n.text)}</div>
                  </div>
                </div>
                <div style="font-size: 0.75rem; color: var(--text-dim); white-space: nowrap; margin-left: auto;">${this.formatDateTR(n.date)}</div>
              </div>
            `).join('') : '<div style="font-size: 0.88rem; color: var(--text-muted); padding: 14px; text-align: center;">Henüz yeni bir bildiriminiz bulunmuyor.</div>'}
          </div>
        </div>

        <!-- 2. GÖRÜNÜM & EKRAN AYARLARI -->
        <div class="card" style="width: 100%; border: 1px solid var(--border-color); background: var(--bg-card); padding: 20px; border-radius: var(--radius-lg);">
          <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 6px;">🖥️ Görünüm & Ekran Ayarları</h3>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 16px;">Akıllı tahta görünümü, tam ekran ve açık/koyu tema modlarını buradan kontrol edebilirsiniz.</p>
          
          <div class="grid-3" style="gap: 12px;">
            <div style="display: flex; justify-content: space-between; align-items: center; background: var(--bg-card-inner); padding: 14px 16px; border-radius: var(--radius-md); border: 1px solid var(--border-color); flex-wrap: wrap; gap: 10px;">
              <div>
                <strong style="color: var(--text-main); font-size: 0.92rem; display: block;">🖥️ Akıllı Tahta Modu</strong>
                <span style="font-size: 0.78rem; color: var(--text-muted);">Sınıf içi sunum için yazıları büyütür.</span>
              </div>
              <button class="btn btn-sm btn-primary" onclick="app.togglePresentationMode()">Modu Değiştir</button>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; background: var(--bg-card-inner); padding: 14px 16px; border-radius: var(--radius-md); border: 1px solid var(--border-color); flex-wrap: wrap; gap: 10px;">
              <div>
                <strong style="color: var(--text-main); font-size: 0.92rem; display: block;">⛶ Tam Ekran Modu</strong>
                <span style="font-size: 0.78rem; color: var(--text-muted);">Uygulamayı tam ekran açar.</span>
              </div>
              <button class="btn btn-sm btn-secondary" onclick="app.toggleFullscreen()">Tam Ekran (F11)</button>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; background: var(--bg-card-inner); padding: 14px 16px; border-radius: var(--radius-md); border: 1px solid var(--border-color); flex-wrap: wrap; gap: 10px;">
              <div>
                <strong style="color: var(--text-main); font-size: 0.92rem; display: block;">🌙 Renk Teması</strong>
                <span style="font-size: 0.78rem; color: var(--text-muted);">Koyu ve açık tema arası geçiş.</span>
              </div>
              <button class="btn btn-sm btn-secondary" onclick="app.toggleTheme()">${this.currentTheme === 'dark' ? '☀️ Açık Tema' : '🌙 Koyu Tema'}</button>
            </div>
          </div>
        </div>

        <!-- 3. YÖNETİCİ ERİŞİMİ & GÜVENLİK -->
        <div class="card" style="width: 100%; border: 1px solid var(--border-color); background: var(--bg-card); padding: 20px; border-radius: var(--radius-lg);">
          <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 6px;">🔑 Yönetici Erişimi & PIN Güvenliği</h3>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 16px;">Yönetici moduna geçiş yapabilir ve 4 haneli erişim PIN kodunuzu güncelleyebilirsiniz.</p>
          
          <div class="grid-2" style="gap: 14px;">
            <div style="background: var(--bg-card-inner); padding: 14px 16px; border-radius: var(--radius-md); border: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
              <div>
                <div style="font-size: 0.76rem; font-weight: 700; color: var(--text-muted);">MEVCUT OTURUM DURUMU</div>
                <div style="font-weight: 800; font-size: 1rem; color: ${this.isAdmin ? 'var(--accent-emerald)' : 'var(--text-muted)'};">
                  ${this.isAdmin ? '🔑 Yönetici Modu Aktif' : '👁️ Ziyaretçi Modu'}
                </div>
              </div>
              <button class="btn btn-sm ${this.isAdmin ? 'btn-danger' : 'btn-primary'}" onclick="app.handleAdminMenuAction()">
                ${this.isAdmin ? '🔒 Oturumu Kapat' : '🔑 Yönetici Girişi Yap'}
              </button>
            </div>

            <div style="background: var(--bg-card-inner); padding: 14px 16px; border-radius: var(--radius-md); border: 1px solid var(--border-color); display: flex; flex-direction: column; gap: 8px;">
              <label style="font-size: 0.76rem; font-weight: 700; color: var(--text-muted);">YENİ YÖNETİCİ PIN KODU</label>
              <div style="display: flex; gap: 8px;">
                <input type="password" class="form-control" id="new-admin-pin" placeholder="Yeni 4 Haneli PIN" maxlength="6" style="flex: 1;">
                <button class="btn btn-primary" onclick="app.updateAdminPin()">💾 PIN Güncelle</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 4. ATÖLYE & OKUL BİLGİLERİ -->
        <div class="card" style="width: 100%; border: 1px solid var(--border-color); background: var(--bg-card); padding: 20px; border-radius: var(--radius-lg);">
          <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 6px;">🏫 Atölye & Okul Bilgileri</h3>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 16px;">Atölye adını ve sorumlu danışman öğretmen bilgilerini düzenleyebilirsiniz.</p>

          <div class="grid-2" style="gap: 14px;">
            <div>
              <label style="font-size: 0.78rem; font-weight: 700; color: var(--text-muted);">ATÖLYE ADI</label>
              <input type="text" class="form-control" value="Kovan İnovasyon & Robotik Atölyesi">
            </div>
            <div>
              <label style="font-size: 0.78rem; font-weight: 700; color: var(--text-muted);">BAŞKAN / DANIŞMAN ÖĞRETMEN</label>
              <input type="text" class="form-control" value="Ahmet Yılmaz (Robotik Danışmanı)">
            </div>
          </div>
        </div>

        <!-- 5. VERİ YÖNETİMİ & SIFIRLAMA KISAYOLU -->
        <div class="card" style="width: 100%; border: 1px solid var(--border-color); background: var(--bg-card); padding: 20px; border-radius: var(--radius-lg);">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 14px;">
            <div>
              <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 4px;">💾 Veri Yönetimi & Yedekleme</h3>
              <p style="font-size: 0.85rem; color: var(--text-muted);">Tüm uygulama verilerinizi JSON olarak yedekleyin veya fabrika ayarlarına sıfırlayın.</p>
            </div>
            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
              <button class="btn btn-secondary" onclick="app.exportAllDataJSON()">📥 JSON Yedek İndir</button>
              <button class="btn btn-danger admin-only" onclick="app.resetData()">🗑️ Tüm Verileri Sıfırla</button>
            </div>
          </div>
        </div>

      </div>
    `;
  }

  updateAdminPin() {
    if (!this.checkAdminPermission()) return;
    const newPin = document.getElementById('new-admin-pin')?.value.trim();
    if (!newPin || newPin.length < 4) {
      this.showToast('Lütfen en az 4 haneli bir PIN giriniz.', 'warning');
      return;
    }
    this.adminPin = newPin;
    localStorage.setItem(this.ADMIN_PIN_KEY, newPin);
    this.showToast('Yönetici PIN kodu güncellendi!', 'success');
  }

  awardStudentBadge(studentId, badgeName) {
    if (!this.checkAdminPermission()) return;
    const s = this.data.students.find(x => x.id === studentId);
    if (!s) return;
    if (!s.badges) s.badges = [];
    if (!s.badges.includes(badgeName)) {
      s.badges.push(badgeName);
      this.saveData();
      this.render();
      this.showToast(`🏆 ${s.fullName} öğrencisine "${badgeName}" rozeti verildi!`, 'success');
    }
  }

  removeStudentBadge(studentId, badgeName) {
    if (!this.checkAdminPermission()) return;
    const s = this.data.students.find(x => x.id === studentId);
    if (!s || !s.badges) return;
    s.badges = s.badges.filter(b => b !== badgeName);
    this.saveData();
    this.render();
    this.showToast(`Rozet kaldırıldı: ${badgeName}`, 'warning');
  }

  togglePresentationMode() {
    document.body.classList.toggle('presentation-mode');
    const isPres = document.body.classList.contains('presentation-mode');
    this.showToast(isPres ? '🖥️ Akıllı Tahta Modu Açıldı (Büyük Görünüm)' : '🖥️ Normal Görünüm', 'info');
  }

  closeAllModals() {
    document.querySelectorAll('.modal-backdrop, .header-dropdown').forEach(m => m.classList.remove('active'));
  }

  // 12. TOAST BİLDİRİM BİLEŞENİ
  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span>${type === 'success' ? '✅' : type === 'warning' ? '⚠️' : 'ℹ️'}</span>
      <span>${message}</span>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3000);
  }
}

// Uygulamayı Başlat
let app;
function initApp() {
  window.app = app = new AtolyeProApp();
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
