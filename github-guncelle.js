'use strict';

const { execFileSync, spawnSync } = require('node:child_process');

const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const installedGit = join(process.env.ProgramFiles || '', 'Git', 'cmd', 'git.exe');
const git = process.platform === 'win32' && existsSync(installedGit) ? installedGit : 'git';
const cwd = __dirname;
const message = process.argv[2]?.trim();

function gitOutput(...args) {
  return execFileSync(git, args, { cwd, encoding: 'utf8' }).trim();
}

function run(command, args) {
  execFileSync(command, args, { cwd, stdio: 'inherit' });
}

try {
  if (!message) throw new Error('Commit mesajı girin.');
  if (gitOutput('branch', '--show-current') !== 'main') {
    throw new Error('Kovan’ı yayımlamak için önce main dalına geçin.');
  }
  if (gitOutput('ls-files', '--unmerged')) {
    throw new Error('Git çakışmalarını çözdükten sonra görevi yeniden çalıştırın.');
  }

  run(process.execPath, ['encoding-kontrol.js']);
  if (gitOutput('diff', '--cached', '--name-only', '--', '.', ':(exclude)acik-yayin.json', ':(exclude)acik-atolye.json')) {
    throw new Error('Açık yayın dışında hazırlanmış Git dosyaları var. Önce onları ayrı bir işlemde tamamlayın.');
  }
  const post = JSON.parse(readFileSync(join(cwd, 'acik-yayin.json'), 'utf8'));
  if (!post || Object.keys(post).length !== 1 || typeof post.metin !== 'string' || post.metin.length > 20000) {
    throw new Error('Açık yayın yalnızca en fazla 20.000 karakterlik metin içerebilir.');
  }
  const catalog = JSON.parse(readFileSync(join(cwd, 'acik-atolye.json'), 'utf8'));
  const previous = JSON.parse(gitOutput('show', 'HEAD:acik-atolye.json'));
  for (const [index, item] of previous.inventory.entries()) {
    const next = catalog.inventory[index];
    for (const field of ['totalStock', 'usedStock']) {
      if (next[field] === item[field]) continue;
      if (next[field] !== null && (!Number.isSafeInteger(next[field]) || next[field] < 0)) throw new Error('Geçersiz stok miktarı.');
      item[field] = next[field];
    }
  }
  if (!require('node:util').isDeepStrictEqual(previous, catalog)) throw new Error('Katalog içeriği değişmiş. Stok dışı değişiklikleri ayrıca inceleyip commit edin.');
  run(git, ['add', '--', 'acik-yayin.json', 'acik-atolye.json']);
  const changes = spawnSync(git, ['diff', '--cached', '--quiet'], { cwd, stdio: 'inherit' });
  if (changes.error || ![0, 1].includes(changes.status)) {
    throw changes.error ?? new Error('Hazırlanan Git değişiklikleri denetlenemedi.');
  }
  if (changes.status === 1) run(git, ['commit', '-m', message]);
  run(git, ['push', 'origin', 'main']);
  console.log('Kovan GitHub ile güncel.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
