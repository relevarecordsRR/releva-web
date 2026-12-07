function createEmptyState(message = 'La frecuencia está abierta. Sé la primera persona en dejar señal.') {
  const empty = document.createElement('div');
  empty.className = 'comments-empty';
  empty.textContent = message;
  return empty;
}

function createCommentElement(comment) {
  const item = document.createElement('article');
  item.className = `comment-item${comment.pending ? ' comment-item--pending' : ''}`;

  const heading = document.createElement('div');
  heading.className = 'comment-item-heading';

  const author = document.createElement('strong');
  author.textContent = comment.author;
  heading.append(author);

  if (comment.pending) {
    const state = document.createElement('span');
    state.textContent = 'En revisión';
    heading.append(state);
  } else if (comment.created_at) {
    const time = document.createElement('time');
    time.dateTime = comment.created_at;
    time.textContent = new Intl.DateTimeFormat('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(comment.created_at));
    heading.append(time);
  }

  const body = document.createElement('p');
  body.textContent = comment.message;
  item.append(heading, body);
  return item;
}

function renderComments(container, counter, comments) {
  if (!comments.length) {
    container.replaceChildren(createEmptyState());
  } else {
    container.replaceChildren(...comments.map(createCommentElement));
  }

  const total = comments.length;
  counter.textContent = `${String(total).padStart(2, '0')} ${total === 1 ? 'MENSAJE' : 'MENSAJES'}`;
}

const feedbackByStatus = {
  pending: 'Recibido. Tu comentario aparecerá después de la revisión.',
  local: 'Comentario guardado en este dispositivo.',
  offline: 'La conexión falló; el comentario quedó guardado en este dispositivo.',
  invalid: 'Escribe tu nombre y un mensaje antes de publicar.',
  cooldown: 'Espera unos segundos antes de enviar otro mensaje.',
};

export async function initComments(service) {
  const form = document.getElementById('commentForm');
  const authorInput = document.getElementById('commentName');
  const messageInput = document.getElementById('commentText');
  const container = document.getElementById('commentsList');
  const counter = document.getElementById('commentsCount');
  const feedback = document.getElementById('commentFeedback');
  const submitButton = form?.querySelector('button[type="submit"]');
  const websiteInput = form?.elements.namedItem('website');

  if (!form || !authorInput || !messageInput || !container || !counter || !feedback || !submitButton) return;

  container.replaceChildren(createEmptyState('Cargando comentarios…'));
  const initial = await service.list();
  let comments = initial.comments;
  if (initial.offline) {
    feedback.textContent = 'No se pudo abrir la conversación en línea. Puedes seguir comentando desde este dispositivo.';
  }
  renderComments(container, counter, comments);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitButton.disabled) return;
    if (websiteInput?.value) {
      form.reset();
      return;
    }

    const draft = service.prepare(authorInput.value, messageInput.value);
    if (draft.error) {
      feedback.textContent = feedbackByStatus[draft.error];
      return;
    }

    submitButton.disabled = true;
    feedback.textContent = 'Enviando…';
    let result;
    try {
      result = await service.submit(draft);
    } catch {
      feedback.textContent = 'No se pudo guardar el comentario en este dispositivo.';
      return;
    } finally {
      submitButton.disabled = false;
    }

    comments = [result.comment, ...comments];
    renderComments(container, counter, comments);
    feedback.textContent = feedbackByStatus[result.status];
    messageInput.value = '';
    messageInput.dispatchEvent(new Event('input', { bubbles: true }));
    messageInput.focus();
  });
}

