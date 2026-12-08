import { siteConfig } from '../../config.js';
import { createGlassEffects } from './glass-effects.js';
import { initLeaderboard } from './leaderboard.js';

const board = document.getElementById('shelves');
const bottles = [...board.querySelectorAll('.bottle')];
const count = document.getElementById('bottles-count');
const timer = document.getElementById('round-time');
const record = document.getElementById('best-time');
const status = document.getElementById('round-status');
const reset = document.getElementById('reset-round');
const startForm = document.getElementById('start-form');
const playerName = document.getElementById('score-name');
const storageKey = 'releva-botellas-best-v1';
const effects = createGlassEffects(document.getElementById('glass-effects'), bottles);
const leaderboard = initLeaderboard(siteConfig.episodes);
const arrowSteps = new Map([['ArrowLeft', -1], ['ArrowRight', 1], ['ArrowUp', -4], ['ArrowDown', 4]]);
let broken = 0;
let startedAt = null;
let frame = 0;
let best = null;
let alias = null;

try {
  const saved = Number(localStorage.getItem(storageKey));
  if (Number.isFinite(saved) && saved > 0) best = saved;
} catch {
  // A blocked local store still allows the current session to keep a record.
}

function formatTime(milliseconds) {
  return `${(milliseconds / 1000).toFixed(1)} s`;
}

function renderRecord() {
  record.textContent = best === null ? '—' : formatTime(best);
}

function tick(now) {
  const value = formatTime(Math.max(0, now - startedAt));
  if (timer.textContent !== value) timer.textContent = value;
  frame = requestAnimationFrame(tick);
}

function finishRound(now) {
  cancelAnimationFrame(frame);
  const elapsed = Math.max(1, now - startedAt);
  timer.textContent = formatTime(elapsed);
  const newRecord = best === null || elapsed < best;
  if (newRecord) {
    best = elapsed;
    renderRecord();
    try { localStorage.setItem(storageKey, String(best)); } catch {
      // The record is still displayed for the current session.
    }
  }
  status.textContent = `¡Ronda completa en ${formatTime(elapsed)}!${newRecord ? ' Nuevo récord.' : ''}`;
  leaderboard?.finish();
}

playerName.addEventListener('input', () => playerName.setCustomValidity(''));

startForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (alias !== null) return;

  const name = playerName.value.trim().replace(/\s+/g, ' ');
  if (!name || name.length > playerName.maxLength) {
    playerName.setCustomValidity('Escribe un nombre de hasta 32 caracteres.');
    playerName.reportValidity();
    return;
  }

  alias = name;
  playerName.value = name;
  startForm.hidden = true;
  reset.disabled = false;
  for (const button of bottles) button.disabled = false;
  status.textContent = 'El tiempo empieza al romper la primera botella.';
  bottles[0].focus();
});

board.addEventListener('click', (event) => {
  const button = event.target.closest('.bottle');
  if (!button || button.disabled || alias === null) return;

  const now = performance.now();
  if (startedAt === null) {
    startedAt = now;
    status.textContent = 'Ronda en curso.';
    leaderboard?.start(alias);
    frame = requestAnimationFrame(tick);
  }

  const hadFocus = document.activeElement === button;
  effects.shatter(button);
  button.disabled = true;
  button.classList.add('is-broken');
  count.textContent = `${++broken} / ${bottles.length}`;
  if (broken === bottles.length) finishRound(now);

  if (hadFocus) {
    const start = bottles.indexOf(button) + 1;
    const next = [...bottles.slice(start), ...bottles.slice(0, start)].find((target) => !target.disabled);
    (next ?? reset).focus({ preventScroll: true });
  }
});

board.addEventListener('keydown', (event) => {
  const button = event.target;
  const start = bottles.indexOf(button);
  if (start < 0) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (!event.repeat) button.click();
    return;
  }

  const step = arrowSteps.get(event.key);
  if (!step) return;
  event.preventDefault();
  let index = start + step;
  while (bottles[index]?.disabled) index += step;
  if (Math.abs(step) === 1 && Math.floor(index / 4) !== Math.floor(start / 4)) return;
  bottles[index]?.focus();
});

reset.addEventListener('click', () => {
  cancelAnimationFrame(frame);
  broken = 0;
  startedAt = null;
  alias = null;
  effects.clear();
  leaderboard?.reset();
  for (const button of bottles) {
    button.disabled = true;
    button.classList.remove('is-broken');
  }
  count.textContent = `0 / ${bottles.length}`;
  timer.textContent = formatTime(0);
  status.textContent = '';
  reset.disabled = true;
  startForm.hidden = false;
  playerName.focus();
});

renderRecord();
