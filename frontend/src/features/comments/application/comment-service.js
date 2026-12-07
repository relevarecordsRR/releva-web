import { prepareComment } from '../domain/comment.js';

const SUBMIT_COOLDOWN_MS = 8000;

export function createCommentService({ local, remote, now = Date.now }) {
  let lastSubmission = -Infinity;

  async function list() {
    if (!remote) return { comments: local.list(), offline: false };
    try {
      return { comments: await remote.list(), offline: false };
    } catch {
      return { comments: local.list(), offline: true };
    }
  }

  function prepare(author, message) {
    const timestamp = now();
    const comment = prepareComment(author, message, timestamp);
    if (!comment) return { error: 'invalid' };
    if (timestamp - lastSubmission < SUBMIT_COOLDOWN_MS) return { error: 'cooldown' };
    return { comment, timestamp };
  }

  async function submit({ comment, timestamp }) {
    const entry = { ...comment, id: globalThis.crypto?.randomUUID?.() || String(timestamp) };
    let status = 'local';
    if (remote) {
      try {
        await remote.add(entry);
        lastSubmission = timestamp;
        return { comment: { ...entry, pending: true }, status: 'pending' };
      } catch {
        status = 'offline';
      }
    }

    local.add(entry);
    lastSubmission = timestamp;
    return { comment: entry, status };
  }

  return { list, prepare, submit };
}
