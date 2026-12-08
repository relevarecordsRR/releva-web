import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { distRoot as root } from './site-paths.mjs';

const indexPath = path.join(root, 'index.html');
const failures = [];

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolutePath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(absolutePath) : [absolutePath];
  });
}

function report(condition, message) {
  if (!condition) failures.push(message);
}

report(fs.existsSync(indexPath), 'Falta dist/index.html');

const files = walk(root);
const textFiles = files.filter((file) => /\.(?:html|css|js|json|txt|webmanifest)$/.test(file));
const combinedText = textFiles.map((file) => fs.readFileSync(file, 'utf8')).join('\n');

report(!combinedText.includes('data:image/'), 'Todavía existe una imagen incrustada como data URI');
report(!combinedText.includes('data:font/'), 'Todavía existe una fuente incrustada como data URI');
// The small transparent cursor uses PNG for CSS cursor compatibility.
const textWithoutCursor = combinedText.replaceAll('url("../images/releva-cursor.png")', '');
report(!textWithoutCursor.includes('.png'), 'Todavía existe una referencia PNG sin optimizar');

const index = fs.readFileSync(indexPath, 'utf8');
const ids = new Set([...index.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
const allIds = [...index.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
report(ids.size === allIds.length, 'Existen IDs HTML duplicados');
const navigationTargets = [...index.matchAll(/data-section="([^"]+)"/g)].map((match) => match[1]);
navigationTargets.forEach((target) => report(ids.has(target), `La navegación apunta a una sección inexistente: ${target}`));

const htmlAssetReferences = [...index.matchAll(/(?:src|href)="(assets\/[^"#?]+)(?:[?#][^"]*)?"/g)].map((match) => match[1]);
const cssReferences = textFiles
  .filter((file) => file.endsWith('.css'))
  .flatMap((file) => {
    const css = fs.readFileSync(file, 'utf8');
    return [...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((match) => ({ file, reference: match[1] }));
  });

htmlAssetReferences.forEach((reference) => {
  report(fs.existsSync(path.join(root, reference)), `Falta el recurso ${reference}`);
});

cssReferences.forEach(({ file, reference }) => {
  if (/^(?:data:|https?:)/.test(reference)) return;
  report(fs.existsSync(path.resolve(path.dirname(file), reference)), `Falta el recurso CSS ${reference}`);
});

files.filter((file) => file.endsWith('.js')).forEach((file) => {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  report(result.status === 0, `JavaScript inválido en ${path.relative(root, file)}: ${result.stderr.trim()}`);
});

if (failures.length) {
  console.error(failures.map((failure) => `- ${failure}`).join('\n'));
  process.exit(1);
}

const totalBytes = files.reduce((total, file) => total + fs.statSync(file).size, 0);
console.log(`Sitio válido: ${files.length} archivos, ${(totalBytes / 1024 / 1024).toFixed(2)} MB.`);
