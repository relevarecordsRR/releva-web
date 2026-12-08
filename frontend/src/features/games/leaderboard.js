import { createLeaderboardApi } from './leaderboard-api.js';

const displayTime = (milliseconds) => `${(milliseconds / 1000).toFixed(3)} s`;

export function initLeaderboard(config) {
  const retry = document.getElementById('retry-score');
  const status = document.getElementById('score-status');
  const rankingStatus = document.getElementById('ranking-status');
  const list = document.getElementById('ranking-list');
  const api = createLeaderboardApi(config);
  let activeRound = null;

  if (!api) {
    rankingStatus.textContent = 'La clasificación en línea aún no está activada.';
    return null;
  }

  async function refresh() {
    try {
      const entries = await api.list();
      list.replaceChildren(...entries.map(({ player_name, elapsed_ms }) => {
        const item = document.createElement('li');
        const alias = document.createElement('span');
        const time = document.createElement('strong');
        alias.textContent = player_name;
        time.textContent = displayTime(elapsed_ms);
        item.append(alias, time);
        return item;
      }));
      rankingStatus.textContent = entries.length ? '' : 'Todavía no hay tiempos guardados.';
    } catch {
      rankingStatus.textContent = 'No se pudo cargar la clasificación.';
    }
  }

  function reset() {
    activeRound = null;
    retry.hidden = true;
    retry.disabled = false;
    status.textContent = '';
  }

  function start(alias) {
    reset();
    activeRound = { alias, ticket: api.start().catch(() => null), id: null };
  }

  async function finish() {
    const round = activeRound;
    if (!round) return;
    status.textContent = 'Guardando tu tiempo…';
    try {
      const id = await round.ticket;
      if (!id) throw new Error('No se pudo iniciar la ronda en línea.');
      const time = await api.finish(id);
      if (!Number.isInteger(time)) throw new Error('El servidor no registró el tiempo.');
      round.id = id;
      await save(round);
    } catch {
      if (round === activeRound) status.textContent = 'Esta ronda no se pudo registrar en la clasificación.';
    }
  }

  async function save(round) {
    if (round === activeRound) {
      retry.disabled = true;
      status.textContent = 'Guardando tu tiempo…';
    }
    try {
      const time = await api.save(round.id, round.alias);
      if (!Number.isInteger(time)) throw new Error('La ronda ya se guardó o caducó.');
      round.id = null;
      if (round === activeRound) {
        retry.hidden = true;
        status.textContent = `Tiempo guardado: ${displayTime(time)}.`;
      }
      await refresh();
    } catch {
      if (round === activeRound) {
        retry.hidden = false;
        status.textContent = 'No se pudo guardar el tiempo.';
      }
    } finally {
      if (round === activeRound) retry.disabled = false;
    }
  }

  retry.addEventListener('click', () => {
    if (activeRound?.id && !retry.disabled) save(activeRound);
  });

  refresh();
  return { start, finish, reset };
}
