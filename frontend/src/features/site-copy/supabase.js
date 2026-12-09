import { createSupabaseRequest } from '../../infrastructure/supabase.js';
import { readSiteCopy, siteCopyFields } from './fields.js';

export function createSiteCopyApi(config, request = fetch) {
  const client = createSupabaseRequest(config, request);
  if (!client) return null;

  const path = '/rest/v1/site_copy';
  const filters = new URLSearchParams({
    select: 'key,value',
    key: `in.(${[...siteCopyFields.keys()].join(',')})`,
  });

  async function list() {
    const response = await client.send(`${path}?${filters}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 404) throw new Error('Falta instalar la tabla de textos en Supabase.');
    if (!response.ok) throw new Error('No se pudieron cargar los textos del sitio.');
    return readSiteCopy(await response.json());
  }

  async function publish(changes, token) {
    if (!token) throw new Error('Inicia sesión para publicar los textos.');
    const response = await client.send(`${path}?on_conflict=key`, {
      method: 'POST',
      token,
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: changes,
    });
    if (!response.ok) throw new Error('No se pudieron publicar los textos. Intenta de nuevo.');
  }

  return { list, publish };
}
