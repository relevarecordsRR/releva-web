import { siteConfig } from './config.js';
import { initGarageHub, renderEpisode } from './features/garage.js';
import { initIntro } from './features/intro.js';
import { initNavigation } from './features/navigation.js';
import { initPlayer } from './features/player.js';
import { createCommentService } from './features/comments/application/comment-service.js';
import { createLocalComments } from './features/comments/infrastructure/local-storage.js';
import { createRemoteComments } from './features/comments/infrastructure/supabase.js';
import { initComments } from './features/comments/ui/comments.js';
import { createEpisodeApi } from './features/episodes/infrastructure/supabase.js';
import { createSiteCopyApi } from './features/site-copy/supabase.js';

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

async function initSiteCopy() {
  const api = createSiteCopyApi(siteConfig.episodes);
  if (!api) return;

  try {
    const values = await api.list();
    for (const element of document.querySelectorAll('[data-site-copy]')) {
      const value = values.get(element.dataset.siteCopy);
      if (value !== undefined) element.textContent = value;
    }
  } catch {
    // If Supabase is unavailable, the original copy is already in the HTML.
  }
}

document.getElementById('currentYear').textContent = String(new Date().getFullYear());
configureLinks();
initGarageHub(siteConfig.video);
initNavigation({ reduceMotion });
initIntro({ reduceMotion });
initBroadcast();
initSiteCopy();
initComments(createCommentService({
  local: createLocalComments(() => window.localStorage),
  remote: createRemoteComments(siteConfig.comments),
}));
