import test from 'node:test';
import assert from 'node:assert/strict';
import { initPlayer } from '../frontend/src/features/player.js';

class Element extends EventTarget {
  constructor() {
    super();
    this.attributes = new Map();
    this.properties = new Map();
    this.style = { setProperty: (key, value) => this.properties.set(key, value) };
    this.parentElement = this;
    this.value = '0';
    this.hidden = false;
    this.textContent = '';
    this.paused = true;
    this.ended = false;
    this.currentTime = 0;
    this.duration = NaN;
    this.volume = 1;
    this.muted = false;
  }
  setAttribute(key, value) { this.attributes.set(key, value); }
  getAttribute(key) { return this.attributes.get(key) || this[key] || null; }
  querySelector(selector) { return this.children?.[selector] || null; }
  async play() { this.paused = false; this.dispatchEvent(new Event('play')); this.dispatchEvent(new Event('playing')); }
  pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
}

function setup(config = {}) {
  const ids = ['relevaVideo', 'videoEmpty', 'videoState', 'videoTime', 'carPlay', 'carPause', 'carVolume', 'volumeReadout', 'videoSeek'];
  const dom = Object.fromEntries(ids.map(id => [id, new Element()]));
  dom.videoEmpty.children = { span: new Element(), strong: new Element() };
  dom.carVolume.value = '80';
  globalThis.document = { getElementById: id => dom[id] };
  initPlayer(config);
  return dom;
}
const emit = (element, event) => element.dispatchEvent(new Event(event));

test('empty player never pretends to play', () => {
  const dom = setup();
  emit(dom.carPlay, 'click');
  assert.equal(dom.videoState.textContent, 'SIN VIDEO');
  assert.equal(dom.videoEmpty.hidden, false);
  assert.equal(dom.carPlay.getAttribute('aria-pressed'), 'false');
  assert.equal(dom.videoSeek.disabled, true);
  emit(dom.carPause, 'click');
  assert.equal(dom.videoState.textContent, 'STANDBY');
});

test('volume updates media, accessible label and knob', () => {
  const dom = setup();
  assert.equal(dom.relevaVideo.volume, .8);
  dom.carVolume.value = '25';
  emit(dom.carVolume, 'input');
  assert.equal(dom.relevaVideo.volume, .25);
  assert.equal(dom.volumeReadout.textContent, 'VOL 25');
  assert.equal(dom.carVolume.getAttribute('aria-valuetext'), '25 por ciento');
  assert.equal(dom.carVolume.properties.get('--knob-angle'), '-67.5deg');
  dom.carVolume.value = '0';
  emit(dom.carVolume, 'input');
  assert.equal(dom.relevaVideo.volume, 0);
  assert.equal(dom.volumeReadout.textContent, 'MUTE');
});

test('loaded media supports playback, pause, seeking and end state', async () => {
  const dom = setup({ src: 'test-video.mp4' });
  const video = dom.relevaVideo;
  video.duration = 120;
  emit(video, 'loadedmetadata');
  assert.equal(dom.videoSeek.disabled, false);
  assert.equal(dom.videoEmpty.hidden, true);
  emit(dom.carPlay, 'click');
  await Promise.resolve();
  assert.equal(dom.videoState.textContent, 'REPRODUCIENDO');
  assert.equal(dom.carPlay.getAttribute('aria-pressed'), 'true');
  dom.videoSeek.value = '25';
  emit(dom.videoSeek, 'input');
  assert.equal(video.currentTime, 30);
  assert.equal(dom.videoTime.textContent, '00:30 / 02:00');
  emit(dom.carPause, 'click');
  assert.equal(video.paused, true);
  assert.equal(dom.carPause.getAttribute('aria-pressed'), 'true');
  video.ended = true;
  emit(video, 'ended');
  assert.equal(dom.videoState.textContent, 'FINALIZADO');
  assert.equal(dom.carPause.getAttribute('aria-pressed'), 'false');
});

test('media failure returns to a visible, honest error state', () => {
  const dom = setup({ src: 'missing.mp4' });
  dom.videoEmpty.hidden = true;
  emit(dom.relevaVideo, 'error');
  assert.equal(dom.videoState.textContent, 'ERROR DE VIDEO');
  assert.equal(dom.videoEmpty.hidden, false);
  assert.equal(dom.videoEmpty.children.strong.textContent, 'Señal no disponible');
});
