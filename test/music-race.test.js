// Asking for the same track twice while it is still loading must start it once, not twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from './dom-stub.js';

install();
const sources = []; // every music source the game creates: { started, stopped }
const decodes = []; // decodes waiting to be let through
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
  createBuffer(_, len) {
    return buffer(len);
  }
  createBufferSource() {
    const s = {
      started: 0,
      stopped: 0,
      connect() {},
      disconnect() {},
      start: () => s.started++,
      stop: () => s.stopped++,
    };
    sources.push(s);
    return s;
  }
  decodeAudioData() {
    return new Promise((done) => decodes.push(() => done(buffer(64)))); // held until the test lets it finish
  }
  resume() {}
  suspend() {}
};
globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });

const { initAudio, playMusic, stopMusic } = await import('../src/audio.js');
const settle = () => new Promise((r) => setImmediate(r));
const finishDecodes = async () => {
  await settle();
  decodes.splice(0).forEach((go) => go());
  await settle();
};
const playing = () => sources.filter((s) => s.started > s.stopped);

test('the same track asked for twice while loading plays once, and stopping it leaves nothing playing', async () => {
  initAudio();
  playMusic('title');
  playMusic('title'); // as when the player goes title -> truck select -> back to title before it has loaded
  await finishDecodes();
  assert.equal(playing().length, 1, 'one copy of the track is playing');
  stopMusic();
  assert.equal(playing().length, 0, 'and none after it is stopped');
});

test('a track stopped while it was still loading never starts', async () => {
  sources.length = 0;
  playMusic('level2');
  stopMusic();
  await finishDecodes();
  assert.equal(playing().length, 0);
});

test('asking for one track, then another, plays only the second', async () => {
  sources.length = 0;
  playMusic('level3');
  playMusic('level4');
  await finishDecodes();
  assert.equal(playing().length, 1);
  stopMusic();
  assert.equal(playing().length, 0);
});
