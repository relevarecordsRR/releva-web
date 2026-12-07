import { readFileSync } from 'node:fs';
import path from 'node:path';
import { templateRoot } from './site-paths.mjs';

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
  return renderTemplate('index.html');
}
