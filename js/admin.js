/**
 * Kovan Yönetim Paneli Mantığı (Admin Core Controller)
 * İlk Kurulum Şifre Belirleme, Doğrulama, Yerel Veri Yönetimi & JSON İçe/Dışa Aktarma
 */

const STORAGE_KEY = 'atolye_pro_store_v9';
const ADMIN_PIN_KEY = 'kovan_admin_pin';
const ATOLYE_PIN_KEY = 'atolye_pro_admin_pin';
const THEME_KEY = 'atolye_pro_theme';
const AUTH_SESSION_KEY = 'kovan_admin_auth';

document.addEventListener('DOMContentLoaded', () => {
    initAuthFlow();
    initTabs();
    initThemeSettings();
    initDataManagement();
    initBagChecklist();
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
        updateStats();
        return;
    }

    // Şifre henüz belirlenmemişse: İLK KURULUM MODU
    if (!storedPin) {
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
        updateStats();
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
            updateStats();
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

            if (target === 'tab-yedekleme') {
                updateStats();
            } else if (target === 'tab-cantahazirlik') {
                renderBagChecklist();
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
// 4. VERİ YÖNETİMİ (JSON DIŞA/İÇE AKTAR & SIFIRLA)
// ==========================================
function getLocalData() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
        try {
            return JSON.parse(raw);
        } catch (e) {
            console.error('JSON okuma hatası:', e);
        }
    }
    return {
        competitions: [],
        projects: [],
        tasks: [],
        inventory: [],
        students: [],
        purchaseList: [],
        troubleshootList: [],
        testRuns: []
    };
}

function setLocalData(dataObj) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(dataObj));
        updateStats();
        return true;
    } catch (e) {
        alert('Veritabanı kaydedilirken depolama kotası hatası oluştu!');
        return false;
    }
}

function updateStats() {
    const data = getLocalData();
    const rawStr = JSON.stringify(data);
    const sizeKb = (rawStr.length / 1024).toFixed(1);

    const pEl = document.getElementById('stat-projects');
    const tEl = document.getElementById('stat-tasks');
    const cEl = document.getElementById('stat-comps');
    const iEl = document.getElementById('stat-inventory');
    const sEl = document.getElementById('stat-students');
    const szEl = document.getElementById('stat-size');

    if (pEl) pEl.textContent = (data.projects || []).length;
    if (tEl) tEl.textContent = (data.tasks || []).length;
    if (cEl) cEl.textContent = (data.competitions || []).length;
    if (iEl) iEl.textContent = (data.inventory || []).length;
    if (sEl) sEl.textContent = (data.students || []).length;
    if (szEl) szEl.textContent = `${sizeKb} KB`;
}

