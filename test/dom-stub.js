// Minimal stand-in for the browser so the real main.js can run under node.
// Call install() before importing src/main.js; it returns helpers to drive the game loop.
export function install({ search = '', touchKeys = [], stored = null } = {}) {
  const handlers = {}, storage = { value: stored, writes: 0 };
  let raf = null, now = 0;
  const ctxStub = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
  const mkCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => ctxStub });
  const buttons = touchKeys.map((key) => ({ dataset: { key }, on: {}, addEventListener(n, f) { this.on[n] = f; } }));
  globalThis.document = { getElementById: mkCanvas, createElement: mkCanvas, querySelectorAll: () => buttons };
  globalThis.window = { innerWidth: 800, innerHeight: 600, location: { search }, addEventListener: (n, f) => (handlers[n] ||= []).push(f) };
  globalThis.requestAnimationFrame = (f) => { raf = f; };
  globalThis.localStorage = { getItem: () => storage.value, setItem: (_, v) => { storage.value = v; storage.writes++; } };

  const frames = (n) => { for (let i = 0; i < n; i++) { now += 1000 / 60; raf(now); } };
  const key = (type, code) => handlers[type].forEach((f) => f({ code, preventDefault() {} }));
  const tap = (code) => { key('keydown', code); frames(2); key('keyup', code); };
  const touch = (name, type) => buttons.find((b) => b.dataset.key === name).on[type]({ preventDefault() {} });
  return { frames, key, tap, touch, storage };
}
