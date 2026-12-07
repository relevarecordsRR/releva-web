export function renderEpisode(hub, { seriesTitle, episodeNumber, episodeTitle }) {
  const series = hub.querySelector('#seriesTitle');
  const episode = hub.querySelector('#episodeTitle');
  if (series && seriesTitle?.trim()) series.textContent = seriesTitle.trim();
  if (!episode) return;

  const chapter = Number.isInteger(episodeNumber) && episodeNumber > 0
    ? `Capítulo ${String(episodeNumber).padStart(2, '0')}`
    : '';
  const summary = [chapter, episodeTitle?.trim()].filter(Boolean).join(' · ');
  episode.textContent = summary;
  episode.hidden = !summary;
}

export function initGarageHub(video = {}) {
  const hub = document.getElementById('relevaHub');
  if (!hub) return;
  renderEpisode(hub, video);

  if (!('IntersectionObserver' in window)) hub.classList.add('is-powered');
  else {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      hub.classList.add('is-powered');
      observer.disconnect();
    }, { threshold: 0 });
    observer.observe(hub);
  }
  const field = document.getElementById('commentText');
  const count = document.getElementById('commentLength');
  const updateCount = () => { if (field && count) count.textContent = `${field.value.length} / 280`; };
  field?.addEventListener('input', updateCount);
  field?.addEventListener('focus', updateCount);
  document.getElementById('commentForm')?.addEventListener('reset', () => queueMicrotask(updateCount));
  updateCount();
}
