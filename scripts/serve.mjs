import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { renderPage } from './render-page.mjs';
import { distRoot, publicRoot, sourceRoot } from './site-paths.mjs';

const dev = process.argv.includes('--dev');
const port = Number(process.env.RELEVA_PREVIEW_PORT || 4173);
const modulePrefix = 'assets/js/';
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
};

function sendText(request, response, status, body, type = 'text/plain; charset=utf-8') {
  response.writeHead(status, { 'Content-Type': type });
  response.end(request.method === 'HEAD' ? undefined : body);
}

function resolveFile(relativePath) {
  const isModule = dev && relativePath.startsWith(modulePrefix);
  const root = isModule ? sourceRoot : dev ? publicRoot : distRoot;
  const name = isModule ? relativePath.slice(modulePrefix.length) : relativePath;
  const file = path.resolve(root, name);
  if (!file.startsWith(`${root}${path.sep}`)) return null;
  const info = statSync(file, { throwIfNoEntry: false });
  return info?.isFile() ? { file, size: info.size } : null;
}

function sendFile(request, response, { file, size }) {
  const type = mimeTypes[path.extname(file)] || 'application/octet-stream';
  const headers = { 'Content-Type': type, 'Content-Length': size };

  if (type === 'video/mp4') {
    headers['Accept-Ranges'] = 'bytes';
    const range = request.method === 'GET' && request.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
    if (range) {
      const [, first, last] = range;
      const start = first ? Number(first) : Math.max(0, size - Number(last));
      const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
      if (!Number.isSafeInteger(start) || start > end) {
        response.writeHead(416, { 'Content-Range': `bytes */${size}` });
        response.end();
        return;
      }

      response.writeHead(206, {
        ...headers,
        'Content-Length': end - start + 1,
        'Content-Range': `bytes ${start}-${end}/${size}`,
      });
      pipeline(createReadStream(file, { start, end }), response, () => {});
      return;
    }
  }

  response.writeHead(200, headers);
  if (request.method === 'HEAD') response.end();
  else pipeline(createReadStream(file), response, () => {});
}

const server = createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    sendText(request, response, 405, 'Método no permitido.');
    return;
  }

  let requestPath;
  try {
    requestPath = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (requestPath.includes('\0')) throw new Error('Ruta inválida.');
  } catch {
    sendText(request, response, 400, 'Ruta inválida.');
    return;
  }

  try {
    const relativePath = requestPath.replace(/^\/+/, '') + (requestPath.endsWith('/') ? 'index.html' : '');
    if (dev && relativePath === 'index.html') {
      sendText(request, response, 200, renderPage(), mimeTypes['.html']);
      return;
    }

    const file = resolveFile(relativePath);
    if (!file) {
      sendText(request, response, 404, '404');
      return;
    }

    sendFile(request, response, file);
  } catch (error) {
    console.error(error);
    sendText(request, response, 500, 'No se pudo servir el sitio.');
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`El puerto ${port} está en uso. Configura otro con RELEVA_PREVIEW_PORT.`);
  } else {
    console.error(error);
  }
  process.exitCode = 1;
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Releva disponible en http://127.0.0.1:${server.address().port} (${dev ? 'desarrollo' : 'preview'})`);
});
