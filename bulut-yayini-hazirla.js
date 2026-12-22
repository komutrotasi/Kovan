const fs = require('node:fs');
const path = require('node:path');

const files = [
  'index.html', 'kvkk.html', 'manifest.json', 'favicon.ico', 'CNAME',
  'pages/project-detail.html', 'pages/weekly-project-detail.html',
  'css/style.css', 'css/giris.css', 'css/atolye.css',
  'images/apple-touch-icon.png', 'images/icon-192.png', 'images/icon-512.png',
  'images/kovan-giris-robot-ari.webp', 'images/google-g.png',
  'js/app.js', 'js/kovan-bulut.js', 'js/raporlar.js', 'js/envanter-gorselleri.js',
  'js/yarisma-takvimi.js', 'js/ogrenci-calismalari.js', 'js/data/yarisma-takvimleri.js', 'js/data/kovan-veri.js'
];

function readConfig(file) {
  const input = JSON.parse(fs.readFileSync(file, 'utf8'));
  const fields = ['apiKey', 'authDomain', 'projectId', 'appId'];
  if (!input || !fields.every(field => typeof input[field] === 'string' && input[field])) {
    throw new Error('Firebase web ayarlarında apiKey, authDomain, projectId ve appId alanları gerekli.');
  }
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(input.authDomain)) {
    throw new Error('authDomain alanına yalnızca Firebase oturum alan adını yazın.');
  }
  if (!/^[a-z][a-z0-9-]*[a-z0-9]$/.test(input.projectId)) {
    throw new Error('Firebase proje kimliğini kontrol edin.');
  }
  return Object.fromEntries(fields.map(field => [field, input[field]]));
}

function packageSite(config, output) {
  const authHost = `${config.projectId}.firebaseapp.com`;
  const policy = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "script-src 'self' 'unsafe-inline' https://www.gstatic.com https://apis.google.com",
    "connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    "frame-src 'self' https://accounts.google.com"
  ].join('; ');

  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.mkdirSync(output);
  for (const file of files) {
    const target = path.join(output, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(__dirname, file), target);
  }
  const index = path.join(output, 'index.html');
  fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace('<html lang="tr"', '<html class="kovan-oturum-ekrani" lang="tr"'), 'utf8');
  for (const folder of ['images/atolye-3b', 'images/menu-3b', 'envanter']) {
    fs.cpSync(path.join(__dirname, folder), path.join(output, folder), { recursive: true });
  }
  fs.writeFileSync(path.join(output, 'js/kovan-bulut-ayar.js'),
    `window.KovanFirebaseConfig = ${JSON.stringify(config, null, 2)};\nwindow.KovanFirebaseConfig.authDomain = window.location.host;\n`, 'utf8');
  fs.writeFileSync(path.join(output, '_routes.json'),
    JSON.stringify({ version: 1, include: ['/__/auth/*', '/__/firebase/init.json', '/acik-yayin.json'], exclude: [] }, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(output, '_worker.js'), `export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/acik-yayin.json') {
      if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
      const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
      const upstream = await fetch('https://firestore.googleapis.com/v1/projects/${config.projectId}/databases/(default)/documents/kovanYayin/ana');
      if (upstream.status === 404) return Response.json({ metin: '' }, { headers });
      if (!upstream.ok) return new Response(null, { status: 503, headers });
      const doc = await upstream.json();
      return Response.json({ metin: doc.fields?.metin?.stringValue ?? '' }, { headers });
    }
    if (!url.pathname.startsWith('/__/auth/') && url.pathname !== '/__/firebase/init.json') {
      return env.ASSETS.fetch(request);
    }
    if (request.method !== 'GET' && request.method !== 'POST' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD, POST' } });
    }
    url.protocol = 'https:';
    url.hostname = ${JSON.stringify(authHost)};
    url.port = '';
    const upstream = new Request(url, request);
    upstream.headers.delete('Host');
    upstream.headers.delete('Cookie');
    upstream.headers.delete('Authorization');
    const response = await fetch(upstream, { redirect: 'manual' });
    const result = new Response(response.body, response);
    result.headers.set('Cache-Control', 'no-store');
    return result;
  }
};
`, 'utf8');
  fs.writeFileSync(path.join(output, '_headers'),
    `/*\n  Content-Security-Policy: ${policy}\n  Cross-Origin-Opener-Policy: same-origin-allow-popups\n  X-Robots-Tag: noindex\n/yarisma-takvimi.json\n  Cache-Control: no-cache\n`, 'utf8');
  fs.writeFileSync(path.join(output, '.htaccess'),
    `<IfModule mod_headers.c>\n  Header set Content-Security-Policy "${policy}"\n  Header set Cross-Origin-Opener-Policy "same-origin-allow-popups"\n  Header set X-Robots-Tag "noindex"\n</IfModule>\n`, 'utf8');
}

try {
  const [, , input, target = 'dist/kovan-bulut'] = process.argv;
  if (!input) throw new Error('Kullanım: node bulut-yayini-hazirla.js <firebase-web.json> [çıktı dizini]');
  const output = path.resolve(target);
  packageSite(readConfig(input), output);
  console.log(`Kovan bulut yayın dosyaları hazır. ${output}`);
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Çıktı dizini zaten var. Yeni bir çıktı dizini seçin.' : error.message);
  process.exitCode = 1;
}
