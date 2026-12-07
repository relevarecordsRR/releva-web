function formatMediaTime(value) {
  if (!Number.isFinite(value) || value < 0) return '00:00';
  const minutes = Math.floor(value / 60).toString().padStart(2, '0');
  const seconds = Math.floor(value % 60).toString().padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export function initPlayer(videoConfig = {}) {
  const video = document.getElementById('relevaVideo');
  const empty = document.getElementById('videoEmpty');
  const state = document.getElementById('videoState');
  const time = document.getElementById('videoTime');
  const play = document.getElementById('carPlay');
  const pause = document.getElementById('carPause');
  const volume = document.getElementById('carVolume');
  const volumeReadout = document.getElementById('volumeReadout');
  const seek = document.getElementById('videoSeek');
  if (!video || !empty || !state || !time || !play || !pause || !volume) return;

  const label = empty.querySelector('span');
  const title = empty.querySelector('strong');
  if (label) label.textContent = videoConfig.label || 'RELEVA TV';
  if (title) title.textContent = videoConfig.emptyTitle || 'Señal en espera';
  if (videoConfig.poster) video.poster = videoConfig.poster;

  function hasSource() {
    return Boolean(video.currentSrc || video.getAttribute('src') || video.querySelector('source')?.src);
  }
  function updateTime() {
    time.textContent = `${formatMediaTime(video.currentTime)} / ${formatMediaTime(video.duration)}`;
    if (!seek) return;
    const canSeek = Number.isFinite(video.duration) && video.duration > 0;
    seek.disabled = !canSeek;
    seek.value = canSeek ? String((video.currentTime / video.duration) * 100) : '0';
    seek.setAttribute('aria-valuetext', `${formatMediaTime(video.currentTime)} de ${formatMediaTime(video.duration)}`);
  }
  function updateButtons() {
    play.setAttribute('aria-pressed', String(!video.paused && !video.ended));
    pause.setAttribute('aria-pressed', String(video.paused && video.currentTime > 0 && !video.ended));
  }
  function updateVolume() {
    const level = video.muted ? 0 : Math.round(video.volume * 100);
    volume.value = String(level);
    volume.setAttribute('aria-valuetext', level === 0 ? 'Silenciado' : `${level} por ciento`);
    volume.parentElement?.style.setProperty('--knob-angle', `${-135 + level * 2.7}deg`);
    if (volumeReadout) volumeReadout.textContent = level === 0 ? 'MUTE' : `VOL ${String(level).padStart(2, '0')}`;
  }
  function showError(message) {
    state.textContent = message;
    empty.hidden = false;
    if (title) title.textContent = 'Señal no disponible';
    updateButtons();
  }

  play.addEventListener('click', async () => {
    if (!hasSource()) {
      state.textContent = 'SIN VIDEO';
      if (title) title.textContent = 'Señal en espera';
      return;
    }
    try { await video.play(); }
    catch { showError('NO DISPONIBLE'); }
  });
  pause.addEventListener('click', () => {
    video.pause();
    state.textContent = hasSource() ? 'PAUSA' : 'STANDBY';
    updateButtons();
  });
  volume.addEventListener('input', () => {
    video.muted = false;
    video.volume = Math.max(0, Math.min(1, Number(volume.value) / 100));
    updateVolume();
  });
  seek?.addEventListener('input', () => {
    if (!Number.isFinite(video.duration) || video.duration <= 0) return;
    video.currentTime = (Number(seek.value) / 100) * video.duration;
    updateTime();
  });
  video.addEventListener('loadedmetadata', () => {
    empty.hidden = true;
    state.textContent = 'LISTO';
    updateTime();
  });
  video.addEventListener('playing', () => {
    empty.hidden = true;
    state.textContent = 'REPRODUCIENDO';
    updateButtons();
  });
  video.addEventListener('play', updateButtons);
  video.addEventListener('pause', () => {
    if (hasSource() && !video.ended) state.textContent = 'PAUSA';
    updateButtons();
  });
  video.addEventListener('ended', () => {
    state.textContent = 'FINALIZADO';
    updateButtons();
  });
  video.addEventListener('waiting', () => { if (hasSource()) state.textContent = 'CARGANDO'; });
  video.addEventListener('error', () => showError('ERROR DE VIDEO'));
  video.addEventListener('timeupdate', updateTime);
  video.addEventListener('durationchange', updateTime);
  video.addEventListener('volumechange', updateVolume);
  video.volume = Number(volume.value) / 100;
  updateVolume();
  updateTime();
  updateButtons();
  // Attach listeners before setting the URL, including cached-media events.
  if (videoConfig.src) video.src = videoConfig.src;
}
