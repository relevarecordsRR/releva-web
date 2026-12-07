import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = fileURLToPath(new URL('../', import.meta.url));
export const publicRoot = path.join(projectRoot, 'frontend', 'public');
export const sourceRoot = path.join(projectRoot, 'frontend', 'src');
export const templateRoot = path.join(projectRoot, 'frontend', 'templates');
export const distRoot = path.join(projectRoot, 'dist');
