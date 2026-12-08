import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { renderPage } from './render-page.mjs';
import { distRoot, projectRoot, publicRoot, sourceRoot } from './site-paths.mjs';

const staging = fs.mkdtempSync(path.join(projectRoot, '.releva-build-'));
const output = path.join(staging, 'site');
const backup = path.join(staging, 'previous-dist');
let keepBackup = false;

try {
  fs.cpSync(publicRoot, output, { recursive: true });
  fs.cpSync(sourceRoot, path.join(output, 'assets', 'js'), { recursive: true });
  const html = renderPage().replace(/href="(assets\/css\/[^"?#]+\.css)"/g, (_, stylesheet) => {
    const contents = fs.readFileSync(path.join(output, stylesheet));
    const version = createHash('sha256').update(contents).digest('hex').slice(0, 12);
    return `href="${stylesheet}?v=${version}"`;
  });
  fs.writeFileSync(path.join(output, 'index.html'), html);

  if (fs.existsSync(distRoot)) fs.renameSync(distRoot, backup);
  try {
    fs.renameSync(output, distRoot);
  } catch (error) {
    if (fs.existsSync(backup)) {
      keepBackup = true;
      fs.renameSync(backup, distRoot);
      keepBackup = false;
    }
    throw error;
  }
} finally {
  const stagingPath = path.resolve(staging);
  const relative = path.relative(projectRoot, stagingPath);
  if (!keepBackup && /^\.releva-build-[a-z0-9]+$/i.test(relative)) {
    fs.rmSync(stagingPath, { recursive: true, force: true });
  }
}

console.log('Sitio generado en dist/.');
