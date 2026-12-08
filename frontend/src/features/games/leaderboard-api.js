export function createLeaderboardApi(config, request = fetch) {
  if (!config?.supabaseUrl?.startsWith('https://') || !config.supabasePublishableKey) return null;
  const base = new URL('/rest/v1/rpc/', config.supabaseUrl);

  async function call(name, body) {
    const response = await request(new URL(name, base), {
      method: body ? 'POST' : 'GET',
      cache: 'no-store',
      headers: {
        apikey: config.supabasePublishableKey,
        ...(body && { 'Content-Type': 'application/json' }),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`La clasificación no respondió (${response.status}).`);
    return response.json();
  }

  return {
    list: () => call('bloody_bottles_leaderboard'),
    start: () => call('start_bloody_bottles_round', {}),
    finish: (id) => call('finish_bloody_bottles_round', { round_id: id }),
    save: (id, alias) => call('save_bloody_bottles_round', { round_id: id, alias_input: alias }),
  };
}
