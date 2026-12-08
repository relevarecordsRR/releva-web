import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { publicRoot, templateRoot } from './site-paths.mjs';

const introVideoSrc = 'assets/videos/intro-psp.mp4';

function renderTemplate(file, ancestors = []) {
  if (ancestors.includes(file)) {
    throw new Error(`Inclusión circular: ${[...ancestors, file].join(' → ')}`);
  }

  const template = readFileSync(path.join(templateRoot, file), 'utf8');
  return template.replace(/^<!-- include: ([a-z-]+) -->\r?\n/gm, (_, component) => (
    renderTemplate(`components/${component}.html`, [...ancestors, file])
  ));
}

export function renderPage() {
  const introVideo = statSync(path.join(publicRoot, introVideoSrc), { throwIfNoEntry: false });
  return renderTemplate('index.html').replace('{{introVideoSrc}}', introVideo?.isFile() ? introVideoSrc : '');
}
