import { COMMENT_LIMIT } from '../domain/comment.js';

const LOCAL_STORAGE_KEY = 'releva-comments-v1';

export function createLocalComments(getStorage) {
  function list() {
    try {
      const comments = JSON.parse(getStorage().getItem(LOCAL_STORAGE_KEY) || '[]');
      return Array.isArray(comments) ? comments : [];
    } catch {
      return [];
    }
  }

  function add(comment) {
    const comments = [comment, ...list()].slice(0, COMMENT_LIMIT);
    getStorage().setItem(LOCAL_STORAGE_KEY, JSON.stringify(comments));
  }

  return { list, add };
}
