// Recorded music: only the track in use stays decoded, so memory does not grow as the run goes on.
// Runs the real audio.js against a stand-in AudioContext and fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from './dom-stub.js';

const dom = install();
const fetched = [];
const anything = () =>
  new Proxy(function () {}, { get: (t, k) => (k in t ? t[k] : (t[k] = anything())), apply: () => anything() });
const buffer = (len) => ({
  sampleRate: 8000,
  duration: len / 8000,
  getChannelData: () => new Float32Array(len).fill(0.5),
});
window.AudioContext = class {
  state = 'running';
  currentTime = 0;
  sampleRate = 8000;
  destination = {};
  createGain() {
    return anything();
  }
  createOscillator() {
    return anything();
  }
  createBiquadFilter() {
    return anything();
  }
  createBufferSource() {
    return anything();
  }
  createBuffer(_, len) {
    return buffer(len);
  }
  decodeAudioData() {
    return Promise.resolve(buffer(64));
  }
  resume() {}
  suspend() {}
};
globalThis.fetch = async (url) => {
  fetched.push(url);
  return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
};

const { game, startStage } = await import('../src/main.js');
const { musicState } = await import('../src/audio.js');
const settle = () => new Promise((r) => setImmediate(r)); // let fetch and decode promises finish
const count = (name) => fetched.filter((u) => u === `music/${name}.ogg`).length;

test('the title track is decoded and playing at boot', async () => {
  dom.frames(5);
  await settle();
  assert.deepEqual(musicState().decoded, ['title']);
  assert.equal(musicState().playing, true);
});

test('starting a stage lets the title track go and keeps only the stage track', async () => {
  dom.tap('Enter');
  dom.frames(12);
  dom.tap('Enter'); // title -> truck select -> stage intro
  await settle();
  assert.deepEqual(musicState().decoded, ['level1']);
  dom.frames(200);
  await settle();
  assert.equal(game.state, 'play');
  assert.equal(musicState().track, 'level1');
  assert.equal(musicState().playing, true);
});

test('retrying the same stage reuses its track without fetching it again', async () => {
  assert.equal(count('level1'), 1);
  startStage(0);
  dom.frames(200);
  await settle();
  assert.equal(game.state, 'play');
  assert.equal(count('level1'), 1);
  assert.equal(musicState().playing, true);
});

test('however many stages are played, only one track is ever held', async () => {
  for (let i = 1; i < 6; i++) {
    startStage(i);
    dom.frames(200);
    await settle();
    assert.deepEqual(musicState().decoded, [`level${i + 1}`]);
    assert.equal(musicState().playing, true);
  }
});

test('going back to the title fetches its track afresh and drops the stage track', async () => {
  dom.tap('Escape');
  dom.frames(12);
  dom.tap('Enter'); // quit dialog -> yes
  await settle();
  assert.equal(game.state, 'title');
  assert.deepEqual(musicState().decoded, ['title']);
  assert.equal(count('title'), 2);
  assert.equal(musicState().playing, true);
});
