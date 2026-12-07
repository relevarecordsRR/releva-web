import { COMMENT_LIMIT } from '../domain/comment.js';

export function createRemoteComments(config, request = fetch) {
  if (!config.supabaseUrl?.startsWith('https://')
    || !config.supabaseAnonKey
    || !/^[a-z_][a-z0-9_]*$/i.test(config.table)) return null;

  const endpoint = `${config.supabaseUrl.replace(/\/$/, '')}/rest/v1/${config.table}`;
  const headers = {
    apikey: config.supabaseAnonKey,
    Authorization: `Bearer ${config.supabaseAnonKey}`,
    'Content-Type': 'application/json',
  };

  async function list() {
    const query = `?select=id,author,message,created_at&approved=eq.true&order=created_at.desc&limit=${COMMENT_LIMIT}`;
    const response = await request(`${endpoint}${query}`, { headers });
    if (!response.ok) throw new Error(`No se pudieron cargar los comentarios (${response.status})`);
    return response.json();
  }

  async function add({ author, message }) {
    const response = await request(endpoint, {
      method: 'POST',
      headers: { ...headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ author, message }),
    });
    if (!response.ok) throw new Error(`No se pudo publicar el comentario (${response.status})`);
  }

  return { list, add };
}
