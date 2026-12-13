/**
 * AtölyePro - Proje Takip & Yönetim Sistemi Uygulama Mantığı (Core Application)
 * LocalStorage entegrasyonu, Filtreler, Modallar, Kanban Sürükle-Bırak, Geri Sayım & Raporlama
 */

class AtolyeProApp {
  constructor() {
    this.STORAGE_KEY = KovanData.key;
    this.THEME_KEY = 'kovanTheme';
    this.ADMIN_PIN_KEY = 'kovan_admin_pin';
    this.cloud = window.KovanCloud;
    this.cloudPending = Boolean(this.cloud);
    this.cloudSnapshot = { data: KovanData.empty(), revision: 0, initialized: false };
    this.data = this.loadData();
    this.activeTab = 'dashboard';
    this.currentTheme = localStorage.getItem(this.THEME_KEY) || localStorage.getItem('atolye_pro_theme') || 'light';
    
    // Yönetici Oturumu Durumu
    this.isAdmin = !this.cloud && (sessionStorage.getItem('atolye_pro_is_admin') === 'true' || sessionStorage.getItem('kovan_admin_auth') === 'true');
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
    if (this.cloud) return structuredClone(this.cloudSnapshot.data);
    return KovanData.load(localStorage);
  }

  async saveData(customData = null) {
    const dataToSave = customData || this.data;
    if (this.cloud) {
      if (!this.isAdmin || this.cloudSaving || (!this.cloudSnapshot.initialized && !this.cloudImporting)) return false;
      const snapshot = this.cloudSnapshot;
      const pending = structuredClone(dataToSave);
      const userId = this.cloudUser?.uid;
      this.cloudSaving = true;
      try {
        const revision = await this.cloud.save(snapshot, pending);
        if (userId !== this.cloudUser?.uid || !this.isAdmin) return false;
        this.cloudSnapshot = { data: pending, revision, initialized: true };
        return true;
      } catch (error) {
        if (userId !== this.cloudUser?.uid || !this.isAdmin) return false;
        this.data = this.loadData();
        this.render();
        const messages = {
          'kovan/conflict': 'Başka bir cihaz verileri değiştirdi. Güncel kayıtlar yüklendikten sonra işlemi yeniden açın.',
          'kovan/size': 'Bu işlem Firestore kayıt sınırını aşıyor.',
          'kovan/duplicate-id': 'Veride aynı kimliğe sahip birden fazla kayıt var.',
          'kovan/history': 'Stok hareketi geçmişi değiştirilemez.'
        };
        this.showToast(messages[error.message] ?? 'Buluta kaydedilemedi. Bağlantıyı ve erişim yetkisini kontrol edin.', 'warning');
        return false;
      } finally {
        this.cloudSaving = false;
        void this.refreshCloudData();
      }
    }
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(dataToSave));
      return true;
    } catch (e) {
      if (e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22)) {
        console.error('LocalStorage hafıza kotası doldu:', e);
        if (typeof this.showToast === 'function') {
          this.showToast('⚠️ Depolama alanı doldu! Lütfen eski telemetri ve günlük kayıtlarını temizleyin.', 'danger');
        }
      } else {
        console.error('Veri kaydetme hatası:', e);
      }
      return false;
    }
  }

  async clearData() {
    if (this.cloud) return;
    if (!this.checkAdminPermission()) return;
    if (confirm('Tüm verileri silmek ve sistemi tamamen boş duruma getirmek istediğinize emin misiniz?')) {
      const emptyData = KovanData.empty();
      if (!await this.saveData(emptyData)) return;
      this.data = emptyData;
      this.render();
      this.showToast('Tüm veriler silindi, sistem boş duruma getirildi.', 'info');
    }
  }

  async loadWorkbookData() {
    if (this.cloud || !KovanData.hasWorkbook) return;
    if (!this.checkAdminPermission()) return;
    const merged = KovanData.addWorkbook(KovanData.load(localStorage));
    if (!await this.saveData(merged)) return;
    this.data = merged;
    this.render();
    this.showToast('Excel kayıtları eklendi.', 'success');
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
    this.applyTheme(this.currentTheme);
  }

  toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    this.applyTheme(newTheme);
    localStorage.setItem(this.THEME_KEY, newTheme);
    this.showToast(`Tema değiştirildi: ${newTheme === 'dark' ? '🌙 Koyu Tema' : '☀️ Açık Tema'}`, 'info');
  }

  applyTheme(theme) {
    this.currentTheme = theme;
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
      if (this.cloud && this.cloudRole === 'viewer') {
        badge.className = 'mode-badge visitor';
        badge.textContent = 'Ekip Üyesi';
      } else if (this.isAdmin) {
        badge.className = 'mode-badge admin';
        badge.innerHTML = '🔑 Yönetici Modu';
      } else {
        badge.className = 'mode-badge visitor';
        badge.innerHTML = '👁️ Ziyaretçi Modu';
      }
    }

    const menuBtn = document.getElementById('menu-admin-btn');
    if (menuBtn) {
      if (this.cloud) {
        menuBtn.textContent = this.cloudRole ? 'Google oturumunu kapat' : 'Google hesabı';
      } else if (this.isAdmin) {
        menuBtn.innerHTML = '🔒 Oturumu Kapat (Ziyaretçi Modu)';
      } else {
        menuBtn.innerHTML = '🔑 Yönetici Girişi Yap';
      }
    }
    if (this.cloud) {
      const action = document.getElementById('account-action');
      if (action) {
        action.title = this.cloudRole ? 'Oturumu kapat' : 'Google hesabı';
        action.setAttribute('aria-label', action.title);
      }
      const cabinet = document.querySelector('[data-tab="cabinet"]');
      if (cabinet) cabinet.classList.toggle('admin-only', this.cloudRole !== 'viewer');
    }
  }

  handleAdminMenuAction() {
    this.closeHamburgerMenu();
    if (this.cloud) {
      if (this.cloudRole) void this.submitCloudAccess('signout');
      else this.showCloudAccess();
      return;
    }
    if (this.isAdmin) {
      this.isAdmin = false;
      sessionStorage.removeItem('atolye_pro_is_admin');
      sessionStorage.removeItem('kovan_admin_auth');
      this.updateAdminUI();
      this.showToast('Yönetici oturumu kapatıldı. Ziyaretçi modundasınız.', 'info');
      this.render();
    } else {
      this.openAdminLoginModal();
    }
  }

  handleAccountAction() {
    if (this.cloud) this.handleAdminMenuAction();
    else if (!window.KovanYerelOturum?.kapat()) this.handleAdminMenuAction();
  }

  openAdminLoginModal() {
    if (this.cloud) {
      if (!this.cloudRole) this.showCloudAccess();
      return;
    }
    const modal = document.getElementById('modal-admin-login');
    const input = document.getElementById('admin-pin-input');
    const confirmation = document.getElementById('admin-pin-repeat');
    const setup = !this.localAdminPin();
    document.getElementById('local-pin-title').textContent = setup ? 'Yerel yönetici PIN’i oluştur' : 'Yerel yönetici girişi';
    document.getElementById('local-pin-submit').textContent = setup ? 'PIN’i kaydet ve giriş yap' : 'Giriş yap';
    document.getElementById('admin-pin-confirmation').hidden = !setup;
    input.value = confirmation.value = '';
    input.autocomplete = setup ? 'new-password' : 'current-password';
    confirmation.disabled = !setup;
    confirmation.required = setup;
    modal.classList.add('active');
    input.focus();
  }

  localAdminPin() {
    return localStorage.getItem(this.ADMIN_PIN_KEY) || localStorage.getItem('atolye_pro_admin_pin');
  }

  submitAdminLogin(e) {
    if (e) e.preventDefault();
    if (this.cloud) return;

    // Brute-force koruması: 5 yanlış denemeden sonra 30 saniye kilitle
    if (this.loginLockout) {
      this.showToast('⏳ Çok fazla yanlış deneme! Lütfen 30 saniye bekleyin.', 'warning');
      return;
    }

    let currentPin = this.localAdminPin();
    const enteredPin = document.getElementById('admin-pin-input').value.trim();
    if (!currentPin) {
      const repeated = document.getElementById('admin-pin-repeat').value.trim();
      if (enteredPin.length < 4 || enteredPin !== repeated) {
        this.showToast('En az dört karakterli bir PIN belirleyip iki alana da aynı şekilde yazın.', 'warning');
        return;
      }
      localStorage.setItem(this.ADMIN_PIN_KEY, enteredPin);
      currentPin = enteredPin;
    }

    if (enteredPin && enteredPin === currentPin) {
      this.isAdmin = true;
      this.loginAttempts = 0;
      sessionStorage.setItem('atolye_pro_is_admin', 'true');
      sessionStorage.setItem('kovan_admin_auth', 'true');
      this.closeAllModals();
      this.updateAdminUI();
      this.showToast('Yönetici girişi başarılı!', 'success');
      const target = this.pendingAdminTab;
      this.pendingAdminTab = null;
      if (target) this.switchTab(target);
      else this.render();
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
    if (this.cloud && (this.cloudSaving || !this.cloudLoaded)) {
      this.showToast('Bulut işlemi sürüyor. Tamamlandıktan sonra tekrar deneyin.', 'warning');
      return false;
    }
    if (this.cloud && !this.cloudSnapshot.initialized && !['datamanager', 'settings'].includes(this.activeTab)) {
      this.showToast('Önce Veri ve Raporlar bölümünden ilk yedeği aktarın.', 'warning');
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
    if (this.cloud) {
      this.initCloudAccessMotion();
      this.renderCloudAccess();
      window.addEventListener('pageshow', event => {
        if (!event.persisted || this.cloudAuthAction !== 'signin') return;
        this.cloudAuthAction = null;
        this.renderCloudAccess();
      });
      this.cloud.watch(
        (user, role, pending, registration, error) => this.setCloudAccess(user, role, pending, registration, error),
        () => void this.refreshCloudData(),
        () => this.setCloudAccess(null, null, false, null, true),
        () => {
          this.cloudAuthMessage = 'Google girişi tamamlanamadı. Yeniden dene.';
          this.renderCloudAccess();
        }
      ).catch(() => this.setCloudAccess(null, null, false, null, true));
      return;
    }
    window.addEventListener('storage', event => {
      if (event.storageArea !== localStorage || event.key !== this.STORAGE_KEY) return;
      this.data = this.loadData();
      this.renderNotifications();
      this.render();
    });
  }

  initCloudAccessMotion() {
    const visual = document.getElementById('cloud-access-visual');
    const motion = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    if (!visual || !motion.matches) return;

    visual.addEventListener('pointermove', event => {
      const bounds = visual.getBoundingClientRect();
      const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
      const vertical = (event.clientY - bounds.top) / bounds.height - 0.5;
      visual.style.setProperty('--kovan-giris-egim-x', `${-vertical * 8}deg`);
      visual.style.setProperty('--kovan-giris-egim-y', `${horizontal * 10}deg`);
    });
    visual.addEventListener('pointerleave', () => {
      visual.style.removeProperty('--kovan-giris-egim-x');
      visual.style.removeProperty('--kovan-giris-egim-y');
    });
  }

  setCloudAccess(user, role, pending, registration = null, error = false) {
    const previousRole = this.cloudRole;
    const userChanged = this.cloudUser?.uid !== user?.uid;
    const accessChanged = userChanged || this.cloudRole !== role;
    if (userChanged) document.getElementById('cloud-registration-form').reset();
    this.cloudUser = user;
    this.cloudRole = role;
    this.cloudPending = pending;
    this.cloudRegistration = registration;
    this.cloudConnectionError = error;
    this.isAdmin = role === 'admin' || role === 'owner';
    if (accessChanged) {
      this.cloudAccessVersion = (this.cloudAccessVersion ?? 0) + 1;
      this.cloudLoaded = false;
      this.cloudSnapshot = { data: KovanData.empty(), revision: 0, initialized: false };
      this.data = this.loadData();
      this.currentProjectId = null;
      this.closeAllModals();
      if (!this.isAdmin && this.activeTab !== 'calendar' && this.activeTab !== 'settings') this.switchTab('calendar');
    }
    if (role && document.documentElement.classList.contains('kovan-oturum-ekrani')) {
      document.documentElement.classList.remove('kovan-oturum-ekrani');
      document.querySelector('.app-header .brand-logo').focus();
    } else if (previousRole && !role) {
      this.showCloudAccess();
    }
    this.renderCloudAccess();
    this.render();
  }

  showCloudAccess() {
    document.documentElement.classList.add('kovan-oturum-ekrani');
    document.getElementById('cloud-access-title').focus();
  }

  renderCloudAccess() {
    const user = this.cloudUser;
    const error = this.cloudConnectionError;
    const pending = this.cloudPending;
    const registration = this.cloudRegistration;
    const submitted = Boolean(registration?.noticeVersion);
    const gmail = user?.emailVerified && this.cloud.isStudentGmail(user.email);
    const registrationEnabled = this.cloud.studentRegistrationEnabled;
    const formVisible = registrationEnabled && gmail && !this.cloudRole && !pending && !submitted && !error;
    const controls = {
      signin: !user && !pending && !error,
      register: formVisible,
      signout: Boolean(user),
      retry: error
    };
    for (const [name, visible] of Object.entries(controls)) {
      const control = document.getElementById(`cloud-${name}`);
      control.hidden = !visible;
      if (control instanceof HTMLButtonElement) control.disabled = Boolean(this.cloudAuthAction);
    }
    const form = document.getElementById('cloud-registration-form');
    form.hidden = !formVisible;
    for (const input of form.querySelectorAll('input')) input.disabled = Boolean(this.cloudAuthAction);
    document.getElementById('cloud-access-title').textContent = formVisible || (submitted && !this.cloudRole)
      ? 'Öğrenci başvurusu'
      : 'Kovan’a giriş yap';
    const busy = {
      signin: 'Google’a yönlendiriliyorsun…',
      register: 'Başvurun gönderiliyor…',
      signout: 'Oturum kapatılıyor…'
    };
    document.getElementById('cloud-access-status').textContent = busy[this.cloudAuthAction] ?? this.cloudAuthMessage ?? (
      error ? 'Google oturumu veya atölye erişimi doğrulanamadı.'
        : pending ? 'Google oturumu kontrol ediliyor…'
        : !user ? (registrationEnabled ? 'Öğrenci başvurusu için Gmail hesabınla giriş yap.' : 'Ekibine erişmek için Google ile giriş yap. Öğrenci başvuruları şu anda kapalı.')
        : submitted ? `${user.email} için öğrenci başvurun atölye sahibinin onayını bekliyor.`
        : !registrationEnabled ? 'Bu hesabın atölyeye erişimi yok. Öğrenci başvuruları şu anda kapalı.'
        : gmail ? `Doğrulanan Gmail adresi ${user.email}. ${registration ? 'Başvurunu tamamlamak için formu doldur.' : 'Formu gönderdiğinde atölye sahibi başvurunu inceleyecek.'}`
        : 'Bu hesabın atölyeye erişimi yok. Öğrenci kaydı için oturumu kapatıp bir Gmail hesabıyla giriş yap.'
    );
  }

  async submitCloudAccess(action, event) {
    event?.preventDefault();
    if (!this.cloud || this.cloudAuthAction) return;
    const form = action === 'register' && event?.currentTarget;
    if (action === 'register' && (!form || form.hidden)) return;
    const fields = form ? new FormData(form) : null;
    this.cloudAuthAction = action;
    this.cloudAuthMessage = null;
    this.renderCloudAccess();
    try {
      if (action === 'signin') await this.cloud.signIn();
      if (action === 'register') {
        const user = this.cloudUser;
        const registered = await this.cloud.registerStudent({
          fullName: fields.get('fullName'),
          classSection: fields.get('classSection')
        });
        if (registered && this.cloudUser?.uid === user?.uid && !this.cloudRole) {
          this.cloudRegistration = registered;
          form.reset();
        }
      }
      if (action === 'signout') {
        await this.cloud.signOut();
        window.location.replace('index.html');
      }
    } catch (error) {
      const messages = {
        signin: 'Google girişi başlatılamadı. Yeniden dene.',
        register: 'Başvuru gönderilemedi. Bağlantını kontrol edip yeniden dene.',
        signout: 'Google oturumu kapatılamadı. Yeniden dene.'
      };
      this.cloudAuthMessage = error.message === 'kovan/student-form'
        ? 'Ad ve soyadı, sınıf ve şube bilgilerini kontrol et.'
        : messages[action];
      if (this.cloudRole) this.showToast(this.cloudAuthMessage, 'warning');
    } finally {
      this.cloudAuthAction = null;
      this.renderCloudAccess();
    }
  }

  async refreshCloudData() {
    if (!this.cloudRole || this.cloudSaving || this.cloudLoading) return;
    const role = this.cloudRole;
    const version = this.cloudAccessVersion;
    this.cloudLoading = true;
    try {
      const snapshot = await this.cloud.load(role);
      if (version !== this.cloudAccessVersion || snapshot.revision < this.cloudSnapshot.revision) return;
      if (this.cloudLoaded && snapshot.revision > this.cloudSnapshot.revision) this.closeAllModals();
      this.cloudLoaded = true;
      this.cloudSnapshot = snapshot;
      this.data = this.loadData();
      const requestedTab = this.pendingAdminTab;
      this.pendingAdminTab = null;
      if (requestedTab && (this.isAdmin || ['dashboard', 'projects', 'cabinet'].includes(requestedTab))) {
        this.switchTab(requestedTab);
      }
      if (this.cloudProjectLink) {
        const id = this.cloudProjectLink;
        this.cloudProjectLink = '';
        if (this.data.projects.some(project => project.id === id)) this.openProjectDetailView(id);
      }
      this.render();
    } catch {
      if (version === this.cloudAccessVersion) this.showToast('Bulut kayıtları yüklenemedi.', 'warning');
    } finally {
      this.cloudLoading = false;
      if (version !== this.cloudAccessVersion) void this.refreshCloudData();
    }
  }

  renderHeaderCompetitionTicker() {
    const pill = document.getElementById('header-status-pill');
    if (!pill) return;

    const comps = (this.data.competitions || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));
    pill.onclick = () => this.switchTab('calendar');
    pill.title = 'Yarışma Takvimlerine Git';
    if (!comps.length) {
      pill.innerHTML = `
        <span style="font-size: 0.88rem; font-weight: 700; color: var(--primary); display: flex; align-items: center; gap: 6px;">
          📅 <span>Yarışma Takvimleri</span>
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
    const lowStockItems = (this.data.inventory || []).filter(i => (KovanData.remaining(i) ?? Infinity) <= 2);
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
    this.loadWorkbookData();
  }

  closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('active'));
  }

  setupFormSubmissions() {
    // 2. Görev Formu
    const formTask = document.getElementById('form-task');
    if (formTask) {
      formTask.addEventListener('submit', async (e) => {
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

        if (!await this.saveData()) return;
        this.closeAllModals();
        this.render();
      });
    }

    // 3. Yarışma Formu
    const formComp = document.getElementById('form-competition');
    if (formComp) {
      formComp.addEventListener('submit', async (e) => {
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

        if (!await this.saveData()) return;
        this.closeAllModals();
        this.render();
      });
    }

    // 4. Malzeme Formu
    const formInv = document.getElementById('form-inventory');
    if (formInv) {
      formInv.addEventListener('submit', async (e) => {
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

        if (!await this.saveData()) return;
        this.closeAllModals();
        this.render();
      });
    }

    // 5. Öğrenci Formu
    const formStud = document.getElementById('form-student');
    if (formStud) {
      formStud.addEventListener('submit', async (e) => {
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

        if (!await this.saveData()) return;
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
    const openTrackedCompetitions = tabId === 'competitions';
    if (openTrackedCompetitions) tabId = 'calendar';
    if (tabId === 'inventory' || tabId === 'purchaselist') {
      this.cabinetView = tabId;
      tabId = 'cabinet';
    }
    if (tabId === 'stopwatch' || tabId === 'troubleshooter') {
      this.toolsView = tabId;
      tabId = 'tools';
    }
    this.toggleMobileSidebar(false);

    if (this.cloud) {
      const publicTabs = ['calendar', 'settings', 'tools'];
      const memberTabs = ['dashboard', 'projects', 'cabinet', 'project-detail'];
      if (!this.isAdmin && !publicTabs.includes(tabId) && !(this.cloudRole === 'viewer' && memberTabs.includes(tabId))) {
        this.pendingAdminTab = tabId;
        if (this.cloudRole) this.showToast('Bu bölüm için erişim izni gerekiyor.', 'warning');
        else this.openAdminLoginModal();
        return;
      }
    } else if ((tabId === 'settings' || tabId === 'datamanager' || tabId === 'cabinet') && !this.isAdmin) {
      this.pendingAdminTab = tabId;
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
    if (openTrackedCompetitions) {
      document.getElementById('calendar-competition-management').open = true;
    }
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
      case 'calendar':
        KovanCalendar.render(document.getElementById('calendar-view'));
        this.renderCompetitions();
        break;
      case 'cabinet':
        this.renderCabinet();
        break;
      case 'students':
        this.renderStudents();
        break;
      case 'tools':
        this.renderTools();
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

  renderTools() {
    const section = this.toolsView ?? 'stopwatch';
    document.querySelectorAll('[data-tool]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.tool === section));
    });
    document.getElementById('tab-stopwatch').hidden = section !== 'stopwatch';
    document.getElementById('tab-troubleshooter').hidden = section !== 'troubleshooter';
    if (section === 'stopwatch') this.renderTests();
    else this.renderTroubleshooterTab();
  }

  openCabinet(section, projectId) {
    this.cabinetView = section;
    if (projectId) this.cabinetProjectId = projectId;
    if (this.activeTab === 'cabinet') this.renderCabinet();
    else this.switchTab('cabinet');
  }

  renderCabinet() {
    const requested = this.cabinetView ?? 'inventory';
    const section = this.isAdmin || requested === 'allocations' ? requested : 'inventory';
    document.querySelectorAll('[data-cabinet]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.cabinet === section));
    });
    document.querySelectorAll('[data-cabinet-panel]').forEach(panel => {
      panel.hidden = panel.dataset.cabinetPanel !== section;
    });
    switch (section) {
      case 'inventory': this.renderInventory(); break;
      case 'allocations': this.renderCabinetAllocations(); break;
      case 'movements': this.renderStockMovements(); break;
      case 'purchaselist': this.renderPurchaseListTab(); break;
      case 'kits': this.renderCabinetKits(); break;
      case 'bag': this.renderCabinetBag(); break;
    }
  }

  renderCabinetAllocations() {
    const container = document.getElementById('cabinet-allocations');
    const project = this.data.projects.find(item => item.id === this.cabinetProjectId) ?? this.data.projects[0];
    const parts = project?.assignedComponents ?? [];
    container.innerHTML = `
      <div class="card">
        <div class="section-toolbar">
          <label>Proje
            <select id="cabinet-project" class="form-control">
              ${this.data.projects.map(item => `<option value="${this.escapeHtml(item.id)}" ${project?.id === item.id ? 'selected' : ''}>${this.escapeHtml(item.title)}</option>`).join('')}
            </select>
          </label>
          ${project ? `<button type="button" class="btn btn-primary admin-only" data-project-id="${this.escapeHtml(project.id)}" onclick="app.openAddBOMModal(this.dataset.projectId)">Malzeme ayır</button>` : ''}
        </div>
        <div class="compact-list">
          ${parts.map((part, index) => `
            <div class="compact-row">
              <div>
                <strong>${this.escapeHtml(part.name)} · ${this.escapeHtml(part.qty)} adet</strong>${this.sourceCheckLabel(part.source)}
                <div class="inline-actions">${this.renderBOMStockLinks(project, part, index)}</div>
              </div>
              <button type="button" class="btn btn-sm btn-secondary admin-only" data-project-id="${this.escapeHtml(project.id)}"
                onclick="app.openComponentOperation(this.dataset.projectId, ${index})">İade / Sarf</button>
            </div>
          `).join('') || `<p>${project ? 'Bu projede malzeme kaydı yok.' : 'Henüz proje kaydı yok.'}</p>`}
        </div>
      </div>`;
    document.getElementById('cabinet-project').addEventListener('change', event => this.openCabinet('allocations', event.target.value));
  }

  openStockOperation(itemId = '') {
    if (!this.checkAdminPermission()) return;
    this.stockComponentOperation = null;
    const select = document.getElementById('stock-item');
    select.replaceChildren(new Option('Malzeme seçin', ''));
    for (const item of this.data.inventory) {
      select.add(new Option([item.name, item.model].filter(Boolean).join(' · '), item.id));
    }
    select.value = itemId;
    document.getElementById('stock-item-field').hidden = false;
    document.getElementById('stock-operation-title').textContent = 'Stok işlemi';
    const operation = document.getElementById('stock-operation-type');
    operation.replaceChildren(new Option('Stok girişi', 'giris'), new Option('Stok çıkışı', 'cikis'), new Option('Sayım / düzeltme', 'sayim'));
    if (this.data.inventory.some(item => item.id === itemId && KovanData.remaining(item) === null)) operation.value = 'sayim';
    const quantity = document.getElementById('stock-operation-qty');
    quantity.removeAttribute('max');
    quantity.value = '';
    document.getElementById('stock-operation-note').value = '';
    this.updateStockQuantityLabel();
    document.getElementById('modal-stock-operation').classList.add('active');
  }

  openComponentOperation(projectId, index) {
    if (!this.checkAdminPermission()) return;
    const project = this.data.projects.find(item => item.id === projectId);
    const part = project?.assignedComponents?.[index];
    if (!part) return;
    this.stockComponentOperation = { projectId, index, signature: JSON.stringify(part) };
    const linked = KovanData.componentInventories(this.data.inventory, part).length;
    document.getElementById('stock-item-field').hidden = true;
    document.getElementById('stock-operation-title').textContent = part.name;
    const operation = document.getElementById('stock-operation-type');
    operation.replaceChildren(new Option(linked ? 'Stoka iade' : 'Proje listesinden düş', 'iade'));
    if (linked) operation.add(new Option('Sarf / tüketim', 'sarf'));
    const quantity = document.getElementById('stock-operation-qty');
    quantity.max = part.qty;
    quantity.value = part.qty;
    document.getElementById('stock-operation-note').value = '';
    this.updateStockQuantityLabel();
    document.getElementById('modal-stock-operation').classList.add('active');
  }

  updateStockQuantityLabel() {
    const isCount = document.getElementById('stock-operation-type').value === 'sayim';
    document.getElementById('stock-operation-qty-label').textContent = isCount ? 'Sayılan toplam stok' : 'Miktar';
    document.getElementById('stock-operation-qty').min = isCount ? 0 : 1;
  }

  async saveStockOperation(event) {
    event.preventDefault();
    if (!this.checkAdminPermission()) return;
    const data = this.loadData();
    const type = document.getElementById('stock-operation-type').value;
    const qty = document.getElementById('stock-operation-qty').valueAsNumber;
    const note = document.getElementById('stock-operation-note').value.trim();
    let saved = false;
    if (this.stockComponentOperation) {
      const { projectId, index, signature } = this.stockComponentOperation;
      const project = data.projects.find(item => item.id === projectId);
      const part = project?.assignedComponents?.[index];
      if (JSON.stringify(part) !== signature) {
        this.showToast('Projenin malzeme kaydı değişti. İşlemi yeniden açın.', 'warning');
        return;
      }
      saved = type === 'sarf'
        ? KovanData.consumeComponent(data, project, index, qty, note)
        : KovanData.removeComponent(data.inventory, project, index, data, qty, note);
    } else {
      const id = document.getElementById('stock-item').value;
      const item = data.inventory.find(item => item.id === id);
      saved = !!item && KovanData.changeStock(data, item, type, qty, note);
    }
    if (!saved) {
      this.showToast('Miktarı ve kalan stoku kontrol edin. Adedi bilinmeyen malzeme için önce sayım yapın.', 'warning');
      return;
    }
    if (!await this.saveData(data)) return;
    this.data = data;
    this.closeAllModals();
    this.render();
    this.showToast('Stok işlemi kaydedildi.', 'success');
  }

  renderStockMovements() {
    const container = document.getElementById('cabinet-movements');
    const filter = this.stockMovementFilter ?? '';
    const movements = this.data.stockMovements;
    const names = new Map(movements.map(entry => [entry.inventoryId, [entry.name, entry.model].filter(Boolean).join(' · ')]));
    const entries = movements.filter(entry => !filter || entry.inventoryId === filter).reverse();
    container.innerHTML = `
      <div class="card">
        <div class="section-toolbar">
          <label>Malzemeye göre süz
            <select class="form-control" id="stock-history-filter">
              <option value="">Tüm malzemeler</option>
              ${[...names].map(([id, name]) => `<option value="${this.escapeHtml(id)}" ${filter === id ? 'selected' : ''}>${this.escapeHtml(name)}</option>`).join('')}
            </select>
          </label>
          <button type="button" class="btn btn-primary" onclick="app.openStockOperation(document.getElementById('stock-history-filter').value)">Stok işlemi</button>
        </div>
        ${entries.length ? KovanReports.movementTable(entries) : '<p>Kayıtlı stok hareketi yok. İlk stok işlemi burada görünecek.</p>'}
      </div>`;
    document.getElementById('stock-history-filter').addEventListener('change', event => {
      this.stockMovementFilter = event.target.value;
      this.renderStockMovements();
    });
  }

  renderCabinetKits() {
    const container = document.getElementById('cabinet-kits');
    container.innerHTML = `
      <div class="section-toolbar">
        <h2>Robot Kitleri</h2>
        <button type="button" class="btn btn-primary" onclick="app.openKitEditor()">Kit ekle</button>
      </div>
      <div id="kit-editor"></div>
      <div class="grid-3">
        ${this.data.materialKits.map((kit, index) => `
          <article class="card">
            <h3>${this.escapeHtml(kit.name)}</h3>
            ${kit.notes ? `<p>${this.escapeHtml(kit.notes)}</p>` : ''}
            <ul class="material-kit-list">
              ${kit.items.map(part => `<li>${this.escapeHtml(part.name)} · ${this.escapeHtml(part.qty)} adet${this.sourceCheckLabel(part.source)}</li>`).join('')}
            </ul>
            <div class="inline-actions">
              <button type="button" class="btn btn-sm btn-secondary" onclick="app.openKitEditor(${index})">Düzenle</button>
              <button type="button" class="btn btn-sm btn-danger" onclick="app.deleteKit(${index})">Sil</button>
            </div>
          </article>`).join('') || '<p>Henüz kit kaydı yok.</p>'}
      </div>`;
  }

  kitPartFields(part = {}, index = '') {
    return `<div class="kit-part-fields" data-original-index="${index}">
      <input class="form-control" required aria-label="Kit malzemesi" placeholder="Malzeme adı" maxlength="160" value="${this.escapeHtml(part.name)}">
      <input class="form-control" required aria-label="Kit malzemesi adedi" type="number" min="1" step="1" value="${this.escapeHtml(part.qty ?? 1)}">
      <button type="button" class="btn btn-secondary" onclick="this.parentElement.remove()">Kaldır</button>
    </div>`;
  }

  openKitEditor(index = null) {
    if (!this.checkAdminPermission()) return;
    const kit = this.data.materialKits[index];
    this.kitDraft = { index, previous: JSON.stringify(kit) };
    const editor = document.getElementById('kit-editor');
    editor.innerHTML = `<form class="card compact-editor" onsubmit="app.saveKit(event)">
      <label>Kit adı <input class="form-control" id="kit-name" required maxlength="160" value="${this.escapeHtml(kit?.name)}"></label>
      <label>Not <input class="form-control" id="kit-note" maxlength="200" value="${this.escapeHtml(kit?.notes)}"></label>
      <div id="kit-items">${kit?.items.map((part, i) => this.kitPartFields(part, i)).join('') ?? this.kitPartFields()}</div>
      <div class="inline-actions">
        <button type="button" class="btn btn-secondary" onclick="app.addKitPartField()">Satır ekle</button>
        <button type="submit" class="btn btn-primary">Kaydet</button>
        <button type="button" class="btn btn-secondary" onclick="app.renderCabinetKits()">İptal</button>
      </div>
    </form>`;
    document.getElementById('kit-name').focus();
  }

  addKitPartField() {
    document.getElementById('kit-items').insertAdjacentHTML('beforeend', this.kitPartFields());
  }

  async saveKit(event) {
    event.preventDefault();
    if (!this.checkAdminPermission() || !this.kitDraft) return;
    const data = this.loadData();
    const { index, previous } = this.kitDraft;
    const old = data.materialKits[index];
    if (JSON.stringify(old) !== previous) {
      this.showToast('Kit başka bir ekranda değiştirildi. Yeniden açın.', 'warning');
      return;
    }

    const name = document.getElementById('kit-name').value.trim();
    const notes = document.getElementById('kit-note').value.trim();
    const items = [...document.querySelectorAll('#kit-items .kit-part-fields')].map(row => {
      const [item, quantity] = row.querySelectorAll('input');
      return { ...old?.items[row.dataset.originalIndex], name: item.value.trim(), qty: quantity.valueAsNumber };
    });
    if (!name || !items.length || items.some(part => !part.name || !Number.isSafeInteger(part.qty) || part.qty < 1)) {
      this.showToast('Kit adını ve malzeme miktarlarını kontrol edin.', 'warning');
      return;
    }
    if (data.materialKits.some((kit, i) => i !== index && kit.name.toLocaleLowerCase('tr-TR') === name.toLocaleLowerCase('tr-TR'))) {
      this.showToast('Bu adda bir kit zaten var.', 'warning');
      return;
    }
    const kit = { ...old, name, notes, items };
    if (index === null) data.materialKits.push(kit);
    else data.materialKits[index] = kit;
    if (!await this.saveData(data)) return;
    this.data = data;
    this.renderCabinetKits();
  }

  async deleteKit(index) {
    if (!this.checkAdminPermission()) return;
    const shown = this.data.materialKits[index];
    const data = this.loadData();
    if (!shown || JSON.stringify(data.materialKits[index]) !== JSON.stringify(shown) ||
      !confirm(`“${shown.name}” kiti silinsin mi?`)) return;
    data.materialKits.splice(index, 1);
    if (!await this.saveData(data)) return;
    this.data = data;
    this.renderCabinetKits();
  }

  renderCabinetBag() {
    const container = document.getElementById('cabinet-bag');
    const items = this.data.travelBagChecklist;
    container.innerHTML = `
      <div class="card">
        <div class="section-toolbar">
          <h2>Yarışma Çantası</h2>
          <span>${items.filter(item => item.checked).length} / ${items.length} hazır</span>
        </div>
        <form class="section-toolbar" onsubmit="app.addBagItem(event)">
          <label>Madde <input class="form-control" required maxlength="160" id="cabinet-bag-item"></label>
          <label>Kategori <input class="form-control" maxlength="80" id="cabinet-bag-category"></label>
          <button type="submit" class="btn btn-primary">Ekle</button>
        </form>
        <div class="compact-list">
          ${items.map(item => `
            <div class="compact-row">
              <label>
                <input type="checkbox" data-item-id="${this.escapeHtml(item.id)}" ${item.checked ? 'checked' : ''}
                  onchange="app.updateBagItem(this.dataset.itemId, this.checked)"> ${this.escapeHtml(item.item)}
                ${item.category ? ' · ' + this.escapeHtml(item.category) : ''}
              </label>
              <button type="button" class="btn btn-sm btn-danger" data-item-id="${this.escapeHtml(item.id)}"
                onclick="app.updateBagItem(this.dataset.itemId, null)">Sil</button>
            </div>`).join('') || '<p>Çanta listesi boş.</p>'}
        </div>
      </div>`;
  }

  async addBagItem(event) {
    event.preventDefault();
    if (!this.checkAdminPermission()) return;
    const item = document.getElementById('cabinet-bag-item').value.trim();
    const category = document.getElementById('cabinet-bag-category').value.trim();
    if (!item) return;
    const data = this.loadData();
    data.travelBagChecklist.push({ id: 'bag-' + Date.now(), item, category, checked: false });
    if (!await this.saveData(data)) return;
    this.data = data;
    this.renderCabinetBag();
  }

  async updateBagItem(id, checked) {
    if (!this.checkAdminPermission()) return;
    const data = this.loadData();
    const index = data.travelBagChecklist.findIndex(item => item.id === id);
    if (index < 0) return;
    if (checked === null) {
      if (!confirm('Bu madde çanta listesinden silinsin mi?')) return;
      data.travelBagChecklist.splice(index, 1);
    } else {
      data.travelBagChecklist[index].checked = checked;
    }
    if (!await this.saveData(data)) return;
    this.data = data;
    this.renderCabinetBag();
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
    
    const lowStockCount = this.data.inventory.filter(i => (KovanData.remaining(i) ?? Infinity) <= 2).length;

    container.innerHTML = `
      <header class="atolye-sahne" data-sahne="genel">
        <h1>Genel Bakış</h1>
        <div class="hero-content">
          <div class="hero-title">
            <div class="atolye-hedef-bilgisi">En yakın yarışma</div>
            <h2>${nearestComp ? this.escapeHtml(nearestComp.title) : 'Henüz yarışma eklenmedi'}</h2>
            ${nearestComp ? `<p class="atolye-hedef-bilgisi">${[nearestComp.location, nearestComp.date].filter(Boolean).map(value => this.escapeHtml(value)).join(' · ')}</p>` : ''}
          </div>
          <div class="countdown-box" id="hero-countdown"></div>
        </div>
      </header>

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
                ${this.data.inventory.filter(i => (KovanData.remaining(i) ?? Infinity) <= 2).map(item => {
                  const remaining = KovanData.remaining(item);
                  const isEmp = remaining <= 0;
                  return `
                    <div style="background: var(--bg-card-inner); border: 1px solid ${isEmp ? 'rgba(244, 63, 94, 0.4)' : 'rgba(245, 158, 11, 0.4)'}; padding: 10px; border-radius: var(--radius-md);">
                      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <strong style="color: var(--text-main); font-size: 0.85rem;">${this.escapeHtml(item.name)}</strong>
                        <span class="stock-badge ${isEmp ? 'stock-empty' : 'stock-low'}" style="font-size: 0.7rem; padding: 2px 6px;">
                          ${isEmp ? 'TÜKENDİ' : 'AZALDI (' + remaining + ' ' + item.unit + ')'}
                        </span>
                      </div>
                      <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 4px;">
                        📂 ${this.escapeHtml(item.category)}${item.location ? ' • ' + this.escapeHtml(item.location) : ''}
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
    const events = KovanData.projectEvents(project, this.data.competitions);
    return `
      <div style="background: var(--bg-card-inner); border: 1px solid var(--border-color); padding: 12px 16px; border-radius: var(--radius-md); display: flex; justify-content: space-between; align-items: center; gap: 12px;">
        <div style="flex: 1; min-width: 0;">
          <div style="font-weight: 800; font-size: 0.96rem; color: var(--text-main); line-height: 1.3;">${this.escapeHtml(project.title)}</div>
          <div style="font-size: 0.8rem; color: var(--text-muted); margin-top: 4px;">
            <span style="color: var(--text-muted); font-weight: 600;">${this.escapeHtml(events.map(item => item.title).join(', ') || project.category || '')}</span>
          </div>
        </div>
        <div style="text-align: right; flex-shrink: 0; min-width: 75px;">
          <div style="font-size: 1.1rem; font-weight: 800; color: var(--accent-cyan); white-space: nowrap;">${Number.isFinite(project.progress) ? "%" + project.progress : "—"}</div>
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
    const events = KovanData.projectEventOptions(this.data.competitions);
    const selected = this.projectEventFilter;
    this.projectEventFilter = selected === 'unassigned' || events.some(item => item.id === selected) ? selected : '';
    container.innerHTML = `
      <div class="section-header atolye-sahne" data-sahne="projeler">
        <h1>Projeler</h1>
        <div class="section-toolbar">
          <label for="project-event-filter">Yarışma veya sergi
            <select class="form-control" id="project-event-filter">
              <option value="">Tüm projeler</option>
              <option value="unassigned">Atanmamış projeler</option>
              ${events.map(item => `<option value="${this.escapeHtml(item.id)}">${item.competitionId ? 'Takip · ' : ''}${this.escapeHtml(item.title)}</option>`).join('')}
            </select>
          </label>
          <button type="button" class="btn btn-primary admin-only" onclick="app.openProjectModal()">+ Yeni Proje</button>
        </div>
      </div>
      <p class="project-result-count" id="project-result-count" role="status"></p>
      <div id="project-results"></div>
    `;
    const filter = document.getElementById('project-event-filter');
    filter.value = this.projectEventFilter;
    filter.addEventListener('change', event => {
      this.projectEventFilter = event.target.value;
      this.renderProjectResults();
    });
    this.renderProjectResults();
  }

  renderProjectResults() {
    const filter = this.projectEventFilter;
    const projects = this.data.projects
      .map(project => ({ project, events: KovanData.projectEvents(project, this.data.competitions) }))
      .filter(({ events }) => !filter || (filter === 'unassigned' ? !events.length : events.some(item => item.id === filter)));
    document.getElementById('project-result-count').textContent = `${projects.length} proje`;
    document.getElementById('project-results').innerHTML = projects.length
      ? `<div class="grid-4">${projects.map(({ project, events }) => this.createProjectCardHtml(project, events)).join('')}</div>`
      : `<p class="card">${filter ? 'Bu seçime uyan proje yok.' : 'Henüz proje kaydı yok.'}</p>`;
  }

  createProjectCardHtml(p, events) {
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
            <span class="badge-status status-${this.escapeHtml(p.status)}" style="font-size: 0.72rem; font-weight: 800; padding: 4px 8px;">
              ${p.status === 'idea' ? '💡 Fikir' : p.status === 'design' ? '✏️ Tasarım' : p.status === 'building' ? '🛠️ Montaj' : p.status === 'coding' ? '💻 Kodlama' : p.status === 'testing' ? '🔍 Test' : p.status === 'ready' ? '🏆 Hazır!' : 'Durum belirtilmedi'}
            </span>
          </div>

          <!-- Ekip Üyeleri Avatarları (Üste Taşındı) -->
          <div class="avatar-group" title="Proje Takım Üyeleri">
            ${students.map(s => `<div class="avatar" style="width: 26px; height: 26px; font-size: 0.68rem;" title="${this.escapeHtml(s.fullName)}">${this.escapeHtml(s.fullName.substring(0, 2).toUpperCase())}</div>`).join('')}
            ${students.length === 0 ? '<span style="font-size:0.68rem; color:var(--text-muted);">Atanmadı</span>' : ''}
          </div>
        </div>

        <!-- Kart Gövdesi (Sıkılaştırılmış Dikey Akış) -->
        <div style="padding: 12px 14px; display: flex; flex-direction: column; flex: 1; gap: 8px;">
          
          <div>
            <h3 class="project-title" style="font-size: 1.02rem; font-weight: 800; color: var(--text-main); margin-bottom: 2px; line-height: 1.3;">
              <button class="project-title-link" type="button" data-project-id="${this.escapeHtml(p.id)}" onclick="app.openProjectDetailView(this.dataset.projectId)">${this.escapeHtml(p.title)}</button>
            </h3>
            ${events.length ? `<ul class="project-event-tags" aria-label="Yarışma ve sergiler">
              ${events.map(item => `<li>${this.escapeHtml(item.title)}</li>`).join('')}
            </ul>` : ''}
          </div>

          ${p.description ? `<p style="font-size: 0.8rem; color: var(--text-muted); line-height: 1.3; margin: 0;">
            ${this.escapeHtml(p.description)}</p>` : ''}

          <!-- İlerleme Çubuğu -->
          <div style="background: var(--bg-card-inner); padding: 8px 10px; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
            <div style="display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--text-muted); margin-bottom: 3px; font-weight: 700;">
              <span>İlerleme Seviyesi</span>
              <strong style="color: #38bdf8;">${Number.isFinite(p.progress) ? "%" + p.progress : "—"}</strong>
            </div>
            <div class="progress-bar-bg" style="height: 6px;">
              <div class="progress-bar-fill" style="width: ${Number.isFinite(p.progress) ? p.progress : 0}%;"></div>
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
          <button data-project-id="${this.escapeHtml(p.id)}" onclick="app.openProjectDetailView(this.dataset.projectId)" class="btn btn-cyan btn-sm" style="width: 100%; font-weight: 800; justify-content: center; text-decoration: none; padding: 6px 8px; font-size: 0.82rem;">
            ${p.projectType === 'weekly' ? '🗓️ Haftalık Süreç Sayfasına Git' : '🚀 Çalışma Sayfasına Git'}
          </button>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;" class="admin-only">
            <button class="btn btn-sm btn-secondary" data-project-id="${this.escapeHtml(p.id)}" onclick="app.openProjectModal(this.dataset.projectId)">✏️ Düzenle</button>
            <button class="btn btn-sm btn-danger" data-project-id="${this.escapeHtml(p.id)}" onclick="app.deleteProject(this.dataset.projectId)">🗑️ Sil</button>
          </div>
        </div>

      </div>
    `;
  }

  async saveProjectFromForm(event) {
    if (event) event.preventDefault();
    if (!this.checkAdminPermission()) return;
    const input = id => document.getElementById(id);
    const id = input('proj-id').value;
    const title = input('proj-title').value.trim();
    if (!title) {
      this.showToast('Proje adını girin.', 'warning');
      return;
    }

    const data = this.loadData();
    const project = id
      ? data.projects.find(item => item.id === id)
      : { id: 'proj-' + Date.now(), assignedStudents: [], assignedComponents: [] };
    if (!project) {
      this.showToast('Bu proje başka bir ekranda silindi.', 'warning');
      return;
    }

    const checked = new Set(Array.from(input('proj-events').querySelectorAll('input:checked'), item => item.value));
    const events = KovanData.projectEventOptions(data.competitions).filter(item => checked.has(item.id));
    const progress = input('proj-progress');
    Object.assign(project, {
      title,
      eventIds: events.map(item => item.id),
      competitionId: events.find(item => item.competitionId)?.competitionId ?? '',
      category: input('proj-category').value.trim(),
      status: input('proj-status').value,
      progress: progress.value === '' ? null : progress.valueAsNumber,
      description: input('proj-description').value
    });
    if (!id) data.projects.push(project);

    if (!await this.saveData(data)) return;
    this.data = data;
    this.closeAllModals();
    this.render();
    this.showToast(id ? 'Proje güncellendi.' : 'Proje eklendi.', 'success');
  }

  openProjectModal(projectId = null) {
    if (!this.checkAdminPermission()) return;
    const project = this.data.projects.find(item => item.id === projectId);
    if (projectId && !project) return;

    const input = id => document.getElementById(id);
    input('form-project').reset();
    input('modal-project-title').textContent = project ? 'Projeyi Düzenle' : 'Yeni Proje';
    input('proj-id').value = project?.id ?? '';
    input('proj-title').value = project?.title ?? '';
    input('proj-category').value = project?.category ?? '';
    if (project) input('proj-status').value = project.status ?? '';
    input('proj-progress').value = project?.progress ?? '';
    input('proj-description').value = project?.description ?? '';
    const assigned = new Set(project ? KovanData.projectEvents(project, this.data.competitions).map(item => item.id) : []);
    input('proj-events').innerHTML = KovanData.projectEventOptions(this.data.competitions).map(item => `
      <label class="project-event-option">
        <input type="checkbox" value="${this.escapeHtml(item.id)}" ${assigned.has(item.id) ? 'checked' : ''}>
        <span>${item.competitionId ? 'Takip · ' : ''}${this.escapeHtml(item.title)}</span>
      </label>
    `).join('');
    input('modal-project').classList.add('active');
  }

  async deleteProject(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu projeyi ve projeye bağlı görevleri silmek istediğinize emin misiniz?')) {
      const data = this.loadData();
      const project = data.projects.find(p => p.id === id);
      if (!project) return;
      for (let index = (project.assignedComponents?.length ?? 0) - 1; index >= 0; index--) {
        KovanData.removeComponent(data.inventory, project, index, data);
      }
      data.projects = data.projects.filter(p => p.id !== id);
      data.tasks = data.tasks.filter(t => t.projectId !== id);
      if (!await this.saveData(data)) return;
      this.data = data;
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
      <div class="section-header atolye-sahne" data-sahne="gorevler">
        <h1 class="section-title">Görev Panosu <span>(${filteredTasks.length})</span></h1>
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

  async updateTaskStatus(taskId, newStatus) {
    if (!this.checkAdminPermission()) return;
    const task = this.data.tasks.find(t => t.id === taskId);
    if (task) {
      task.status = newStatus;
      if (!await this.saveData()) return;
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

  async deleteTask(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu görevi silmek istediğinize emin misiniz?')) {
      this.data.tasks = this.data.tasks.filter(t => t.id !== id);
      if (!await this.saveData()) return;
      this.render();
      this.showToast('Görev silindi.', 'warning');
    }
  }

  // 7. YARIŞMALAR VE KONTROL LİSTESİ
  renderCompetitions() {
    const container = document.getElementById('calendar-competition-content');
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
            Takip etmek istediğiniz yarışmaları buraya ekleyebilirsiniz.
          </p>
          <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
            <button class="btn btn-primary admin-only" onclick="app.openCompetitionModal()">+ Yeni Yarışma Ekle</button>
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
          <button type="button" class="btn btn-sm btn-secondary" onclick="app.openCabinet('bag')">Çantayı yönet</button>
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

  async toggleChecklistItem(compId, itemId) {
    if (!this.checkAdminPermission()) return;
    const comp = this.data.competitions.find(c => c.id === compId);
    if (comp && comp.checklist) {
      const item = comp.checklist.find(i => i.id === itemId);
      if (item) {
        item.done = !item.done;
        if (!await this.saveData()) return;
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

  async saveCompetitionFromForm(e) {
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

    if (!await this.saveData()) return;
    this.closeAllModals();
    this.render();
  }

  async deleteCompetition(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu yarışmayı silmek istediğinize emin misiniz?')) {
      this.data.competitions = this.data.competitions.filter(c => c.id !== id);
      if (!await this.saveData()) return;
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
    const unknownCount = items.filter(item => KovanData.remaining(item) === null).length;
    const okCount = items.filter(i => KovanData.remaining(i) > 2).length;
    const lowCount = items.filter(i => (KovanData.remaining(i) ?? Infinity) <= 2 && KovanData.remaining(i) > 0).length;
    const emptyCount = items.filter(i => (KovanData.remaining(i) ?? Infinity) <= 0).length;

    // Aktif Filtre & Görünüm Modu
    this.selectedInvCategory = this.selectedInvCategory || 'Tümü';
    this.inventoryViewMode = this.inventoryViewMode || 'grid';
    this.inventorySearchQuery = this.inventorySearchQuery || '';

    // Kategorileri Dinamik Topla
    const categories = ['Tümü', ...new Set(items.map(i => i.category || 'Genel'))];

    // Filtrelenmiş Parçalar
    const filteredItems = items.filter(i => {
      let matchesCategory = true;
      if (this.selectedInvCategory === 'BELIRSIZ') {
        matchesCategory = KovanData.remaining(i) === null;
      } else if (this.selectedInvCategory === 'AZALAN') {
        matchesCategory = (KovanData.remaining(i) ?? Infinity) <= 2 && KovanData.remaining(i) > 0;
      } else if (this.selectedInvCategory === 'TUKENDI') {
        matchesCategory = (KovanData.remaining(i) ?? Infinity) <= 0;
      } else if (this.selectedInvCategory !== 'Tümü') {
        matchesCategory = i.category === this.selectedInvCategory;
      }

      const q = this.inventorySearchQuery.trim().toLocaleLowerCase('tr-TR');
      const matchesSearch = !q || [i.name, i.model, i.category, i.location, i.notes, i.stockNote]
        .some(value => String(value ?? '').toLocaleLowerCase('tr-TR').includes(q));
      return matchesCategory && matchesSearch;
    });

    container.innerHTML = `
      <div class="section-header">
        <div class="section-title">Envanter <span>(${filteredItems.length}/${totalItems})</span></div>
        <div class="filter-bar">
          <button class="btn btn-primary admin-only" onclick="app.openInventoryModal()">+ Yeni Malzeme Ekle</button>
          ${KovanData.hasWorkbook && !this.cloud ? '<button class="btn btn-secondary admin-only" onclick="app.loadWorkbookData()">Excel kayıtlarını ekle</button>' : ''}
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

      <div class="filter-bar" style="margin-bottom: 12px; flex-wrap: wrap;">
        ${categories.map((category, index) => `
          <button class="btn btn-sm btn-secondary" type="button"
            aria-pressed="${category === this.selectedInvCategory}"
            onclick="app.filterInventoryByCategoryIndex(${index})">${this.escapeHtml(category)}</button>
        `).join('')}
        ${unknownCount ? `<button class="btn btn-sm btn-secondary" type="button"
          aria-pressed="${this.selectedInvCategory === 'BELIRSIZ'}" onclick="app.filterInventoryByCategory('BELIRSIZ')">Adedi belirtilmemiş (${unknownCount})</button>` : ''}
      </div>
      <div class="card" style="margin-bottom: 24px; padding: 14px 18px;">
        <input type="text" class="search-input" style="width: 100%;" value="${this.escapeHtml(this.inventorySearchQuery)}" id="inventory-search" aria-label="Envanterde ara" placeholder="Malzeme adı, model, not veya konum ara" oninput="app.onInventorySearchInput(this.value)">
      </div>

      <div class="inventory-grid">
        ${filteredItems.length ? filteredItems.map(item => this.createInventoryCardHtml(item)).join('') : `
          <div class="card empty-state-card">Seçilen filtreye uygun malzeme bulunamadı.</div>
        `}
      </div>
    `;
  }

  sourceCheckLabel(source) {
    return source?.uncertain?.length
      ? ` <span class="stock-badge stock-low" title="Excel hücreleri ${this.escapeHtml(source.uncertain.join(', '))}">Kontrol edin</span>`
      : '';
  }

  filterInventoryByCategoryIndex(index) {
    const categories = ['Tümü', ...new Set(this.data.inventory.map(item => item.category || 'Genel'))];
    const category = categories[index];
    if (category) this.filterInventoryByCategory(category);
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
    const active = document.activeElement;
    const cursor = active?.id === 'inventory-search' ? active.selectionStart : null;
    this.inventorySearchQuery = query;
    this.renderInventory();
    if (cursor !== null) {
      const input = document.getElementById('inventory-search');
      input.focus();
      input.setSelectionRange(cursor, cursor);
    }
  }

  createInventoryCardHtml(item) {
    const remaining = KovanData.remaining(item);
    let stockBadgeClass = 'stock-ok';
    let stockText = `${remaining} / ${item.totalStock ?? '—'} ${this.escapeHtml(item.unit)}`;
    let percent = item.totalStock > 0 ? Math.min(100, Math.round((remaining / item.totalStock) * 100)) : 0;
    let barColor = percent <= 0 ? 'var(--accent-rose)' : percent <= 30 ? 'var(--accent-amber)' : 'var(--accent-emerald)';

    if (remaining === null) {
      stockBadgeClass = item.stockNote === 'Yeterli' ? 'stock-ok' : 'stock-low';
      stockText = this.escapeHtml(item.stockNote || 'Adedi belirtilmemiş');
    } else if (remaining <= 0) {
      stockBadgeClass = 'stock-empty';
      stockText = `TÜKENDİ (0 ${this.escapeHtml(item.unit)})`;
    } else if (remaining <= 2) {
      stockBadgeClass = 'stock-low';
      stockText = `AZALDI (${remaining ?? '—'} ${this.escapeHtml(item.unit)})`;
    }

    return `
      <article class="card inventory-card">
        <div>
          ${this.inventoryPhotoHtml(item)}
          <div class="inventory-card-labels">
            <span class="badge-disc disc-software" style="font-size: 0.72rem;">📂 ${this.escapeHtml(item.category || 'Genel')}</span>
            <span class="stock-badge ${stockBadgeClass}" style="font-size: 0.72rem; padding: 2px 8px;">${stockText}</span>
          </div>

          <h3 style="font-size: 1.1rem; font-weight: 800; color: var(--text-main); margin-bottom: 6px;">${this.escapeHtml(item.name)}</h3>
          
          <div style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 12px;">
            ${item.model ? `<div>Model / Kod ${this.escapeHtml(item.model)}</div>` : ''}
            ${item.location ? `<div>Konum ${this.escapeHtml(item.location)}</div>` : ''}
            ${item.notes ? `<div>${this.escapeHtml(item.notes)}</div>` : ''}
            ${item.source ? `<div>${this.escapeHtml(item.source.sheet)} · Satır ${this.escapeHtml(item.source.row)}${this.sourceCheckLabel(item.source)}</div>` : ''}
            ${item.source?.extraQuantity > 0 ? `<div>${this.escapeHtml(item.source.baseQuantity)} + ${this.escapeHtml(item.source.extraQuantity)} ${this.escapeHtml(item.unit)}</div>` : ''}
          </div>

          ${remaining === null ? '' : `
          <div style="margin-bottom: 10px;">
            <div style="display: flex; justify-content: space-between; font-size: 0.72rem; margin-bottom: 4px;">
              <span>Kalan stok oranı</span>
              <span style="color: ${barColor};">%${percent}</span>
            </div>
            <div class="progress-bar-bg" style="height: 6px;">
              <div class="progress-bar-fill" style="width: ${percent}%; background: ${barColor};"></div>
            </div>
          </div>`}
        </div>

        <div style="display: flex; flex-direction: column; gap: 8px; border-top: 1px solid var(--border-color); padding-top: 10px;">
          <button type="button" class="btn btn-sm btn-secondary" data-inventory-id="${this.escapeHtml(item.id)}"
            onclick="app.showInventoryUsageDetails(this.dataset.inventoryId)">Detaylar ve proje kullanımları</button>

          <div class="inline-actions admin-only">
            <button class="btn btn-sm btn-secondary" data-inventory-id="${this.escapeHtml(item.id)}"
              onclick="app.openStockOperation(this.dataset.inventoryId)">Stok işlemi</button>
            <button class="btn btn-sm btn-secondary" data-inventory-id="${this.escapeHtml(item.id)}" onclick="app.openInventoryModal(this.dataset.inventoryId)">Düzenle</button>
            <button class="btn btn-sm btn-danger" data-inventory-id="${this.escapeHtml(item.id)}" onclick="app.deleteInventoryItem(this.dataset.inventoryId)">Sil</button>
          </div>
        </div>
      </article>
    `;
  }

  inventoryPhotoHtml(item, detail = false) {
    const photo = KovanInventoryArt.photo(item);
    if (!photo) {
      return `<div class="inventory-photo inventory-photo--empty">${this.escapeHtml(KovanInventoryArt.missingLabel(item))}</div>`;
    }
    const label = photo.exact ? 'Model fotoğrafı' : 'Malzeme türü fotoğrafı';
    return `<figure class="inventory-photo${detail ? ' inventory-photo--detail' : ''}">
      <img src="${photo.src}" alt="" width="360" height="280" ${detail ? '' : 'loading="lazy"'} decoding="async">
      <figcaption>${label}${detail ? ` · <a href="${this.escapeHtml(photo.url)}" target="_blank" rel="noopener noreferrer">Fotoğraf kaynağı</a>
        ${photo.credit ? `<span>${this.escapeHtml(photo.credit)}</span>` : ''}` : ''}</figcaption>
    </figure>`;
  }

  showInventoryUsageDetails(itemId) {
    const item = this.data.inventory.find(i => i.id === itemId);
    if (!item) return;

    const modal = document.getElementById('modal-inventory-details');
    const titleEl = document.getElementById('inv-detail-title');
    const bodyEl = document.getElementById('inv-detail-body');

    if (titleEl) titleEl.textContent = `📦 ${item.name} - Detaylar & Kullanım`;

    const projectUsages = KovanData.inventoryProjectUsage(this.data.projects, this.data.inventory, item.id);

    const remaining = KovanData.remaining(item);

    if (bodyEl) {
      bodyEl.innerHTML = `
        ${this.inventoryPhotoHtml(item, true)}
        <div style="background: var(--bg-card-inner); padding: 14px; border-radius: var(--radius-md); border: 1px solid var(--border-color); margin-bottom: 16px;">
          <div style="font-weight: 800; font-size: 1.1rem; color: var(--text-main);">${this.escapeHtml(item.name)}</div>
          <div style="font-size: 0.82rem; color: var(--accent-cyan); font-weight: 700; margin-top: 2px;">📂 Kategori: ${this.escapeHtml(item.category)} | 📍 Konum: ${this.escapeHtml(item.location || 'Konum belirtilmedi')}</div>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-top: 12px; text-align: center;">
            <div style="background: var(--bg-card); padding: 8px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
              <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700;">TOPLAM STOK</div>
              <div style="font-size: 1.1rem; font-weight: 800; color: var(--text-main);">${item.totalStock ?? '—'} ${this.escapeHtml(item.unit)}</div>
            </div>
            <div style="background: var(--bg-card); padding: 8px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
              <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700;">KOVAN’DA AYRILAN</div>
              <div style="font-size: 1.1rem; font-weight: 800; color: var(--accent-amber);">${item.usedStock ?? 0} ${this.escapeHtml(item.unit)}</div>
            </div>
            <div style="background: var(--bg-card); padding: 8px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
              <div style="font-size: 0.72rem; color: var(--text-muted); font-weight: 700;">KALAN STOK</div>
              <div style="font-size: 1.1rem; font-weight: 800; color: var(--accent-emerald);">${remaining ?? '—'} ${this.escapeHtml(item.unit)}</div>
            </div>
          </div>
        </div>

        <h4 style="font-size: 0.95rem; font-weight: 800; color: var(--text-main); margin-bottom: 10px;">🤖 Kullanıldığı Projeler ve Miktarları:</h4>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${projectUsages.length > 0 ? projectUsages.map(u => `
            <div style="background: var(--bg-card-inner); padding: 10px 14px; border-radius: var(--radius-md); border: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center;">
              <div>
                <strong style="color: var(--text-main); font-size: 0.9rem;">${this.escapeHtml(u.project.title)}</strong>
              </div>
              <span class="stock-badge stock-ok" style="font-size: 0.82rem; font-weight: 800;">${u.qty} ${this.escapeHtml(item.unit)} kullanılıyor</span>
            </div>
          `).join('') : '<div style="font-size:0.85rem; color:var(--text-muted); padding: 10px; background: var(--bg-card-inner); border-radius: var(--radius-md);">Henüz hiçbir projeye tahsis edilmedi.</div>'}
        </div>
      `;
    }

    if (modal) modal.classList.add('active');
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
      const category = document.getElementById('inv-category');
      for (const oldOption of category.querySelectorAll('[data-current]')) oldOption.remove();
      if (!Array.from(category.options).some(option => option.value === i.category)) {
        const option = new Option(i.category, i.category);
        option.dataset.current = 'true';
        category.add(option);
      }
      category.value = i.category;
      document.getElementById('inv-model').value = i.model ?? '';
      document.getElementById('inv-notes').value = i.notes ?? '';
      document.getElementById('inv-totalstock').value = i.totalStock ?? '';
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

  async deleteInventoryItem(id) {
    if (!this.checkAdminPermission()) return;
    const data = this.loadData();
    if (KovanData.inventoryProjectUsage(data.projects, data.inventory, id).length) {
      this.showToast('Malzemeyi silmeden önce proje tahsislerini kaldırın.', 'warning');
      return;
    }
    const item = data.inventory.find(item => item.id === id);
    if (item && confirm('Bu malzemeyi listeden silmek istediğinize emin misiniz?')) {
      KovanData.recordStock(data, item, 'silme', item.totalStock, KovanData.stockBalance(item), { removed: true });
      data.inventory = data.inventory.filter(i => i.id !== id);
      if (!await this.saveData(data)) return;
      this.data = data;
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
        <div class="section-header atolye-sahne" data-sahne="takim">
          <h1 class="section-title">Öğrenciler ve Takım <span>(0)</span></h1>
          <div class="filter-bar">
            <button class="btn btn-primary admin-only" onclick="app.openStudentModal()">+ Yeni Öğrenci Ekle</button>
          </div>
        </div>

        <div class="empty-state-card" style="text-align: center; padding: 48px 20px; background: var(--bg-card); border: 1px dashed var(--border-color); border-radius: var(--radius-lg); margin-top: 14px;">
          <div style="font-size: 3.2rem; margin-bottom: 12px;">👥</div>
          <h3 style="font-size: 1.25rem; font-weight: 800; color: var(--text-main); margin-bottom: 8px;">Takım Listesi Boş</h3>
          <p style="font-size: 0.88rem; color: var(--text-muted); max-width: 480px; margin: 0 auto 20px; line-height: 1.5;">
            Yeni öğrenci kaydı ekleyerek takım listesini oluşturabilirsin.
          </p>
          <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
            <button class="btn btn-primary admin-only" onclick="app.openStudentModal()">+ Yeni Öğrenci Ekle</button>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="section-header atolye-sahne" data-sahne="takim">
        <h1 class="section-title">Öğrenciler ve Takım <span>(${students.length})</span></h1>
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

  async saveStudentFromForm(e) {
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

    if (!await this.saveData()) return;
    this.closeAllModals();
    this.render();
  }

  async deleteStudent(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu öğrenciyi silmek istediğinize emin misiniz?')) {
      this.data.students = this.data.students.filter(s => s.id !== id);
      if (!await this.saveData()) return;
      this.render();
      this.showToast('Öğrenci kaydı silindi.', 'warning');
    }
  }

  async saveInventoryFromForm(event) {
    event.preventDefault();
    if (!this.checkAdminPermission()) return;
    const input = id => document.getElementById(id);
    const id = input('inv-id').value;
    const name = input('inv-name').value.trim();
    const totalStock = input('inv-totalstock').value === '' ? null : input('inv-totalstock').valueAsNumber;
    const usedStock = input('inv-usedstock').value === '' ? 0 : input('inv-usedstock').valueAsNumber;
    if (!name || !Number.isSafeInteger(usedStock) || usedStock < 0 ||
        (totalStock !== null && (!Number.isSafeInteger(totalStock) || totalStock < usedStock))) {
      this.showToast('Malzeme adını ve stok miktarlarını kontrol edin.', 'warning');
      return;
    }

    const data = this.loadData();
    const existing = data.inventory.find(item => item.id === id);
    if (id && !existing) {
      this.showToast('Bu malzeme başka bir ekranda silindi.', 'warning');
      return;
    }
    const allocated = existing ? KovanData.inventoryProjectUsage(data.projects, data.inventory, id) : [];
    if (usedStock < allocated.reduce((total, entry) => total + entry.qty, 0)) {
      this.showToast('Kullanılan miktar, projelere ayrılan miktarın altında olamaz.', 'warning');
      return;
    }

    const item = existing ?? { id: 'inv-' + Date.now(), assignedProjects: [] };
    const before = KovanData.stockBalance(existing);
    Object.assign(item, {
      name, totalStock, usedStock,
      category: input('inv-category').value, unit: input('inv-unit').value || 'Adet',
      location: input('inv-location').value.trim(), model: input('inv-model').value.trim(), notes: input('inv-notes').value.trim()
    });
    if (!existing) {
      data.inventory.push(item);
      KovanData.recordStock(data, item, 'yeni', totalStock, before);
    } else if (totalStock !== before.total || usedStock !== before.allocated) {
      const change = totalStock === before.total ? Math.abs(usedStock - before.allocated)
        : totalStock === null ? null : Math.abs(totalStock - (before.total ?? 0));
      KovanData.recordStock(data, item, 'sayim', change, before, { note: 'Malzeme bilgileri düzenlendi.' });
    }
    if (!await this.saveData(data)) return;
    this.data = data;
    this.closeAllModals();
    this.render();
    this.showToast('Malzeme kaydedildi.', 'success');
  }

  exportJSON() {
    if (!this.checkAdminPermission()) return;
    const blob = new Blob([JSON.stringify(this.loadData(), null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kovan-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async importJSON(event) {
    const input = event.target;
    const file = input.files[0];
    if (!file || !this.checkAdminPermission()) return;
    try {
      const imported = JSON.parse(await file.text());
      if (!Array.isArray(imported?.projects) || !Array.isArray(imported?.inventory) ||
          !Array.isArray(imported?.tasks) || !Array.isArray(imported?.competitions) ||
          !Array.isArray(imported?.students) ||
          (imported.stockMovements !== undefined && !Array.isArray(imported.stockMovements)) ||
          [imported.projects, imported.inventory, imported.tasks, imported.competitions, imported.students, imported.stockMovements ?? []]
            .some(list => list.some(item => !item || typeof item !== 'object' || Array.isArray(item)))) {
        this.showToast('Dosya geçerli bir Kovan yedeği değil.', 'warning');
        return;
      }
      if (!this.checkAdminPermission()) return;
      const restoringCloud = this.cloud && this.cloudSnapshot.initialized;
      if (restoringCloud && this.cloudRole !== 'owner') return;
      const prompt = restoringCloud ? 'Bu yedek ortak kayıtların yerini alacak. Stok hareketi geçmişi saklanacak. Geri yüklensin mi?'
        : this.cloud ? 'Bu yedek ortak Kovan veritabanına ilk kayıt olarak aktarılacak. Devam edilsin mi?'
          : 'Bu yedek mevcut yerel kayıtların yerini alacak. Geri yüklensin mi?';
      if (!confirm(prompt)) return;
      const data = this.cloud ? KovanData.normalize(imported) : KovanData.removeDemo(imported);
      if (restoringCloud) {
        const current = this.cloudSnapshot.data;
        data.stockMovements = [...current.stockMovements];
        const previous = new Map(current.inventory.map(item => [item.id, item]));
        const next = new Map(data.inventory.map(item => [item.id, item]));
        for (const id of new Set([...previous.keys(), ...next.keys()])) {
          const before = KovanData.stockBalance(previous.get(id));
          const item = next.get(id);
          const after = KovanData.stockBalance(item);
          if (before.total !== after.total || before.allocated !== after.allocated) {
            KovanData.recordStock(data, item ?? previous.get(id), 'geri_yukleme', null, before, {
              removed: !item, note: 'JSON yedeğinden geri yükleme'
            });
          }
        }
      }
      this.cloudImporting = Boolean(this.cloud);
      if (!await this.saveData(data)) return;
      this.data = data;
      this.render();
      this.showToast(this.cloud && !restoringCloud ? 'Kayıtlar Kovan veritabanına aktarıldı.' : 'Yedek geri yüklendi.', 'success');
    } catch {
      this.showToast('Yedek dosyası okunamadı.', 'warning');
    } finally {
      this.cloudImporting = false;
      input.value = '';
    }
  }

  // 11. FORM SUBMITS & MODAL DİNLERİ
  setupFormSubmissions() {
    // Görev Formu
    document.getElementById('form-task').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!this.checkAdminPermission()) return;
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

      if (!await this.saveData()) return;
      this.closeAllModals();
      this.render();
      this.showToast('Görev kaydedildi.', 'success');
    });
  }

  // 12. GELİŞMİŞ MODÜLLER: BOM, KÜNYE, TAKVİM, AKILLI EŞLEŞTİRME & KRONOMETRE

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

  async saveTestRun() {
    if (!this.checkAdminPermission()) return;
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

    if (!await this.saveData()) return;
    this.resetStopwatch();
    this.showToast('🏆 Saha Test Kaydı Saklandı!', 'success');
  }

  async deleteTestRun(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu saha testi kaydını silmek istediğinize emin misiniz?')) {
      this.data.testRuns = (this.data.testRuns || []).filter(r => r.id !== id);
      if (!await this.saveData()) return;
      this.render();
      this.showToast('Test kaydı silindi.', 'warning');
    }
  }

  renderTroubleshooterTab() {
    const container = document.getElementById('tab-troubleshooter');
    if (!container) return;

    const items = this.data.troubleshootList ?? [];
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

  async saveTroubleItemFromForm(e) {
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

    if (!await this.saveData()) return;
    this.closeAllModals();
    this.renderTroubleshooterTab();
  }

  async deleteTroubleItem(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu arıza rehberi kaydını silmek istediğinize emin misiniz?')) {
      this.data.troubleshootList = (this.data.troubleshootList || []).filter(i => i.id !== id);
      if (!await this.saveData()) return;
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

  async toggleWeekStatus(projectId, weekNum) {
    if (!this.checkAdminPermission()) return;
    const p = this.data.projects.find(x => x.id === projectId);
    if (p && p.weeklySchedule) {
      const item = p.weeklySchedule.find(w => w.week === weekNum);
      if (item) {
        item.done = !item.done;
        const completedWeeks = p.weeklySchedule.filter(w => w.done).length;
        p.progress = Math.round(completedWeeks / 12 * 100);
        if (!await this.saveData()) return;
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

  async updatePipelineStepStatus(projectId, stepNum, newStatus) {
    if (!this.checkAdminPermission()) return;
    const p = this.data.projects.find(x => x.id === projectId);
    if (p && p.aiFilmPipeline) {
      const step = p.aiFilmPipeline.find(s => s.step === stepNum);
      if (step) {
        step.status = newStatus;
        const completedSteps = p.aiFilmPipeline.filter(s => s.status === 'done').length;
        p.progress = completedSteps * 20;
        if (!await this.saveData()) return;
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

  async saveProjectCodeNotes(projectId) {
    if (!this.checkAdminPermission()) return;
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p) return;

    const textarea = document.getElementById('project-code-textarea');
    if (textarea) {
      p.codeNotes = textarea.value;
      if (!await this.saveData()) return;
      this.showToast('💻 Kod & Prompt Notları Saklandı!', 'success');
    }
  }

  async addProjectBOMItem(projectId) {
    if (!this.checkAdminPermission()) return;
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
      unitCost: priceEl?.value ? Number(priceEl.value) : null
    });

    if (!await this.saveData()) return;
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
    this.workspaceActiveTab = this.data.projects.find(project => project.id === projectId)?.source?.sheet === 'Kullanımda' ? 'bom' : 'overview';
    this.switchTab('project-detail');
  }

  switchWorkspaceSubTab(tabName) {
    this.workspaceActiveTab = tabName;
    const project = this.data.projects.find(p => p.id === this.currentProjectWorkspaceId);
    if (!project) return;

    const tasks = this.data.tasks.filter(t => t.projectId === project.id);
    const completedTasks = tasks.filter(t => t.status === 'done').length;
    const students = this.data.students.filter(s => project.assignedStudents && project.assignedStudents.includes(s.id));
    const bom = project.assignedComponents || [];
    const devlog = project.devlog || [];
    const weeklySteps = project.weeklySteps || [];
    const codeSnippet = project.codeSnippet || '// Kod bloğu henüz eklenmedi.';
    const codeLanguage = project.codeLanguage || '';
    const codeLink = project.codeLink || '';

    // Active subnav-tab button styling
    document.querySelectorAll('.subnav-tab').forEach(b => b.classList.remove('active'));
    const activeBtn = document.querySelector(`.subnav-tab[data-subtab="${tabName}"]`);
    if (activeBtn) activeBtn.classList.add('active');

    // Update inner content container
    const contentBox = document.getElementById('workspace-tab-content');
    if (contentBox) {
      contentBox.innerHTML = this.renderWorkspaceSubTabContent(project, tasks, completedTasks, students, bom, devlog, weeklySteps, codeSnippet, codeLanguage, codeLink);
    } else {
      this.renderProjectDetailView();
    }
  }

  renderProjectDetailView() {
    const container = document.getElementById('tab-project-detail');
    if (!container) return;

    const project = this.data.projects.find(p => p.id === this.currentProjectWorkspaceId);
    if (!project) {
      container.innerHTML = `<div class="card" style="padding: 30px; text-align: center;">Proje bulunamadı. <button class="btn btn-primary" onclick="app.switchTab('projects')">← Projelere Dön</button></div>`;
      return;
    }

    const events = KovanData.projectEvents(project, this.data.competitions);
    const tasks = this.data.tasks.filter(t => t.projectId === project.id);
    const completedTasks = tasks.filter(t => t.status === 'done').length;
    const students = this.data.students.filter(s => project.assignedStudents && project.assignedStudents.includes(s.id));
    const bom = project.assignedComponents || [];
    const devlog = project.devlog || [];
    const weeklySteps = project.weeklySteps || [];
    const codeSnippet = project.codeSnippet || '// Kod bloğu henüz eklenmedi.';
    const codeLanguage = project.codeLanguage || '';
    const codeLink = project.codeLink || '';

    if (!this.workspaceActiveTab) this.workspaceActiveTab = 'overview';

    container.innerHTML = `
      <div class="workspace-top-bar" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
        <button class="btn btn-secondary" onclick="app.switchTab('projects')">← Tüm Projelere Dön</button>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-primary admin-only" data-project-id="${this.escapeHtml(project.id)}" onclick="app.openProjectModal(this.dataset.projectId)">✏️ Projeyi Düzenle</button>
          <button class="btn btn-secondary admin-only" data-project-id="${this.escapeHtml(project.id)}"
            onclick="app.openDataReports('project', this.dataset.projectId)">Veri ve Raporlar</button>
        </div>
      </div>

      <!-- HERO BANNER -->
      <div class="workspace-hero-card atolye-sahne" data-sahne="projeler">
        <div class="workspace-hero-content" style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px;">
          <div class="workspace-hero-title-box">
            <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px; flex-wrap: wrap;">
              <span class="badge-status status-${this.escapeHtml(project.status)}">
                ${project.status === 'idea' ? '💡 Fikir' : project.status === 'design' ? '✏️ Tasarım' : project.status === 'building' ? '🛠️ Montaj' : project.status === 'coding' ? '💻 Kodlama' : project.status === 'testing' ? '🔍 Test' : project.status === 'ready' ? '🏆 Hazır!' : 'Durum belirtilmedi'}
              </span>
            </div>
            <h1 class="workspace-hero-title">${this.escapeHtml(project.title)}</h1>
            ${events.length ? `<ul class="project-event-tags" aria-label="Yarışma ve sergiler">
              ${events.map(item => `<li>${this.escapeHtml(item.title)}</li>`).join('')}
            </ul>` : ''}
            ${project.description ? `<p class="workspace-hero-description">${this.escapeHtml(project.description)}</p>` : ''}
          </div>

          <div class="workspace-hero-progress-box" style="text-align: right; background: var(--bg-card); padding: 12px 18px; border-radius: var(--radius-md); border: 1px solid var(--border-color);">
            <div style="font-size: 1.4rem; font-weight: 800; color: var(--accent-cyan);">${Number.isFinite(project.progress) ? "%" + project.progress : "—"}</div>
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
        ${this.renderWorkspaceSubTabContent(project, tasks, completedTasks, students, bom, devlog, weeklySteps, codeSnippet, codeLanguage, codeLink)}
      </div>
    `;
  }

  renderWorkspaceSubTabContent(project, tasks, completedTasks, students, bom, devlog, weeklySteps, codeSnippet, codeLanguage, codeLink) {
    const tab = this.workspaceActiveTab;

    if (tab === 'code') {
      return `
        <div class="card">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
            <div>
              <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 4px;">💻 Proje Yazılım & Versiyon Kodları</h3>
              ${codeLanguage ? `<span class="badge-status btn-secondary" style="font-weight: 700;">📂 ${this.escapeHtml(codeLanguage)}</span>` : ''}
            </div>
            <div style="display: flex; gap: 8px;">
              ${codeLink ? `<a href="${codeLink}" target="_blank" class="btn btn-sm btn-secondary">🔗 GitHub / Repo</a>` : ''}
              <button class="btn btn-sm btn-primary admin-only" onclick="app.openEditCodeModal('${project.id}')">✏️ Kodları Düzenle (Yönetici)</button>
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
      return `<div class="card">
        <div class="section-toolbar">
          <h3>Proje Malzemeleri</h3>
          <button type="button" class="btn btn-secondary admin-only" data-project-id="${this.escapeHtml(project.id)}"
            onclick="app.openCabinet('allocations', this.dataset.projectId)">Malzeme Dolabında yönet</button>
        </div>
        <ul class="material-kit-list">${bom.map(part => `<li>${this.escapeHtml(part.name)} · ${this.escapeHtml(part.qty)} adet${this.sourceCheckLabel(part.source)}</li>`).join('') || '<li>Henüz malzeme kaydı yok.</li>'}</ul>
      </div>`;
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

  async saveCodeFromModal(e) {
    if (!this.checkAdminPermission()) return;
    if (e) e.preventDefault();
    const p = this.data.projects.find(x => x.id === this.currentEditProjectId);
    if (!p) return;
    p.codeLanguage = document.getElementById('code-language').value;
    p.codeLink = document.getElementById('code-link').value;
    p.codeSnippet = document.getElementById('code-snippet').value;
    if (!await this.saveData()) return;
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

  async saveDevLogFromModal(e) {
    if (!this.checkAdminPermission()) return;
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

    if (!await this.saveData()) return;
    this.closeAllModals();
    this.renderProjectDetailView();
    this.showToast('Gelişim günlüğü güncellendi!', 'success');
  }

  async deleteDevLogEntry(projectId, idx) {
    if (!this.checkAdminPermission()) return;
    const p = this.data.projects.find(x => x.id === projectId);
    if (!p || !p.devlog) return;
    p.devlog.splice(idx, 1);
    if (!await this.saveData()) return;
    this.renderProjectDetailView();
    this.showToast('Günlük kaydı silindi.', 'info');
  }

  renderBOMStockLinks(project, part, index) {
    const items = KovanData.componentInventories(this.data.inventory, part);
    if (items.length) {
      return items.map(item => `
        <button class="btn btn-sm btn-secondary" data-inventory-id="${this.escapeHtml(item.id)}"
          onclick="app.showInventoryUsageDetails(this.dataset.inventoryId)">
          ${this.escapeHtml(item.name)}${item.model ? ' · ' + this.escapeHtml(item.model) : ''}
          (${KovanData.remaining(item) ?? 'Adet belirtilmemiş'}${KovanData.remaining(item) === null ? '' : ' kalan'})
        </button>
      `).join(' ');
    }
    const stockStatus = part.inventoryIds?.length || part.inventoryId
      ? 'Envanter kaydı bulunamadı.'
      : 'Envanter eşleştirmesi bekliyor.';
    return `
      <span>${stockStatus}</span>
      <button type="button" class="btn btn-sm btn-secondary admin-only"
        data-project-id="${this.escapeHtml(project.id)}"
        onclick="app.openAddBOMModal(this.dataset.projectId, ${index})">Envantere bağla</button>
    `;
  }

  openAddBOMModal(projectId, componentIndex = null) {
    if (!this.checkAdminPermission()) return;
    const project = this.data.projects.find(item => item.id === projectId);
    const part = project?.assignedComponents?.[componentIndex];
    if (!project || (componentIndex !== null && !part)) return;
    this.currentEditProjectId = projectId;
    this.editBOMLinkIndex = componentIndex;
    this.editBOMLinkSignature = part ? JSON.stringify(part) : null;

    const select = document.getElementById('bom-select-inventory');
    select.replaceChildren(new Option('Envanter kaydı seçin', ''));
    for (const item of this.data.inventory) {
      const remaining = KovanData.remaining(item);
      const option = new Option(`${item.name}${item.model ? ' · ' + item.model : ''} (${remaining ?? 'Adet belirtilmemiş'})`, item.id);
      option.disabled = remaining === null ? !part : remaining < (part?.qty ?? 1);
      select.add(option);
    }
    const name = document.getElementById('bom-item-name');
    name.value = part?.name ?? '';
    name.readOnly = true;
    const quantity = document.getElementById('bom-item-qty');
    quantity.removeAttribute('max');
    quantity.value = part?.qty ?? 1;
    quantity.readOnly = !!part;
    document.getElementById('modal-bom-title').textContent = part ? 'Mevcut malzemeyi envantere bağla' : 'Malzeme Listesine Ekle';
    document.getElementById('bom-save').textContent = part ? 'Bağla ve kullanımı kaydet' : 'Ekle ve stoktan düş';
    document.getElementById('modal-edit-bom').classList.add('active');
  }

  onBOMInventorySelectChange(select) {
    if (this.editBOMLinkIndex !== null) return;
    const item = this.data.inventory.find(entry => entry.id === select.value);
    document.getElementById('bom-item-name').value = item?.name ?? '';
    const quantity = document.getElementById('bom-item-qty');
    if (item) quantity.max = KovanData.remaining(item);
    else quantity.removeAttribute('max');
  }

  async saveBOMFromModal(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission()) return;
    const data = this.loadData();
    const project = data.projects.find(entry => entry.id === this.currentEditProjectId);
    if (!project) return;

    const inventoryId = document.getElementById('bom-select-inventory').value;
    const name = document.getElementById('bom-item-name').value.trim();
    const qty = document.getElementById('bom-item-qty').valueAsNumber;
    const part = project.assignedComponents?.[this.editBOMLinkIndex];
    const linked = Number.isInteger(this.editBOMLinkIndex);
    if (linked && JSON.stringify(part) !== this.editBOMLinkSignature) {
      this.showToast('Projenin malzeme kaydı değişti. İşlemi yeniden açın.', 'warning');
      return;
    }
    const saved = linked
      ? KovanData.linkRecordedComponent(data.inventory, part, [inventoryId], data, project)
      : KovanData.addComponent(data.inventory, project, inventoryId, name, qty, data);
    if (!saved) {
      this.showToast('Malzeme miktarını ve kalan stoku kontrol edin.', 'warning');
      return;
    }

    if (!await this.saveData(data)) return;
    this.data = data;
    this.closeAllModals();
    this.render();
    this.showToast(linked ? 'Malzeme envantere bağlandı.' : 'Malzeme eklendi.', 'success');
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

  async saveWeekStepFromModal(e) {
    if (!this.checkAdminPermission()) return;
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

    if (!await this.saveData()) return;
    this.closeAllModals();
    this.renderProjectDetailView();
    this.showToast('Haftalık süreç güncellendi!', 'success');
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

  openDataReports(kind = 'project', projectId = '') {
    this.reportKind = kind;
    this.reportProjectId = projectId;
    this.switchTab('datamanager');
  }

  renderDataManagerTab() {
    const container = document.getElementById('tab-datamanager');
    const kind = this.reportKind ?? 'project';
    const canImport = !this.cloud || !this.cloudSnapshot.initialized || this.cloudRole === 'owner';
    container.innerHTML = `
      <header class="atolye-sahne" data-sahne="raporlar"><h1>Veri ve Raporlar</h1></header>
      <div class="report-layout">
        <div class="card">
          <h2>JSON yedekleme</h2>
          <div class="inline-actions">
            ${!this.cloud || this.cloudSnapshot.initialized ? '<button type="button" class="btn btn-primary" onclick="app.exportJSON()">Yedeği indir</button>' : ''}
            ${canImport ? `<button type="button" class="btn btn-secondary" onclick="document.getElementById('backup-file').click()">${this.cloud && !this.cloudSnapshot.initialized ? 'İlk yedeği buluta aktar' : 'Yedeği geri yükle'}</button>
            <input type="file" id="backup-file" accept=".json,application/json" hidden onchange="app.importJSON(event)">` : ''}
          </div>
          ${this.cloud ? '' : `<details class="report-maintenance">
            <summary>Veri bakımı</summary>
            <div class="inline-actions">
              <button type="button" class="btn btn-danger" onclick="app.clearData()">Yerel verileri temizle</button>
            </div>
          </details>`}
        </div>
        <div class="card">
          <h2>Raporlar</h2>
          <div class="section-toolbar">
            <label>Rapor türü
              <select class="form-control" id="report-kind">
                <option value="project">Proje raporu</option>
                <option value="inventory">Envanter</option>
                <option value="purchases">Satın alma listesi</option>
                <option value="bag">Yarışma çantası</option>
                <option value="movements">Stok hareketleri</option>
              </select>
            </label>
            <label id="report-project-field">Proje
              <select class="form-control" id="report-project">
                ${this.data.projects.map(project => `<option value="${this.escapeHtml(project.id)}">${this.escapeHtml(project.title)}</option>`).join('')}
              </select>
            </label>
            <button type="button" class="btn btn-primary" id="print-report" onclick="app.printCurrentReport()">Yazdır / PDF</button>
          </div>
          <div id="report-preview" class="report-preview" aria-live="polite"></div>
        </div>
      </div>`;
    const kindSelect = document.getElementById('report-kind');
    kindSelect.value = kind;
    const projectSelect = document.getElementById('report-project');
    const project = this.data.projects.find(item => item.id === this.reportProjectId) ?? this.data.projects[0];
    projectSelect.value = project?.id ?? '';
    kindSelect.addEventListener('change', () => this.updateReportPreview());
    projectSelect.addEventListener('change', () => this.updateReportPreview());
    this.updateReportPreview();
  }

  updateReportPreview() {
    this.reportKind = document.getElementById('report-kind').value;
    this.reportProjectId = document.getElementById('report-project').value;
    document.getElementById('report-project-field').hidden = this.reportKind !== 'project';
    const report = KovanReports.render(this.data, this.reportKind, this.reportProjectId);
    document.getElementById('report-preview').innerHTML = report
      ? `<h3>${this.escapeHtml(report.title)}</h3>${report.body}`
      : '<p>Rapor oluşturmak için bir proje ekleyin.</p>';
    document.getElementById('print-report').disabled = !report;
  }

  printCurrentReport() {
    if (!this.checkAdminPermission()) return;
    const report = KovanReports.render(this.loadData(), this.reportKind, this.reportProjectId);
    if (report && !KovanReports.print(report, localStorage.getItem('kovan_workshop_name'))) {
      this.showToast('Yazdırma penceresi açılamadı. Tarayıcıda açılır pencereye izin verin.', 'warning');
    }
  }


  // 18. 📝 İHTİYAÇ & SATIN ALMA LİSTESİ MODÜLÜ (ADMIN ONLY)
  renderPurchaseListTab() {
    const container = document.getElementById('tab-purchaselist');
    if (!container) return;

    const items = this.data.purchaseList ?? [];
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
        <div class="section-title">Satın Alma Listesi <span>(${filteredItems.length}/${items.length} Kalem)</span></div>
        <div class="filter-bar">
          <button class="btn btn-primary admin-only" onclick="app.openPurchaseModal()">+ Yeni İhtiyaç Ekle</button>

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

  async savePurchaseItemFromForm(e) {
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

    if (!await this.saveData()) return;
    this.closeAllModals();
    this.renderPurchaseListTab();
  }

  async deletePurchaseItem(id) {
    if (!this.checkAdminPermission()) return;
    if (confirm('Bu ihtiyaç kalemini silmek istediğinize emin misiniz?')) {
      this.data.purchaseList = this.data.purchaseList.filter(i => i.id !== id);
      if (!await this.saveData()) return;
      this.renderPurchaseListTab();
      this.showToast('İhtiyaç kalemi silindi.', 'warning');
    }
  }

  async markPurchaseItemBought(id) {
    if (!this.checkAdminPermission()) return;
    const data = this.loadData();
    const item = data.purchaseList.find(i => i.id === id);
    if (!item || item.bought || !Number.isSafeInteger(item.qty) || item.qty < 1) return;

    const matches = data.inventory.filter(inv => inv.name.toLocaleLowerCase('tr-TR') === item.name.toLocaleLowerCase('tr-TR'));
    const invItem = matches[0];
    if (matches.length > 1 || (invItem && KovanData.remaining(invItem) === null)) {
      this.showToast('Satın almayı kaydetmeden önce envanterdeki malzeme kaydını ve adedini doğrulayın.', 'warning');
      return;
    }

    if (invItem) {
      if (!KovanData.changeStock(data, invItem, 'satinalma', item.qty, 'Satın alma listesinden')) return;
    } else {
      const newItem = {
        id: 'inv-' + Date.now(), name: item.name, category: item.category, unit: 'Adet',
        totalStock: item.qty, usedStock: 0, location: '', assignedProjects: []
      };
      data.inventory.unshift(newItem);
      KovanData.recordStock(data, newItem, 'satinalma', item.qty, KovanData.stockBalance(), { note: 'Satın alma listesinden' });
    }
    item.bought = true;

    if (!await this.saveData(data)) return;
    this.data = data;
    this.renderPurchaseListTab();
    this.showToast('Satın alma envantere işlendi.', 'success');
  }

  // 17. ⚙️ SİSTEM AYARLARI
  renderSettings() {
    const container = document.getElementById('tab-settings');
    if (!container) return;

    const notifs = this.generateRealNotifications();
    const unreadCount = this.notificationsRead ? 0 : notifs.length;

    container.innerHTML = `
      <header class="atolye-sahne" data-sahne="ayarlar"><h1>Sistem Ayarları</h1></header>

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
              <div style="background: var(--bg-card-inner); padding: 12px 16px; border-radius: var(--radius-md); border: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center; opacity: ${this.notificationsRead ? '0.75' : '1'}; flex-wrap: wrap; gap: 8px;">
                <div style="display: flex; align-items: center; gap: 12px;">
                  <span style="font-size: 1.3rem;">${n.icon || '🔔'}</span>
                  <div>
                    <div style="font-weight: 700; color: var(--text-main); font-size: 0.92rem;">${this.escapeHtml(n.title)}</div>
                    <div style="font-size: 0.82rem; color: var(--text-muted);">${this.escapeHtml(n.desc)}</div>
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

        ${this.cloud ? this.renderCloudAccount() : `<section class="card">
          <h2>Atölye bilgileri</h2>
          <form class="section-toolbar" onsubmit="app.saveWorkshopName(event)">
            <label for="atolye-adi">Raporlarda görünen atölye adı
              <input class="form-control" id="atolye-adi" name="workshopName" type="text" maxlength="120" required
                value="${this.escapeHtml(localStorage.getItem('kovan_workshop_name') || 'Robotik ve Kodlama Atölyesi')}">
            </label>
            <button type="submit" class="btn btn-primary">Kaydet</button>
          </form>
        </section>
        <div class="card" style="width: 100%; border: 1px solid var(--border-color); background: var(--bg-card); padding: 20px; border-radius: var(--radius-lg);">
          <h3 style="font-size: 1.15rem; font-weight: 800; color: var(--text-main); margin-bottom: 6px;">🔑 Yönetici Erişimi & PIN Güvenliği</h3>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 16px;">Bu tarayıcıdaki yönetici PIN’ini güncelleyebilirsin.</p>
          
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
              <label for="new-admin-pin" style="font-size: 0.76rem; font-weight: 700; color: var(--text-muted);">Yeni yönetici PIN’i</label>
              <div style="display: flex; gap: 8px;">
                <input type="password" class="form-control" id="new-admin-pin" autocomplete="new-password" style="flex: 1;">
                <button class="btn btn-primary" onclick="app.updateAdminPin()">💾 PIN Güncelle</button>
              </div>
            </div>
          </div>
        </div>`}


      </div>
    `;
  }

  saveWorkshopName(event) {
    event.preventDefault();
    if (this.cloud || !this.checkAdminPermission()) return;
    const input = event.currentTarget.elements.workshopName;
    const name = input.value.trim();
    if (!name) {
      this.showToast('Atölye adını yazın.', 'warning');
      return;
    }
    localStorage.setItem('kovan_workshop_name', name);
    input.value = name;
    this.showToast('Atölye adı kaydedildi.', 'success');
  }

  renderCloudAccount() {
    const roleNames = { owner: 'Sahip', admin: 'Yönetici', viewer: 'Ekip üyesi' };
    const role = roleNames[this.cloudRole] ?? 'Ziyaretçi';
    return `<section class="card">
      <h2>Google hesabı</h2>
      <div class="inline-actions">
        <span>${this.escapeHtml(this.cloudUser?.email ?? role)}${this.cloudUser ? ` · ${role}` : ''}</span>
        <button type="button" class="btn btn-primary" onclick="app.handleAdminMenuAction()">
          ${this.cloudRole ? 'Oturumu kapat' : 'Google hesabı'}
        </button>
      </div>
      ${this.cloudRole === 'owner' ? `
        <details>
          <summary>Ekip erişimi</summary>
          <form class="inline-actions" onsubmit="app.saveCloudMember(event)">
            <label>Google hesabı <input class="form-control" name="email" type="email" required></label>
            <label>Rol <select class="form-control" name="role">
              <option value="viewer">Ekip üyesi</option>
              <option value="admin">Yönetici</option>
            </select></label>
            <button type="submit" class="btn btn-primary">Erişim ver</button>
          </form>
          <button type="button" class="btn btn-secondary" onclick="app.refreshCloudMembers()">Erişim listesini göster</button>
          <div id="cloud-members" aria-live="polite"></div>
        </details>
        <details>
          <summary>Öğrenci başvuruları</summary>
          <button type="button" class="btn btn-secondary" onclick="app.refreshCloudStudentRegistrations()">Bekleyen başvuruları göster</button>
          <div id="cloud-student-registrations" aria-live="polite"></div>
        </details>` : ''}
    </section>`;
  }

  async refreshCloudMembers() {
    if (this.cloudRole !== 'owner') return;
    const user = this.cloudUser;
    try {
      const members = await this.cloud.listMembers();
      const container = document.getElementById('cloud-members');
      if (!container || this.cloudUser !== user || this.cloudRole !== 'owner') return;
      const names = { owner: 'Sahip', admin: 'Yönetici', viewer: 'Ekip üyesi' };
      container.innerHTML = members.map(({ email, role }) => `<div class="compact-row">
        <span>${this.escapeHtml(email)} · ${this.escapeHtml(names[role] ?? 'Bilinmeyen rol')}</span>
        ${role === 'owner' ? '' : `<button type="button" class="btn btn-danger" data-email="${this.escapeHtml(email)}"
          onclick="app.removeCloudMember(this.dataset.email)">Erişimi kaldır</button>`}
      </div>`).join('') || '<p>Erişim kaydı yok.</p>';
    } catch {
      this.showToast('Erişim listesi yüklenemedi.', 'warning');
    }
  }

  async refreshCloudStudentRegistrations() {
    if (this.cloudRole !== 'owner') return;
    const user = this.cloudUser;
    const container = document.getElementById('cloud-student-registrations');
    if (!container) return;
    container.textContent = 'Öğrenci başvuruları yükleniyor…';
    try {
      const registrations = await this.cloud.listStudentRegistrations();
      if (this.cloudUser !== user || this.cloudRole !== 'owner') return;
      container.innerHTML = registrations.map(({ uid, email, fullName, classSection, noticeVersion }) => `<div class="compact-row" data-uid="${this.escapeHtml(uid)}">
        <div>
          ${noticeVersion ? `<strong>${this.escapeHtml(fullName)} · ${this.escapeHtml(classSection)}</strong>` : '<strong>Form bekleniyor</strong>'}
          <p>${this.escapeHtml(email)}</p>
        </div>
        <div class="inline-actions">
          ${noticeVersion ? '<button type="button" class="btn btn-primary" onclick="app.reviewCloudStudent(this, true)">Onayla</button>' : ''}
          <button type="button" class="btn btn-danger" onclick="app.reviewCloudStudent(this, false)">Reddet</button>
        </div>
      </div>`).join('') || '<p>Bekleyen öğrenci başvurusu yok.</p>';
    } catch {
      container.textContent = 'Öğrenci başvuruları yüklenemedi. Yeniden dene.';
    }
  }

  async reviewCloudStudent(button, approved) {
    if (this.cloudRole !== 'owner' || button.disabled) return;
    if (!approved && !confirm('Bu başvuru reddedilecek ve form kaydı silinecek. Devam edilsin mi?')) return;
    const row = button.closest('.compact-row');
    const buttons = row.querySelectorAll('button');
    buttons.forEach(control => { control.disabled = true; });
    const user = this.cloudUser;
    try {
      const reviewed = await this.cloud.reviewStudentRegistration(row.dataset.uid, approved);
      if (this.cloudUser !== user || this.cloudRole !== 'owner') return;
      if (reviewed) this.showToast(approved ? 'Öğrenciye ekip erişimi verildi.' : 'Başvuru reddedildi ve form kaydı silindi.', 'success');
      await this.refreshCloudStudentRegistrations();
      if (approved && document.getElementById('cloud-members')?.hasChildNodes()) void this.refreshCloudMembers();
    } catch {
      if (this.cloudUser === user && this.cloudRole === 'owner') this.showToast('Başvuru sonuçlandırılamadı. Yeniden dene.', 'warning');
    } finally {
      buttons.forEach(control => { control.disabled = false; });
    }
  }

  async saveCloudMember(event) {
    event.preventDefault();
    if (this.cloudRole !== 'owner') return;
    const form = event.currentTarget;
    const values = new FormData(form);
    try {
      await this.cloud.setMember(values.get('email').trim(), values.get('role'));
      form.reset();
      await this.refreshCloudMembers();
      this.showToast('Ekip erişimi kaydedildi.', 'success');
    } catch {
      this.showToast('Erişim kaydedilemedi. Hesap adresini ve yetkini kontrol et.', 'warning');
    }
  }

  async removeCloudMember(email) {
    if (this.cloudRole !== 'owner' || !confirm('Bu hesabın Kovan erişimi kaldırılsın mı?')) return;
    try {
      await this.cloud.setMember(email, null);
      await this.refreshCloudMembers();
      this.showToast('Erişim kaldırıldı.', 'success');
    } catch {
      this.showToast('Erişim kaldırılamadı.', 'warning');
    }
  }

  updateAdminPin() {
    if (this.cloud) return;
    if (!this.checkAdminPermission()) return;
    const newPin = document.getElementById('new-admin-pin')?.value.trim();
    if (!newPin || newPin.length < 4) {
      this.showToast('En az dört karakterli bir PIN yazın.', 'warning');
      return;
    }
    localStorage.setItem(this.ADMIN_PIN_KEY, newPin);
    this.showToast('Yönetici PIN kodu güncellendi!', 'success');
  }

  async awardStudentBadge(studentId, badgeName) {
    if (!this.checkAdminPermission()) return;
    const s = this.data.students.find(x => x.id === studentId);
    if (!s) return;
    if (!s.badges) s.badges = [];
    if (!s.badges.includes(badgeName)) {
      s.badges.push(badgeName);
      if (!await this.saveData()) return;
      this.render();
      this.showToast(`🏆 ${s.fullName} öğrencisine "${badgeName}" rozeti verildi!`, 'success');
    }
  }

  async removeStudentBadge(studentId, badgeName) {
    if (!this.checkAdminPermission()) return;
    const s = this.data.students.find(x => x.id === studentId);
    if (!s || !s.badges) return;
    s.badges = s.badges.filter(b => b !== badgeName);
    if (!await this.saveData()) return;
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
  const location = window.location;
  const query = new URLSearchParams(location.search);
  if (app.cloud) {
    if (location.hash === '#yonetici') app.switchTab('settings');
    else app.switchTab('calendar');
    if (location.hash === '#proje') app.cloudProjectLink = query.get('proje');
    if (location.hash === '#veri-ve-raporlar') {
      app.pendingAdminTab = 'datamanager';
      app.reportProjectId = query.get('proje');
    }
    if (location.hash === '#malzeme-dolabi') {
      app.pendingAdminTab = 'cabinet';
      app.cabinetProjectId = query.get('proje');
      app.cabinetView = app.cabinetProjectId ? 'allocations' : 'inventory';
    }
    return;
  }
  if (location.hash === '#veri-ve-raporlar') app.openDataReports('project', query.get('proje'));
  if (location.hash === '#malzeme-dolabi') app.openCabinet(query.has('proje') ? 'allocations' : 'inventory', query.get('proje'));
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
