function initIntroVideo(video, source) {
  let visible = false;

  function syncPlayback() {
    if (!visible || document.hidden) {
      if (!video.paused) video.pause();
      return;
    }

    if (!video.paused) return;
    if (!video.hasAttribute('src')) video.src = source;
    // A rapid scroll can abort a pending play request. Keep any decoded frame visible.
    video.play().catch(() => {});
  }

  const showFrame = () => video.classList.add('has-frame');
  video.addEventListener('loadeddata', showFrame);
  video.addEventListener('playing', showFrame);
  video.addEventListener('error', () => video.classList.remove('has-frame'));
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncPlayback();
  });
  observer.observe(video.parentElement);
  document.addEventListener('visibilitychange', syncPlayback);
}

function initIntroMusic() {
  const panel = document.getElementById('pspMusic');
  const player = panel?.querySelector('iframe[data-src]');
  if (!player) return;

  panel.addEventListener('toggle', ({ newState }) => {
    if (newState === 'open') {
      player.src = player.dataset.src;
    } else {
      player.removeAttribute('src');
    }
  });
}

export function initIntro({ reduceMotion }) {
  const video = document.getElementById('introVideo');
  if (!reduceMotion && video?.dataset.src) initIntroVideo(video, video.dataset.src);
  initIntroMusic();
}
