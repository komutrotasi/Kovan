// Yerel geliştirme ve geçiş sürümünün ayarları. Bulut yayın paketi bu dosyayı
// Firebase web ayarlarıyla oluşturur.
window.KovanFirebaseConfig = null;

if (document.currentScript?.hasAttribute('data-yerel-oturum')) {
  document.write('<script src="../nexus-auth.js"><\/script>');
  window.KovanYerelOturum = {
    etkin() {
      return typeof NexusAuth !== 'undefined';
    },
    baslat() {
      if (typeof NexusAuth !== 'undefined') NexusAuth.requireAuth('../login.html');
    },
    kapat() {
      if (typeof NexusAuth === 'undefined') return false;
      NexusAuth.logout('../login.html');
      return true;
    }
  };
}
