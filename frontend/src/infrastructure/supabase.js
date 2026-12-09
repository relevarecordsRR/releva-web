export function createSupabaseRequest(config, request = fetch) {
  if (!config.supabaseUrl?.startsWith('https://') || !config.supabasePublishableKey) return null;

  const baseUrl = new URL(config.supabaseUrl).origin;
  const key = config.supabasePublishableKey;

  function send(path, { token, body, headers, ...options } = {}) {
    return request(`${baseUrl}${path}`, {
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
  }

  return { baseUrl, key, send };
}
