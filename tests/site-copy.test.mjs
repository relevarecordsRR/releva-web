import assert from 'node:assert/strict';
import test from 'node:test';
import { changedSiteCopy, readSiteCopy, siteCopyFields } from '../frontend/src/features/site-copy/fields.js';
import { createSiteCopyApi } from '../frontend/src/features/site-copy/supabase.js';
import { renderPage } from '../scripts/render-page.mjs';

test('the homepage renders defaults and includes a destination for every editable field', () => {
  const html = renderPage();
  const keys = [...html.matchAll(/data-site-copy="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(keys.length, siteCopyFields.size);
  assert.deepEqual(new Set(keys), new Set(siteCopyFields.keys()));
  assert.doesNotMatch(html, /\{\{copy:/);
  assert.match(html, /data-site-copy="merch_title">MERCH</);
  assert.match(html, /data-site-copy="about_credits">c4rlo &amp; Felik</);
});

test('copy changes keep the defaults and other published fields intact', () => {
  const values = readSiteCopy([
    { key: 'merch_title', value: 'Releva Shop' },
    { key: 'merch_summary', value: 'x'.repeat(200) },
    { key: 'unknown', value: 'ignored' },
  ]);
  assert.deepEqual([...values], [['merch_title', 'Releva Shop']]);
  const form = new FormData();
  for (const [key, field] of siteCopyFields) form.set(key, values.get(key) ?? field.defaultValue);
  assert.deepEqual(changedSiteCopy(form, values), []);
  form.set('merch_description', '  Nuevas prendas de Releva.  ');
  assert.deepEqual(changedSiteCopy(form, values), [{ key: 'merch_description', value: 'Nuevas prendas de Releva.' }]);
  form.set('merch_title', '  ');
  assert.throws(() => changedSiteCopy(form, values), /Revisa el campo/);
});

test('the copy API reads publicly and publishes a single authenticated batch', async () => {
  const requests = [];
  const api = createSiteCopyApi({
    supabaseUrl: 'https://example.supabase.co',
    supabasePublishableKey: 'public-test-key',
  }, async (url, options) => {
    requests.push({ url: new URL(url), options });
    if (options.method === 'POST') return new Response(null, { status: 201 });
    return Response.json([{ key: 'play_title', value: 'Juegos Releva' }]);
  });
  assert.deepEqual([...await api.list()], [['play_title', 'Juegos Releva']]);
  assert.equal(requests[0].options.headers.Authorization, undefined);
  assert.equal(requests[0].options.cache, 'no-store');
  const changes = [{ key: 'blog_subtitle', value: 'Archivo Releva' }, { key: 'play_title', value: 'Juegos Releva' }];
  await assert.rejects(api.publish(changes), /Inicia sesión/);
  await api.publish(changes, 'editor-session');
  assert.equal(requests.length, 2);
  assert.equal(requests[1].url.searchParams.get('on_conflict'), 'key');
  assert.equal(requests[1].options.headers.Authorization, 'Bearer editor-session');
  assert.match(requests[1].options.headers.Prefer, /resolution=merge-duplicates/);
  assert.deepEqual(JSON.parse(requests[1].options.body), changes);
});