function initDataManagement() {
    // 1. JSON Dışa Aktar (Download)
    const btnExport = document.getElementById('btn-export-json');
    if (btnExport) {
        btnExport.addEventListener('click', () => {
            const data = getLocalData();
            const jsonString = JSON.stringify(data, null, 2);
            const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            
            const dateStr = new Date().toISOString().slice(0, 10);
            const a = document.createElement('a');
            a.href = url;
            a.download = `kovan-yedek-${dateStr}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            showToast('Yedek JSON dosyası başarıyla indirildi.');
        });
    }

    // 2. JSON İçe Aktar (Import File)
    const fileInput = document.getElementById('admin-file-import');
    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const parsed = JSON.parse(event.target.result);
                    if (parsed && (parsed.projects || parsed.competitions || parsed.inventory)) {
                        setLocalData(parsed);
                        showToast('Yedek verileri başarıyla yüklendi!');
                        fileInput.value = '';
                    } else {
                        alert('Geçersiz yedek dosyası! Kovan veri yapısına uygun bir JSON dosyası seçiniz.');
                    }
                } catch (err) {
                    alert('Dosya okunamadı veya bozuk JSON formatı!');
                }
            };
            reader.readAsText(file);
        });
    }

    // 3. Örnek Veri Setini Yükle (ornek.json veya INITIAL_DEMO_DATA)
    const btnLoadDemo = document.getElementById('btn-load-demo');
    if (btnLoadDemo) {
        btnLoadDemo.addEventListener('click', () => {
            if (!confirm('Mevcut verilerinizin üzerine TEKNOFEST & MEB Robot örnek yarışma ve proje verileri yüklenecektir. Devam etmek istiyor musunuz?')) {
                return;
            }

            // Önce ornek.json'dan fetch dene, offline veya doğrudan açılışta INITIAL_DEMO_DATA'ya dön
            fetch('ornek.json')
                .then(res => {
                    if (!res.ok) throw new Error('Fetch basarisiz');
                    return res.json();
                })
                .then(demoJson => {
                    setLocalData(demoJson);
                    showToast('Örnek veri seti (ornek.json) başarıyla yüklendi!');
                })
                .catch(() => {
                    // Fetch engellenirse (örn: file:// protokolü) gömülü demo verisini kullan
                    if (typeof INITIAL_DEMO_DATA !== 'undefined') {
                        setLocalData(INITIAL_DEMO_DATA);
                        showToast('Örnek veri seti başarıyla yüklendi!');
                    } else {
                        alert('Örnek veri kaynağına ulaşılamadı.');
                    }
                });
        });
    }

    // 4. Tüm Verileri Sıfırla (Boş Şablon)
    const btnResetEmpty = document.getElementById('btn-reset-empty');
    if (btnResetEmpty) {
        btnResetEmpty.addEventListener('click', () => {
            const approval = confirm('⚠️ DİKKAT: Tüm projeler, görev panosu, yarışmalar ve atölye envanteri silinecektir ve sistem tamamen boş bir şablon durumuna gelecektir.\n\nBu işlemi onaylıyor musunuz?');
            if (!approval) return;

            const emptyData = {
                competitions: [],
                projects: [],
                tasks: [],
                inventory: [],
                students: [],
                purchaseList: [],
                troubleshootList: [],
                testRuns: []
            };

            setLocalData(emptyData);
            showToast('Tüm veriler temizlendi. Sistem boş şablon durumuna getirildi.');
        });
    }
}

// ==========================================
// 5. GÜVENLİK AYARLARI (ŞİFRE GÜNCELLEME)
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

// ==========================================
// 7. YARIŞMA ÇANTASI HAZIRLIK ŞABLONLARI
// ==========================================
const DEFAULT_BAG_ITEMS = [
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
];

function getBagList() {
    const data = getLocalData();
    if (data && data.travelBagChecklist && Array.isArray(data.travelBagChecklist) && data.travelBagChecklist.length > 0) {
        return data.travelBagChecklist;
    }
    // Varsayılan listeyi kaydet ve dön
    data.travelBagChecklist = JSON.parse(JSON.stringify(DEFAULT_BAG_ITEMS));
    setLocalData(data);
    return data.travelBagChecklist;
}

function saveBagList(list) {
    const data = getLocalData();
    data.travelBagChecklist = list;
    setLocalData(data);
    renderBagChecklist();
}

function initBagChecklist() {
    renderBagChecklist();

    const btnAdd = document.getElementById('btn-add-bag-item');
    const inpItem = document.getElementById('inp-bag-item');
    const selCat = document.getElementById('inp-bag-category');

    if (btnAdd && inpItem && selCat) {
        btnAdd.addEventListener('click', () => {
            const text = inpItem.value.trim();
            const cat = selCat.value;
            if (!text) {
                alert('Lütfen eklenecek malzeme veya evrak adını girin!');
                return;
            }
            const list = getBagList();
            list.push({
                id: 'bag-' + Date.now(),
                category: cat,
                item: text,
                checked: false
            });
            saveBagList(list);
            inpItem.value = '';
            showToast('Ekipman çantaya eklendi.');
        });

        inpItem.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') btnAdd.click();
        });
    }

    const btnReset = document.getElementById('btn-reset-bag');
    if (btnReset) {
        btnReset.addEventListener('click', () => {
            if (confirm('Yarışma çantası kontrol listesini orijinal 19 maddelik şablona sıfırlamak istiyor musunuz?')) {
                const data = getLocalData();
                data.travelBagChecklist = JSON.parse(JSON.stringify(DEFAULT_BAG_ITEMS));
                setLocalData(data);
                renderBagChecklist();
                showToast('Yarışma çantası şablonu sıfırlandı.');
            }
        });
    }

    const btnPrint = document.getElementById('btn-print-bag');
    if (btnPrint) {
        btnPrint.addEventListener('click', printBagChecklist);
    }
}

function renderBagChecklist() {
    const container = document.getElementById('bag-checklist-container');
    const progressText = document.getElementById('bag-progress-text');
    const progressBar = document.getElementById('bag-progress-bar');
    if (!container) return;

    const list = getBagList();
    const total = list.length;
    const completed = list.filter(i => i.checked).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

    if (progressText) {
        progressText.textContent = `${completed}/${total} Hazır (%${pct})`;
        progressText.style.color = pct === 100 ? '#10b981' : pct > 50 ? '#3b82f6' : '#f59e0b';
    }
    if (progressBar) {
        progressBar.style.width = `${pct}%`;
    }

    // Kategorilere grupla
    const categories = [...new Set(list.map(i => i.category || 'Genel Ekipmanlar'))];

    container.innerHTML = categories.map(cat => {
        const catItems = list.filter(i => (i.category || 'Genel Ekipmanlar') === cat);
        const catDone = catItems.filter(i => i.checked).length;

        return `
            <div class="glass-card" style="padding: 16px 20px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px solid rgba(0,0,0,0.06); padding-bottom: 8px;">
                    <h4 style="margin: 0; font-size: 1rem; color: var(--text-main); font-weight: 800;">
                        ${cat} <span style="font-size: 0.8rem; color: var(--text-muted); font-weight: 600;">(${catDone}/${catItems.length})</span>
                    </h4>
                    <span style="font-size: 0.75rem; font-weight: 700; color: ${catDone === catItems.length ? '#10b981' : 'var(--text-muted)'};">
                        ${catDone === catItems.length ? '✅ Tamamlandı' : '⏳ Eksikler Var'}
                    </span>
                </div>

                <div style="display: flex; flex-direction: column; gap: 8px;">
                    ${catItems.map(item => `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; background: ${item.checked ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-dark)'}; border-radius: 8px; border: 1px solid ${item.checked ? 'rgba(16, 185, 129, 0.25)' : 'rgba(0,0,0,0.06)'}; transition: all 0.2s ease;">
                            <label style="display: flex; align-items: center; gap: 10px; cursor: pointer; flex: 1; margin: 0; user-select: none;">
                                <input type="checkbox" ${item.checked ? 'checked' : ''} onchange="toggleBagItem('${item.id}')" style="width: 18px; height: 18px; cursor: pointer; accent-color: #10b981;">
                                <span style="font-size: 0.88rem; font-weight: 600; color: ${item.checked ? '#059669' : 'var(--text-main)'}; text-decoration: ${item.checked ? 'line-through' : 'none'};">
                                    ${item.item}
                                </span>
                            </label>
                            <button onclick="deleteBagItem('${item.id}')" style="background: none; border: none; color: #ef4444; font-size: 0.85rem; cursor: pointer; padding: 4px 8px; opacity: 0.7; transition: opacity 0.2s;" title="Bu Maddeyi Sil">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }).join('');
}

window.toggleBagItem = function(id) {
    const list = getBagList();
    const item = list.find(i => i.id === id);
    if (item) {
        item.checked = !item.checked;
        saveBagList(list);
    }
};

window.deleteBagItem = function(id) {
    if (!confirm('Bu ekipmanı listeden silmek istediğinize emin misiniz?')) return;
    let list = getBagList();
    list = list.filter(i => i.id !== id);
    saveBagList(list);
    showToast('Ekipman listeden çıkarıldı.');
};

function printBagChecklist() {
    const list = getBagList();
    const workshop = localStorage.getItem('kovan_workshop_name') || 'Robotik & Teknoloji Atölyesi';
    const dateStr = new Date().toLocaleDateString('tr-TR');

    const printWin = window.open('', '_blank', 'width=850,height=900');
    if (!printWin) {
        alert('Yazdırma penceresi açılamadı! Lütfen tarayıcınızın açılır pencerelerine izin verin.');
        return;
    }

    const categories = [...new Set(list.map(i => i.category || 'Genel Ekipmanlar'))];

    printWin.document.write(`
        <!DOCTYPE html>
        <html lang="tr">
        <head>
            <meta charset="UTF-8">
            <title>Yarışma Çantası Kontrol Listesi - ${workshop}</title>
            <style>
                body { font-family: 'Arial', sans-serif; margin: 30px; color: #111; font-size: 13px; line-height: 1.4; }
                .header { text-align: center; border-bottom: 2px solid #222; padding-bottom: 12px; margin-bottom: 20px; }
                .header h1 { font-size: 20px; margin: 0 0 6px; text-transform: uppercase; }
                .header .meta { font-size: 12px; color: #555; display: flex; justify-content: space-between; }
                .cat-block { margin-bottom: 18px; page-break-inside: avoid; }
                .cat-title { font-size: 14px; font-weight: bold; background: #f0f0f0; padding: 6px 10px; border-left: 4px solid #333; margin-bottom: 8px; }
                .item-row { display: flex; align-items: center; gap: 10px; padding: 5px 0; border-bottom: 1px dotted #ccc; }
                .checkbox { width: 14px; height: 14px; border: 1.5px solid #222; display: inline-block; flex-shrink: 0; }
                .item-text { font-size: 13px; }
                .footer { margin-top: 30px; border-top: 1px solid #aaa; padding-top: 15px; display: flex; justify-content: space-between; font-size: 11px; color: #666; }
                @media print { body { margin: 15mm; } button { display: none; } }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>🎒 YARIŞMA ÇANTASI & EKİPMAN KONTROL LİSTESİ</h1>
                <div class="meta">
                    <span><strong>Kurum / Atölye:</strong> ${workshop}</span>
                    <span><strong>Düzenlenme Tarihi:</strong> ${dateStr}</span>
                </div>
            </div>

            ${categories.map(cat => {
                const catItems = list.filter(i => (i.category || 'Genel Ekipmanlar') === cat);
                return `
                    <div class="cat-block">
                        <div class="cat-title">${cat} (${catItems.length} Kalem)</div>
                        ${catItems.map(item => `
                            <div class="item-row">
                                <span class="checkbox">${item.checked ? '✓' : ''}</span>
                                <span class="item-text" style="${item.checked ? 'text-decoration:line-through; color:#555;' : ''}">${item.item}</span>
                            </div>
                        `).join('')}
                    </div>
                `;
            }).join('')}

            <div class="footer">
                <div>Kontrol Eden Takım Kaptanı: ___________________ (İmza)</div>
                <div>Danışman Öğretmen Onayı: ___________________ (İmza)</div>
            </div>

            <script>
                window.onload = function() {
                    window.print();
                };
            </script>
        </body>
        </html>
    `);
    printWin.document.close();
}

