/**
 * Kovan Yönetim Paneli Mantığı (Admin Core Controller)
 * İlk kurulum, yerel oturum ve atölye ayarları
 */

const ADMIN_PIN_KEY = 'kovan_admin_pin';
const ATOLYE_PIN_KEY = 'atolye_pro_admin_pin';
const THEME_KEY = 'atolye_pro_theme';
const AUTH_SESSION_KEY = 'kovan_admin_auth';

document.addEventListener('DOMContentLoaded', () => {
    if (window.KovanFirebaseConfig) return;
    initAuthFlow();
    initTabs();
    initThemeSettings();
    initSecuritySettings();
});

// ==========================================
// 1. İLK KURULUM & ŞİFRE YÖNETİMİ (AUTH FLOW)
// ==========================================
function getStoredPin() {
    return localStorage.getItem(ADMIN_PIN_KEY) || localStorage.getItem(ATOLYE_PIN_KEY) || null;
}

function initAuthFlow() {
    const boxSetup = document.getElementById('box-setup');
    const boxLogin = document.getElementById('box-login');
    const loginScreen = document.getElementById('login-screen');
    const adminDashboard = document.getElementById('admin-dashboard');

    const btnSetupSave = document.getElementById('btn-setup-save');
    const btnLogin = document.getElementById('btn-login');
    const btnLogout = document.getElementById('btn-logout');

    const setupPin1 = document.getElementById('setup-pin-1');
    const setupPin2 = document.getElementById('setup-pin-2');
    const pinInput = document.getElementById('pin-input');
    const setupError = document.getElementById('setup-error');
    const loginError = document.getElementById('login-error');

    const storedPin = getStoredPin();

    // Oturum daha önceden açılmış mı kontrolü
    if (sessionStorage.getItem(AUTH_SESSION_KEY) === 'true') {
        if (loginScreen) loginScreen.style.display = 'none';
        if (adminDashboard) adminDashboard.style.display = 'flex';
    } else if (!storedPin) {
        if (boxSetup) boxSetup.style.display = 'block';
        if (boxLogin) boxLogin.style.display = 'none';
        if (setupPin1) setupPin1.focus();
    } else {
        // Şifre önceden oluşturulmuşsa: NORMAL GİRİŞ MODU
        if (boxSetup) boxSetup.style.display = 'none';
        if (boxLogin) boxLogin.style.display = 'block';
        if (pinInput) pinInput.focus();
    }

    // İlk Kurulum Şifre Kaydetme
    if (btnSetupSave) {
        btnSetupSave.addEventListener('click', handleSetupSave);
    }
    if (setupPin2) {
        setupPin2.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleSetupSave();
        });
    }

    function handleSetupSave() {
        const p1 = setupPin1 ? setupPin1.value.trim() : '';
        const p2 = setupPin2 ? setupPin2.value.trim() : '';

        if (p1.length < 4) {
            if (setupError) setupError.textContent = 'Şifreniz en az 4 karakter uzunluğunda olmalıdır!';
            return;
        }
        if (p1 !== p2) {
            if (setupError) setupError.textContent = 'Girdiğiniz iki şifre birbiriyle eşleşmiyor!';
            return;
        }

        // Şifreyi kaydet
        localStorage.setItem(ADMIN_PIN_KEY, p1);
        localStorage.setItem(ATOLYE_PIN_KEY, p1);
        sessionStorage.setItem(AUTH_SESSION_KEY, 'true');
        sessionStorage.setItem('atolye_pro_is_admin', 'true');

        if (setupError) setupError.textContent = '';
        if (loginScreen) loginScreen.style.display = 'none';
        if (adminDashboard) adminDashboard.style.display = 'flex';

        showToast('Yönetici şifreniz başarıyla kaydedildi ve sisteme giriş yapıldı! 🚀');
    }

    // Normal Giriş Yapma
    if (btnLogin) {
        btnLogin.addEventListener('click', handleLogin);
    }
    if (pinInput) {
        pinInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleLogin();
        });
    }

    function handleLogin() {
        const enteredVal = pinInput ? pinInput.value.trim() : '';
        const currentPin = getStoredPin();

        if (!enteredVal) {
            if (loginError) loginError.textContent = 'Lütfen yönetici şifrenizi girin!';
            return;
        }

        if (enteredVal === currentPin) {
            sessionStorage.setItem(AUTH_SESSION_KEY, 'true');
            sessionStorage.setItem('atolye_pro_is_admin', 'true');

            if (loginError) loginError.textContent = '';
            if (pinInput) pinInput.value = '';
            if (loginScreen) loginScreen.style.display = 'none';
            if (adminDashboard) adminDashboard.style.display = 'flex';

            showToast('Yönetici girişi başarılı. Hoş geldiniz!');
        } else {
            if (loginError) loginError.textContent = 'Hatalı şifre! Lütfen tekrar deneyin.';
        }
    }

    // Çıkış Yap Butonu
    if (btnLogout) {
        btnLogout.addEventListener('click', () => {
            sessionStorage.removeItem(AUTH_SESSION_KEY);
            sessionStorage.removeItem('atolye_pro_is_admin');

            if (adminDashboard) adminDashboard.style.display = 'none';
            if (loginScreen) loginScreen.style.display = 'flex';

            // Şifre durumuna göre kutuyu aç
            const activePin = getStoredPin();
            if (!activePin) {
                if (boxSetup) boxSetup.style.display = 'block';
                if (boxLogin) boxLogin.style.display = 'none';
            } else {
                if (boxSetup) boxSetup.style.display = 'none';
                if (boxLogin) boxLogin.style.display = 'block';
                if (pinInput) pinInput.value = '';
            }
            if (loginError) loginError.textContent = '';
            if (setupError) setupError.textContent = '';
            showToast('Oturum kapatıldı.');
        });
    }
}

