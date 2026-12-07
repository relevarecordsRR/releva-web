import assert from 'node:assert/strict';
import test from 'node:test';
import { readEpisodeDraft } from '../frontend/src/features/episodes/domain/episode.js';
import { createEpisodeApi } from '../frontend/src/features/episodes/infrastructure/supabase.js';
import { createEpisodeUploader } from '../frontend/src/features/episodes/infrastructure/upload.js';

const config = { supabaseUrl: 'https://example.supabase.co', supabasePublishableKey: 'public-test-key' };
const episode = { id: 'episode-1', series_title: 'La oficina', episode_number: 1, episode_title: 'El piloto' };

test('episode drafts require an MP4 and all three metadata fields', () => {
  const fields = new Map([['series', ' La oficina '], ['number', '1'], ['title', 'El piloto']]);
  const file = new File(['video'], 'piloto.mp4', { type: 'video/mp4' });
  const { id, ...metadata } = episode;
  assert.deepEqual(readEpisodeDraft(fields, file), { ...metadata, file });
  assert.throws(() => readEpisodeDraft(fields, new File(['text'], 'piloto.txt')), /MP4/);
  fields.set('number', '1.5');
  assert.throws(() => readEpisodeDraft(fields, file), /número/);
  fields.set('number', '1');
  fields.set('title', '  ');
  assert.throws(() => readEpisodeDraft(fields, file), /nombre/);
});

test('the public player requests published episodes and uses the selected row for both display and video', async () => {
  const api = createEpisodeApi(config, async (url, options) => {
    assert.equal(new URL(url).searchParams.get('published_at'), 'not.is.null');
    assert.equal(new URL(url).searchParams.get('order'), 'published_at.desc,id.desc');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.headers.Authorization, undefined);
    return Response.json([episode]);
  });
  assert.deepEqual(await api.latest(), {
    seriesTitle: 'La oficina',
    episodeNumber: 1,
    episodeTitle: 'El piloto',
    src: 'https://example.supabase.co/storage/v1/object/public/releva-episodes/episode-1.mp4',
  });
});

test('the panel verifies app metadata and never overwrites an already-published episode', async () => {
  const api = createEpisodeApi(config, async (url, options) => {
    if (url.includes('/auth/')) {
      return Response.json({ user: { user_metadata: { releva_admin: true }, app_metadata: {} } });
    }
    assert.equal(options.headers.Authorization, 'Bearer test-admin');
    assert.equal(options.method, undefined);
    return Response.json([{ ...episode, published_at: '2026-12-06T00:00:00Z' }]);
  });
  await assert.rejects(api.authenticate('password', { email: 'test@example.test', password: 'test' }), /acceso/);
  await assert.rejects(api.reserveEpisode(episode, 'test-admin'), /ya está publicado/);
});

test('an interrupted MP4 upload continues from the offset confirmed by storage', async () => {
  const uploadEndpoint = 'https://example.storage.supabase.co/storage/v1/upload/resumable';
  const uploadUrl = `${uploadEndpoint}/test-file`;
  const chunkSize = 6 * 1024 * 1024;
  const file = new File([new Uint8Array(chunkSize + 18)], 'piloto.mp4', { type: 'video/mp4' });
  const attempts = [];
  let offset = 0;
  let disconnected = false;
  const upload = createEpisodeUploader({ uploadEndpoint, key: 'public-test-key' }, async () => 'test-admin', async (url, options) => {
    const { method, headers } = options;
    attempts.push(method);
    assert.equal(headers.Authorization, 'Bearer test-admin');
    if (method === 'POST') {
      assert.equal(headers['Upload-Length'], String(file.size));
      assert.equal(url, uploadEndpoint);
      return new Response(null, { status: 201, headers: { Location: uploadUrl } });
    }
    assert.equal(url, uploadUrl);
    if (method === 'HEAD') return new Response(null, { headers: { 'Upload-Offset': String(offset) } });
    assert.equal(Number(headers['Upload-Offset']), offset);
    if (offset === chunkSize && !disconnected) {
      disconnected = true;
      throw new TypeError('Interrupted connection');
    }
    offset += options.body.size;
    return new Response(null, { status: 204, headers: { 'Upload-Offset': String(offset) } });
  });

  const offsets = [];
  const report = (written) => offsets.push(written);
  await assert.rejects(upload(episode.id, file, report), /Interrupted/);
  await upload(episode.id, file, report);
  assert.deepEqual(attempts, ['POST', 'PATCH', 'PATCH', 'HEAD', 'PATCH']);
  assert.deepEqual(offsets, [0, chunkSize, chunkSize, file.size]);
});
