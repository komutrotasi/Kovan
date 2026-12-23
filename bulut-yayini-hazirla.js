'use strict';

const fs = require('node:fs');
const path = require('node:path');

const output = path.resolve(process.argv[2] || path.join(__dirname, 'dist', 'kovan-bulut'));
const post = JSON.parse(fs.readFileSync(path.join(__dirname, 'acik-yayin.json'), 'utf8'));
if (!post || Object.keys(post).length !== 1 || typeof post.metin !== 'string' || post.metin.length > 20000) {
  throw new Error('acik-yayin.json yalnızca en fazla 20.000 karakterlik metin içerebilir.');
}
// Her derleme boş bir dizinle başlar. Önceki paketten özel dosya devralınmaz.
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.mkdirSync(output);
for (const name of ['CNAME', 'favicon.ico', 'kvkk.html', 'css/giris.css', 'js/giris-karti.js', 'images/kovan-giris-robot-ari.webp']) {
  const target = path.join(output, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(__dirname, name), target);
}
const text = post.metin.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const home = fs.readFileSync(path.join(__dirname, 'yayin-sablonu.html'), 'utf8');
fs.writeFileSync(path.join(output, 'index.html'), home.replace('<!-- KOVAN_YAYIN -->', () => text ? '<article class="kovan-duyuru" id="public-post" aria-label="Atölye duyurusu">' + text + '</article>' : ''));
fs.writeFileSync(path.join(output, 'acik-yayin.json'), JSON.stringify({ metin: post.metin }) + '\n');
const panel = path.join(output, 'atolye');
fs.mkdirSync(panel);
const panelFiles = ['manifest.json', 'favicon.ico', 'css/style.css', 'css/giris.css', 'css/atolye.css',
  'js/data/kovan-veri.js', 'js/data/yarisma-takvimleri.js', 'js/yarisma-takvimi.js',
  'js/raporlar.js', 'js/envanter-gorselleri.js', 'js/app.js',
  'images/icon-192.png', 'images/icon-512.png', 'images/apple-touch-icon.png'];
for (const folder of ['images/atolye-3b', 'images/menu-3b', 'envanter']) {
  for (const file of fs.readdirSync(path.join(__dirname, folder))) {
    if (file.endsWith('.webp')) panelFiles.push(path.join(folder, file));
  }
}
for (const file of panelFiles) {
  fs.mkdirSync(path.dirname(path.join(panel, file)), { recursive: true });
  fs.copyFileSync(path.join(__dirname, file), path.join(panel, file));
}
const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, 'acik-atolye.json'), 'utf8'));
function checkFields(row, allowed) {
  if (!row || Array.isArray(row) || typeof row !== 'object' || Object.keys(row).some(key => !allowed.includes(key))) {
    throw new Error('Açık atölye dosyasında yayın kapsamı dışında bir alan var.');
  }
}
checkFields(catalog, ['projects', 'inventory', 'materialKits']);
for (const project of catalog.projects) {
  checkFields(project, ['id', 'title', 'description', 'eventIds', 'progress', 'status', 'assignedComponents', 'codeSnippet', 'codeLanguage']);
  for (const part of project.assignedComponents) checkFields(part, ['name', 'qty', 'inventoryId', 'inventoryIds']);
}
for (const item of catalog.inventory) checkFields(item, ['id', 'name', 'category', 'model', 'totalStock', 'usedStock', 'unit']);
for (const kit of catalog.materialKits) {
  checkFields(kit, ['name', 'items']);
  for (const part of kit.items) checkFields(part, ['name', 'qty', 'inventoryId', 'inventoryIds']);
}
fs.writeFileSync(path.join(panel, 'js/acik-atolye.js'), 'window.KovanAcikAtolye = ' + JSON.stringify(catalog) + ';\n');
const workshop = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')
  .replace('<html lang="tr" data-theme="light" class="kovan-oturum-ekrani">', '<html data-salt-okunur lang="tr" data-theme="light">')
  .replace(/  <script>\s*if \(!window\.KovanFirebaseConfig\)[\s\S]*?<\/script>/, '  <script src="js/acik-atolye.js"></script>')
  .replace('class="sidebar-link admin-only" data-tab="cabinet"', 'class="sidebar-link" data-tab="cabinet"')
  .replace('class="admin-only" data-cabinet="kits"', 'data-cabinet="kits"')
  .replace(/<main id="cloud-access-screen"[\s\S]*?<\/main>/, '');
fs.writeFileSync(path.join(panel, 'index.html'), workshop);
fs.writeFileSync(path.join(output, '404.html'), '<!doctype html><html lang="tr"><meta charset="utf-8"><title>Sayfa bulunamadı</title><h1>Sayfa bulunamadı</h1><a href="/">Kovan yayınına dön</a></html>');
fs.writeFileSync(path.join(output, '_headers'), `/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; script-src-attr 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  X-Robots-Tag: noindex
/acik-yayin.json
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache
`);
console.log('Kovan salt okunur yayın paketi hazır.');
