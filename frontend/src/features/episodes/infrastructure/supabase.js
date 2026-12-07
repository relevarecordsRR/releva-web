export const EPISODE_BUCKET = 'releva-episodes';

const fields = 'id,series_title,episode_number,episode_title,published_at';

export function createEpisodeApi(config, request = fetch) {
  if (!config.supabaseUrl?.startsWith('https://') || !config.supabasePublishableKey) return null;

  const baseUrl = new URL(config.supabaseUrl).origin;
  const { hostname } = new URL(baseUrl);
  const storageUrl = /^([a-z0-9-]+)\.supabase\.co$/i.test(hostname)
    ? baseUrl.replace('.supabase.co', '.storage.supabase.co')
    : baseUrl;
  const key = config.supabasePublishableKey;

  async function fetchApi(path, { token, body, headers, ...options } = {}) {
    const response = await request(`${baseUrl}${path}`, {
      signal: AbortSignal.timeout(12000),
      ...options,
      headers: {
        apikey: key,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return response;
  }

  async function latest() {
    const response = await fetchApi(`/rest/v1/episodes?select=${fields}&published_at=not.is.null&order=published_at.desc,id.desc&limit=1`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) throw new Error('No se pudo consultar el último capítulo.');
    const [episode] = await response.json();
    if (!episode) return null;
    return {
      seriesTitle: episode.series_title,
      episodeNumber: episode.episode_number,
      episodeTitle: episode.episode_title,
      src: `${baseUrl}/storage/v1/object/public/${EPISODE_BUCKET}/${encodeURIComponent(episode.id)}.mp4`,
    };
  }

  async function authenticate(grant, credentials) {
    const response = await fetchApi(`/auth/v1/token?grant_type=${grant}`, {
      method: 'POST',
      body: credentials,
    });
    if (!response.ok) throw new Error('No se pudo iniciar o renovar la sesión.');
    const session = await response.json();
    if (session.user?.app_metadata?.releva_admin !== true) {
      throw new Error('Esta cuenta no tiene acceso al panel de capítulos.');
    }
    return session;
  }

  async function signOut(token) {
    await fetchApi('/auth/v1/logout?scope=local', { method: 'POST', token });
  }

  async function findEpisode({ series_title, episode_number }, token) {
    const filters = new URLSearchParams({
      select: fields,
      series_key: `eq.${series_title.toLowerCase()}`,
      episode_number: `eq.${episode_number}`,
      limit: '1',
    });
    const response = await fetchApi(`/rest/v1/episodes?${filters}`, { token, cache: 'no-store' });
    if (!response.ok) throw new Error('No se pudo consultar ese capítulo.');
    const [episode] = await response.json();
    return episode;
  }

  async function reserveEpisode(draft, token) {
    const { series_title, episode_number, episode_title } = draft;
    let episode = await findEpisode(draft, token);
    if (!episode) {
      const response = await fetchApi(`/rest/v1/episodes?select=${fields}`, {
        method: 'POST', token,
        headers: { Prefer: 'return=representation' },
        body: { series_title, episode_number, episode_title },
      });
      if (response.status === 409) episode = await findEpisode(draft, token);
      else if (response.ok) [episode] = await response.json();
    }
    if (!episode) throw new Error('No se pudo guardar el borrador.');
    if (episode.published_at) throw new Error('Ese número de capítulo ya está publicado para esta serie.');
    if (episode.episode_title !== episode_title) {
      throw new Error(`Ya existe un borrador para ese número con el nombre «${episode.episode_title}». Usa ese nombre para continuar.`);
    }
    return episode;
  }

  async function publish(id, token) {
    const response = await fetchApi('/rest/v1/rpc/publish_releva_episode', {
      method: 'POST', token, body: { episode_id: id },
    });
    if (!response.ok) throw new Error('No se pudo publicar el capítulo. Puedes intentarlo de nuevo.');
    return response.json();
  }

  return {
    latest, authenticate, signOut, reserveEpisode, publish,
    uploadEndpoint: `${storageUrl}/storage/v1/upload/resumable`,
    key,
  };
}
