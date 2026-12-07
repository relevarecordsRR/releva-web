import { siteConfig } from '../../../config.js';
import { readEpisodeDraft } from '../domain/episode.js';
import { createEpisodeApi } from '../infrastructure/supabase.js';
import { createEpisodeUploader } from '../infrastructure/upload.js';

const status = document.getElementById('panelStatus');
const login = document.getElementById('signIn');
const form = document.getElementById('episodeForm');
const signOut = document.getElementById('signOut');
const progress = document.getElementById('uploadProgress');
const api = createEpisodeApi(siteConfig.episodes);

if (api) {
  startPanel(api);
} else {
  status.textContent = 'Configura Supabase para habilitar el panel de capítulos.';
}

function startPanel(api) {
  let session;
  let staged;
  const upload = createEpisodeUploader(api, getToken);
  login.hidden = false;
  status.textContent = 'Inicia sesión con tu cuenta de Releva.';

  function setSession(value) {
    session = { ...value, expiresAt: value.expires_at ?? Date.now() / 1000 + value.expires_in };
  }

  async function getToken() {
    if (session.expiresAt - Date.now() / 1000 < 60) {
      setSession(await api.authenticate('refresh_token', { refresh_token: session.refresh_token }));
    }
    return session.access_token;
  }

  async function submit(button, task) {
    if (button.disabled) return;
    button.disabled = true;
    try {
      await task();
    } catch (error) {
      status.textContent = error instanceof TypeError
        ? 'Se interrumpió la conexión. Intenta de nuevo.'
        : error.message;
    } finally {
      button.disabled = false;
    }
  }

  login.addEventListener('submit', (event) => {
    event.preventDefault();
    submit(login.querySelector('button'), async () => {
      status.textContent = 'Verificando acceso…';
      const credentials = new FormData(login);
      login.elements.password.value = '';
      setSession(await api.authenticate('password', {
        email: credentials.get('email').trim(),
        password: credentials.get('password'),
      }));
      login.hidden = true;
      form.hidden = false;
      signOut.hidden = false;
      status.textContent = '';
      form.elements.series.focus();
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit(form.querySelector('button'), async () => {
      const draft = readEpisodeDraft(new FormData(form), form.elements.video.files[0]);
      const signature = JSON.stringify([draft.series_title, draft.episode_number, draft.episode_title]);
      signOut.disabled = true;
      progress.hidden = true;
      try {
        status.textContent = 'Guardando datos del capítulo…';
        if (staged?.signature !== signature) {
          const episode = await api.reserveEpisode(draft, await getToken());
          staged = { signature, id: episode.id };
        }
        if (!await api.publish(staged.id, await getToken())) {
          progress.value = 0;
          progress.hidden = false;
          status.textContent = 'Subiendo video…';
          await upload(staged.id, draft.file, (bytes, total) => {
            progress.value = Math.floor(bytes / total * 100);
          });
          status.textContent = 'Publicando capítulo…';
          if (!await api.publish(staged.id, await getToken())) {
            throw new Error('La publicación sigue pendiente. Intenta de nuevo.');
          }
        }

        status.textContent = `Publicado: ${draft.series_title} · Capítulo ${draft.episode_number} · ${draft.episode_title}`;
        progress.hidden = true;
        staged = null;
        form.reset();
      } finally {
        signOut.disabled = false;
      }
    });
  });

  signOut.addEventListener('click', () => {
    submit(signOut, async () => {
      form.hidden = true;
      signOut.hidden = true;
      login.hidden = false;
      const token = session.access_token;
      session = null;
      status.textContent = 'Sesión cerrada.';
      await api.signOut(token);
    });
  });
}
