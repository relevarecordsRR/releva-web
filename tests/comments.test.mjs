import assert from 'node:assert/strict';
import test from 'node:test';
import { createCommentService } from '../frontend/src/features/comments/application/comment-service.js';
import { createLocalComments } from '../frontend/src/features/comments/infrastructure/local-storage.js';
import { createRemoteComments } from '../frontend/src/features/comments/infrastructure/supabase.js';

const saved = { id: 'existing', author: 'Felik', message: 'Señal guardada', created_at: '2026-11-15T00:00:00.000Z' };

function createStorage() {
  const records = new Map([['releva-comments-v1', JSON.stringify([saved])]]);
  return createLocalComments(() => ({
    getItem: (name) => records.get(name),
    setItem: (name, data) => records.set(name, data),
  }));
}

test('local comments preserve existing records, validate submissions and enforce cooldown', async () => {
  const local = createStorage();
  let time = 0;
  const service = createCommentService({ local, now: () => time });

  assert.deepEqual(await service.list(), { comments: [saved], offline: false });
  assert.deepEqual(service.prepare('  ', 'hola'), { error: 'invalid' });

  const result = await service.submit(service.prepare('  c4rlo ', ' hola '));
  assert.equal(result.status, 'local');
  assert.equal(result.comment.author, 'c4rlo');
  assert.equal(result.comment.message, 'hola');
  assert.deepEqual((await service.list()).comments, [result.comment, saved]);

  time = 7999;
  assert.deepEqual(service.prepare('c4rlo', 'otro'), { error: 'cooldown' });
  time = 8000;
  assert.ok(service.prepare('c4rlo', 'otro').comment);
});

test('Supabase reads approved comments and submits fields accepted for moderation', async () => {
  const calls = [];
  const config = { supabaseUrl: 'https://example.test/', supabaseAnonKey: 'anon', table: 'comments' };
  const remote = createRemoteComments(config, async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => [saved] };
  });
  const local = createStorage();
  const service = createCommentService({ local, remote });

  assert.deepEqual(await service.list(), { comments: [saved], offline: false });
  assert.equal(new URL(calls[0].url).searchParams.get('approved'), 'eq.true');

  const result = await service.submit(service.prepare('Releva', 'Hola'));
  assert.equal(result.status, 'pending');
  assert.equal(result.comment.pending, true);
  assert.equal(calls[1].options.method, 'POST');
  assert.deepEqual(JSON.parse(calls[1].options.body), { author: 'Releva', message: 'Hola' });
  assert.deepEqual(local.list(), [saved]);
});

test('remote failures fall back to local storage without caching public records', async () => {
  const broken = async () => { throw new Error('offline'); };
  const local = createStorage();
  const remote = { list: async () => [{ ...saved, id: 'remote' }], add: broken };
  const service = createCommentService({ local, remote });

  assert.equal((await service.list()).comments[0].id, 'remote');
  const result = await service.submit(service.prepare('Releva', 'Sin conexión'));
  assert.equal(result.status, 'offline');
  assert.deepEqual(local.list(), [result.comment, saved]);

  remote.list = broken;
  assert.deepEqual(await service.list(), { comments: [result.comment, saved], offline: true });
});
