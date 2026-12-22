'use strict';

const fs = require('node:fs');
const path = require('node:path');

const output = path.join(__dirname, 'dist', 'kovan-bulut');
const post = JSON.parse(fs.readFileSync(path.join(__dirname, 'acik-yayin.json'), 'utf8'));
if (!post || Object.keys(post).length !== 1 || typeof post.metin !== 'string' || post.metin.length > 20000) {
  throw new Error('acik-yayin.json yalnızca en fazla 20.000 karakterlik metin içerebilir.');
}
// Her derleme boş bir dizinle başlar. Önceki paketten özel dosya devralınmaz.
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.mkdirSync(output);
for (const name of ['CNAME', 'favicon.ico', 'kvkk.html', 'css/giris.css', 'images/kovan-giris-robot-ari.webp']) {
  const target = path.join(output, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(__dirname, name), target);
}
const text = (post.metin || 'Henüz açık yayın yok.').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const home = fs.readFileSync(path.join(__dirname, 'yayin-sablonu.html'), 'utf8');
fs.writeFileSync(path.join(output, 'index.html'), home.replace('<!-- KOVAN_YAYIN -->', () => text));
fs.writeFileSync(path.join(output, 'acik-yayin.json'), JSON.stringify({ metin: post.metin }) + '\n');
fs.writeFileSync(path.join(output, '404.html'), '<!doctype html><html lang="tr"><meta charset="utf-8"><title>Sayfa bulunamadı</title><h1>Sayfa bulunamadı</h1><a href="/">Kovan yayınına dön</a></html>');
fs.writeFileSync(path.join(output, '_headers'), `/*
  Content-Security-Policy: default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  X-Robots-Tag: noindex
/acik-yayin.json
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache
`);
console.log('Kovan salt okunur yayın paketi hazır.');
