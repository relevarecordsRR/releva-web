import { EPISODE_BUCKET } from './supabase.js';

const CHUNK_SIZE = 6 * 1024 * 1024;

function readOffset(response, size) {
  const value = response.headers.get('Upload-Offset');
  const offset = Number(value);
  if (value === null || !Number.isSafeInteger(offset) || offset < 0 || offset > size) {
    throw new Error('El servidor no confirmó la posición de la subida.');
  }
  return offset;
}

export function createEpisodeUploader({ uploadEndpoint, key }, getToken, request = fetch) {
  let active;

  async function send(url, options = {}) {
    const token = await getToken();
    return request(url, {
      ...options,
      redirect: 'error',
      headers: {
        apikey: key,
        Authorization: `Bearer ${token}`,
        'Tus-Resumable': '1.0.0',
        ...options.headers,
      },
    });
  }

  async function createUpload(id, file) {
    const metadata = {
      bucketName: EPISODE_BUCKET,
      objectName: `${id}.mp4`,
      contentType: 'video/mp4',
      cacheControl: '3600',
    };
    const response = await send(uploadEndpoint, {
      method: 'POST',
      headers: {
        'Upload-Length': String(file.size),
        'Upload-Metadata': Object.entries(metadata).map(([name, value]) => `${name} ${btoa(value)}`).join(','),
      },
    });
    if (response.status === 413) throw new Error('El MP4 supera el límite de almacenamiento del proyecto.');
    const location = response.headers.get('Location');
    if (response.status !== 201 || !location) throw new Error('El servidor no pudo iniciar la subida del MP4.');
    const url = new URL(location, uploadEndpoint);
    const endpoint = new URL(uploadEndpoint);
    if (url.origin !== endpoint.origin || !url.pathname.startsWith(`${endpoint.pathname}/`)) {
      throw new Error('El servidor devolvió una dirección de subida inesperada.');
    }
    return url.href;
  }

  return async function upload(id, file, onProgress) {
    let offset = 0;
    if (active?.id === id && active.file === file) {
      const response = await send(active.url, { method: 'HEAD', cache: 'no-store' });
      if (response.status === 404 || response.status === 410) active = null;
      else if (response.ok) offset = readOffset(response, file.size);
      else throw new Error('No se pudo reanudar la subida.');
    } else {
      active = null;
    }
    if (!active) active = { id, file, url: await createUpload(id, file) };

    onProgress(offset, file.size);
    while (offset < file.size) {
      const next = Math.min(offset + CHUNK_SIZE, file.size);
      const response = await send(active.url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/offset+octet-stream', 'Upload-Offset': String(offset) },
        body: file.slice(offset, next),
      });
      if (response.status !== 204 || readOffset(response, file.size) !== next) {
        throw new Error('La subida se interrumpió. Intenta de nuevo para continuar.');
      }
      offset = next;
      onProgress(offset, file.size);
    }
    active = null;
  };
}
