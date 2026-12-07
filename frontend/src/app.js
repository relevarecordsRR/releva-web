import { siteConfig } from './config.js';
import { initAmbientAudio } from './features/ambient-audio.js';
import { initGarageHub, renderEpisode } from './features/garage.js';
import { initNavigation } from './features/navigation.js';
import { initPlayer } from './features/player.js';
import { createCommentService } from './features/comments/application/comment-service.js';
import { createLocalComments } from './features/comments/infrastructure/local-storage.js';
import { createRemoteComments } from './features/comments/infrastructure/supabase.js';
import { initComments } from './features/comments/ui/comments.js';
import { createEpisodeApi } from './features/episodes/infrastructure/supabase.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function configureLinks() {
  document.querySelectorAll('[data-config-link]').forEach((link) => {
    const url = siteConfig.links[link.dataset.configLink];
    if (!url) return;

    link.href = url;
    link.hidden = false;
    if (/^https?:\/\//.test(url)) {
      link.target = '_blank';
      link.rel = 'noreferrer';
    }
  });
}

function hideLoadingScreen() {
  document.getElementById('loading')?.classList.add('hide');
}


function supportsWebGL() {
  try {
    const probe = document.createElement('canvas');
    const context = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!context) return false;
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function initStaticIntro() {
  document.body.classList.add('intro-static');

  const stageWrap = document.querySelector('.stage-wrap');
  const captions = [0, 1, 2, 3, 4, 5].map((index) => document.getElementById(`cap${index}`));
  const hudFill = document.getElementById('hudFill');
  const hudLabel = document.getElementById('hudLabel');
  const scrollHint = document.getElementById('scrollHint');
  const skipIntro = document.getElementById('skipIntro');
  const breaks = [0, 0.18, 0.36, 0.54, 0.72, 0.965];

  function updateFallbackProgress() {
    if (!stageWrap) return;
    const total = Math.max(1, stageWrap.offsetHeight - window.innerHeight);
    const progress = Math.max(0, Math.min(1, -stageWrap.getBoundingClientRect().top / total));
    let activeCaption = 0;
    breaks.forEach((point, index) => {
      if (progress >= point) activeCaption = index;
    });
    captions.forEach((caption, index) => caption?.classList.toggle('show', index === activeCaption));
    if (hudFill) hudFill.style.width = `${Math.round(progress * 100)}%`;
    if (hudLabel) hudLabel.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
    if (scrollHint) scrollHint.style.opacity = progress > 0.08 ? String(Math.max(0, 1 - progress * 2.4)) : '1';
    if (skipIntro) {
      skipIntro.style.opacity = progress > 0.94 ? '0' : '1';
      skipIntro.style.pointerEvents = progress > 0.94 ? 'none' : 'auto';
    }
  }

  window.addEventListener('scroll', updateFallbackProgress, { passive: true });
  window.addEventListener('resize', updateFallbackProgress);
  updateFallbackProgress();
  hideLoadingScreen();
}

async function initBroadcast() {
  const api = createEpisodeApi(siteConfig.episodes);
  let video = siteConfig.video;
  if (api) {
    try {
      const episode = await api.latest();
      if (episode) {
        video = { ...video, poster: '', ...episode };
        renderEpisode(document.getElementById('relevaHub'), video);
      }
    } catch (error) {
      console.warn('Se usará el video configurado localmente.', error);
    }
  }
  initPlayer(video);
}

document.getElementById('currentYear').textContent = String(new Date().getFullYear());
configureLinks();
initGarageHub(siteConfig.video);
initNavigation({ reduceMotion });
initBroadcast();
initAmbientAudio();
initComments(createCommentService({
  local: createLocalComments(() => window.localStorage),
  remote: createRemoteComments(siteConfig.comments),
}));

if (supportsWebGL()) {
  import('./features/intro.js').catch(initStaticIntro);
} else {
  initStaticIntro();
}

window.setTimeout(hideLoadingScreen, 9000);