// ==========================================
// 2. SEKME (TABS) MANTIĞI
// ==========================================
function initTabs() {
    const navItems = document.querySelectorAll('.nav-item[data-target]');
    const tabPanes = document.querySelectorAll('.tab-pane');
    const titleEl = document.getElementById('active-tab-title');

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            navItems.forEach(n => n.classList.remove('active'));
            tabPanes.forEach(t => t.classList.remove('active'));

            item.classList.add('active');
            const target = item.getAttribute('data-target');
            const targetPane = document.getElementById(target);
            if (targetPane) {
                targetPane.classList.add('active');
            }

            if (titleEl) {
                titleEl.textContent = item.textContent.replace(/^[^\w\sğüşıöçĞÜŞİÖÇ]+/, '').trim();
            }

        });
    });
}

// ==========================================
// 3. TEMA VE SİSTEM AYARLARI
// ==========================================
function initThemeSettings() {
    const currentTheme = localStorage.getItem(THEME_KEY) || 'light';
    document.documentElement.setAttribute('data-theme', currentTheme);

    const themeSelect = document.getElementById('inp-theme');
    if (themeSelect) {
        themeSelect.value = currentTheme;
        themeSelect.addEventListener('change', (e) => {
            const newTheme = e.target.value;
            localStorage.setItem(THEME_KEY, newTheme);
            document.documentElement.setAttribute('data-theme', newTheme);
            showToast(`Tema değiştirildi: ${newTheme === 'dark' ? 'Koyu' : 'Açık'}`);
        });
    }

    const workshopInput = document.getElementById('inp-workshop-name');
    if (workshopInput) {
        workshopInput.value = localStorage.getItem('kovan_workshop_name') || 'Robotik & Kodlama Atölyesi';
    }

    const btnSave = document.getElementById('btn-save-json');
    if (btnSave) {
        btnSave.addEventListener('click', () => {
            if (workshopInput) {
                localStorage.setItem('kovan_workshop_name', workshopInput.value.trim());
            }
            showToast('Ayarlar başarıyla kaydedildi!');
        });
    }
}

// ==========================================
// 4. GÜVENLİK AYARLARI (ŞİFRE GÜNCELLEME)
// ==========================================
function initSecuritySettings() {
    const btnUpdatePin = document.getElementById('btn-update-pin');
    if (!btnUpdatePin) return;

    btnUpdatePin.addEventListener('click', () => {
        const currPinInput = document.getElementById('inp-curr-pin');
        const newPinInput = document.getElementById('inp-new-pin');
        const newPinConfirmInput = document.getElementById('inp-new-pin-confirm');

        const currVal = currPinInput ? currPinInput.value.trim() : '';
        const newVal = newPinInput ? newPinInput.value.trim() : '';
        const confirmVal = newPinConfirmInput ? newPinConfirmInput.value.trim() : '';

        const activePin = getStoredPin();

        if (currVal !== activePin) {
            alert('Mevcut şifrenizi hatalı girdiniz!');
            return;
        }

        if (newVal.length < 4) {
            alert('Yeni şifreniz en az 4 karakter olmalıdır!');
            return;
        }

        if (newVal !== confirmVal) {
            alert('Yeni şifreler birbiriyle eşleşmiyor!');
            return;
        }

        localStorage.setItem(ADMIN_PIN_KEY, newVal);
        localStorage.setItem(ATOLYE_PIN_KEY, newVal);

        if (currPinInput) currPinInput.value = '';
        if (newPinInput) newPinInput.value = '';
        if (newPinConfirmInput) newPinConfirmInput.value = '';

        showToast('Yönetici şifreniz başarıyla güncellendi!');
    });
}

// ==========================================
// 6. YARDIMCI TOAST BİLDİRİM FONKSİYONU
// ==========================================
function showToast(message) {
    const toast = document.getElementById('admin-toast');
    if (!toast) return;

    toast.textContent = message;
    toast.style.display = 'block';

    setTimeout(() => {
        toast.style.display = 'none';
    }, 3500);
}
