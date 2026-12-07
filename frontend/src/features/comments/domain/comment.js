export const COMMENT_LIMIT = 50;

export function prepareComment(authorInput, messageInput, now) {
  const author = authorInput.trim().slice(0, 32);
  const message = messageInput.trim().slice(0, 280);
  if (!author || message.length < 2) return null;
  return { author, message, created_at: new Date(now).toISOString() };
}
