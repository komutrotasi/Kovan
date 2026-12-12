'use strict';

const { execFileSync, spawnSync } = require('node:child_process');

const cwd = __dirname;
const message = process.argv[2]?.trim();

function gitOutput(...args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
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
  run('git', ['add', '--all']);
  const changes = spawnSync('git', ['diff', '--cached', '--quiet'], { cwd, stdio: 'inherit' });
  if (changes.error || ![0, 1].includes(changes.status)) {
    throw changes.error ?? new Error('Hazırlanan Git değişiklikleri denetlenemedi.');
  }
  if (changes.status === 1) run('git', ['commit', '-m', message]);
  run('git', ['push', 'origin', 'main']);
  console.log('Kovan GitHub ile güncel.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
