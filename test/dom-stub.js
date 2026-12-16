// Minimal stand-in for the browser so the real main.js can run under node.
// Call install() before importing src/main.js; it returns helpers to drive the game loop.
export function install({ search = '', touchKeys = [], stored = null } = {}) {
  const handlers = {},
    docHandlers = {},
    storage = { value: stored, writes: 0 };
  let raf = null,
    now = 0;
  const ctxStub = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
  const mkCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => ctxStub });
  const buttons = touchKeys.map((key) => ({
    dataset: { key },
    on: {},
    attrs: {},
    addEventListener(n, f) {
      this.on[n] = f;
    },
    setAttribute(k, v) {
      this.attrs[k] = v;
    },
  }));
  const root = {
    requestFullscreen() {
      document.fullscreenElement = root;
      return Promise.resolve();
    },
  };
  globalThis.document = {
    documentElement: root,
    fullscreenElement: null,
    exitFullscreen() {
      document.fullscreenElement = null;
      return Promise.resolve();
    },
    hidden: false,
    getElementById: mkCanvas,
    createElement: mkCanvas,
    // understands the two selectors the game uses: [data-key] and [data-key="name"]
    querySelectorAll: (sel) => {
      const name = /\[data-key="?([\w-]+)"?\]/.exec(sel)?.[1];
      return name ? buttons.filter((b) => b.dataset.key === name) : buttons;
    },
    addEventListener: (n, f) => (docHandlers[n] ||= []).push(f),
  };
  globalThis.window = {
    innerWidth: 800,
    innerHeight: 600,
    location: { search },
    addEventListener: (n, f) => (handlers[n] ||= []).push(f),
  };
  globalThis.requestAnimationFrame = (f) => {
    raf = f;
  };
  globalThis.localStorage = {
    getItem: () => storage.value,
    setItem: (_, v) => {
      storage.value = v;
      storage.writes++;
    },
  };

  const frames = (n) => {
    for (let i = 0; i < n; i++) {
      now += 1000 / 60;
      raf(now);
    }
  };
  const key = (type, code) => handlers[type].forEach((f) => f({ code, preventDefault() {} }));
  const event = (type, e) => handlers[type].forEach((f) => f(e));
  const tap = (code) => {
    key('keydown', code);
    frames(2);
    key('keyup', code);
  };
  const touch = (name, type) => buttons.find((b) => b.dataset.key === name).on[type]({ preventDefault() {} });
  const hide = (hidden) => {
    document.hidden = hidden;
    (docHandlers.visibilitychange || []).forEach((f) => f());
  }; // switch tab away / back
  const button = (name) => buttons.find((b) => b.dataset.key === name);
  return { frames, key, event, tap, touch, button, hide, storage };
}
