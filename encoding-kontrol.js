'use strict';

const { readdirSync, readFileSync } = require('node:fs');
const { extname, join, relative } = require('node:path');
const { TextDecoder } = require('node:util');

const excludedDirectories = new Set(['.aws', '.codex', '.git', 'dist', 'node_modules']);
const textExtensions = new Set(['.cjs', '.css', '.htm', '.html', '.js', '.json', '.md', '.mjs', '.py', '.rules', '.svg', '.toml', '.ts', '.txt', '.webmanifest', '.xml', '.yaml', '.yml']);
const textFilenames = new Set(['.gitattributes', '.gitignore', '.htaccess', 'CNAME', 'LICENSE', '_headers', '_redirects']);
const utf8 = new TextDecoder('utf-8', { fatal: true });

let checked = 0;
const errors = [];

function checkDirectory(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory() && !excludedDirectories.has(entry.name)) {
      checkDirectory(path);
    }
    if (entry.isFile() && (textExtensions.has(extname(entry.name).toLowerCase()) || textFilenames.has(entry.name))) {
      checkFile(path);
    }
  }
}

function checkFile(path) {
  const name = relative(__dirname, path);
  const bytes = readFileSync(path);
  checked += 1;

  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    errors.push(`${name} – UTF-8 BOM içeriyor.`);
  }

  let content;
  try {
    content = utf8.decode(bytes);
  } catch {
    errors.push(`${name} – Geçersiz UTF-8 bayt dizisi içeriyor.`);
    return;
  }

  if (content.includes('\uFFFD') || content.includes('\0')) {
    errors.push(`${name} – Değiştirme karakteri veya NUL içeriyor.`);
  }
}

checkDirectory(__dirname);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Kodlama kontrolü başarılı. ${checked} metin dosyası BOM'suz UTF-8.`);
}
