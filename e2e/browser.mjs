// End-to-end checks in a real browser, for the things the stub DOM in test/ cannot see: real audio,
// a real canvas, fullscreen, tab visibility and touch. Run with `npm run test:browser`.
//
// Needs Chrome or Chromium (set CHROME_PATH if it is somewhere unusual). Without one the tests are
// skipped on a developer's machine and fail in CI, where the browser is expected to be there.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch, serve, sleep } from './chrome.mjs';

const chromePath = findChrome();
if (!chromePath && process.env.CI) throw new Error('No Chrome found for the browser tests. Set CHROME_PATH.');
const opts = { skip: chromePath ? false : 'no Chrome or Chromium found (set CHROME_PATH)', timeout: 90000 };

let site, page;

// Runs in the page before the game's own code: lets the tests see the audio the game creates.
const INSTRUMENT = `(() => {
  const AC = window.AudioContext;
  const gain = AC.prototype.createGain, decode = AC.prototype.decodeAudioData;
  window.__gains = []; window.__tracks = [];
  AC.prototype.createGain = function () { const g = gain.call(this); if (!window.__gains.length) window.__ctx = this; window.__gains.push(g); return g; }; // the first gain made is the master volume
  AC.prototype.decodeAudioData = function (...a) { return decode.apply(this, a).then((b) => { window.__tracks.push(new WeakRef(b)); return b; }); };
  window.__held = () => window.__tracks.filter((r) => r.deref()).length; // decoded tracks still in memory
  window.__game = () => import('./src/main.js');   // the same module instances the page itself is running
  window.__audio = () => import('./src/audio.js');
})();`;

const state = () => page.evaluate('__game().then((m) => m.game.state)');
const masterVolume = () => page.evaluate('__gains[0].gain.value');
const load = async (query = '') => {
  page.errors.length = 0;
  await page.send('Page.navigate', { url: site.url + query });
  await page.waitFor('window.__gains && window.__gains.length > 0 && document.readyState === "complete"', 'the game to boot');
  await page.waitFor('__game().then((m) => m.game.t > 5)', 'the game loop to run');
};
// From the title screen to driving on stage 1.
const startDriving = async () => {
  await page.key('Enter');
  await page.waitFor('__game().then((m) => m.game.state === "select")', 'truck select');
  await sleep(300); // the select screen ignores Enter for its first few frames
  await page.key('Enter');
  await page.waitFor('__game().then((m) => m.game.state === "play")', 'the stage to start', 20000);
};
const noErrors = () => assert.deepEqual(page.errors, [], 'the page reported errors');

before(async () => {
  if (!chromePath) return;
  site = await serve(join(dirname(fileURLToPath(import.meta.url)), '..'));
  page = await launch(chromePath);
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: INSTRUMENT });
});
after(async () => { await page?.close(); site?.close(); });

test('the game boots to the title screen with no errors', opts, async () => {
  await load();
  assert.equal(await state(), 'title');
  const canvas = await page.evaluate('(() => { const c = document.getElementById("game"); return { w: c.width, h: c.height }; })()');
  assert.ok(canvas.w >= 480 && canvas.h >= 270 && canvas.w / canvas.h === 480 / 270, JSON.stringify(canvas));
  noErrors();
});

test('every stage draws on a real canvas from end to end with no errors', opts, async () => {
  await load('?stage=1');
  const count = await page.evaluate('import("./src/stages.js").then((m) => m.STAGES.length)');
  for (let i = 0; i < count; i++) {
    await page.evaluate(`__game().then((m) => (m.startStage(${i}), 1))`);
    await sleep(1100); // the intro card ignores Enter for its first second
    await page.key('Enter');
    await page.waitFor('__game().then((m) => m.game.state === "play")', `stage ${i + 1} to start`);
    // Move the truck along the road in jumps, so every stretch of the stage passes through the view.
    const drawn = await page.evaluate(`__game().then(async (m) => {
      const w = m.game.world, tr = w.truck; let n = 0;
      for (let x = 100; x < w.terrain.finishX - 40; x += 110) {
        Object.assign(tr, { x, vx: 0 });
        for (const wh of [tr.rear, tr.front]) Object.assign(wh, { y: w.groundY(x) - 5, vy: 0, b: w.groundY(x) - 7, bv: 0 });
        w.cargo.v = 0;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        n++;
      }
      return n;
    })`);
    assert.ok(drawn > 10, `stage ${i + 1} drew ${drawn} views`);
    assert.equal(await state(), 'play', `stage ${i + 1}`);
    assert.deepEqual(page.errors, [], `stage ${i + 1} reported errors`);
  }
});

test('the first key press unlocks audio, and M mutes and unmutes the master volume', opts, async () => {
  await load();
  await page.key('ArrowUp'); // does nothing on the title screen except count as the first input
  await page.waitFor('__ctx.state === "running"', 'the audio context to start');
  assert.equal(await masterVolume(), 0.5);
  await page.key('KeyM');
  await page.waitFor('__gains[0].gain.value === 0', 'mute');
  await page.key('KeyM');
  await page.waitFor('__gains[0].gain.value === 0.5', 'unmute');
  noErrors();
});

test('hiding the tab silences the game and pauses the run; showing it restores sound but stays paused', opts, async () => {
  await load();
  await startDriving();
  await page.waitFor('__ctx.state === "running"', 'audio running');
  const hide = (hidden) => page.evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => ${hidden} }); document.dispatchEvent(new Event('visibilitychange')); 1`);
  await hide(true);
  await page.waitFor('__ctx.state === "suspended"', 'audio to stop');
  assert.equal(await state(), 'paused');
  await hide(false);
  await page.waitFor('__ctx.state === "running"', 'audio to come back');
  assert.equal(await state(), 'paused');
  await page.key('Enter');
  assert.equal(await state(), 'play');
  noErrors();
});

test('F enters and leaves fullscreen', opts, async () => {
  await load();
  assert.equal(await page.evaluate('!!document.fullscreenElement'), false);
  await page.key('KeyF');
  await page.waitFor('!!document.fullscreenElement', 'fullscreen on');
  await page.key('KeyF');
  await page.waitFor('!document.fullscreenElement', 'fullscreen off');
  assert.equal(await state(), 'title');
  noErrors();
});

test('recorded music plays, and only one decoded track is kept however many stages are visited', opts, async () => {
  await load();
  await page.key('ArrowUp');
  await page.waitFor('__audio().then((a) => a.musicState().playing && a.musicState().track === "title")', 'the title track to play', 30000);
  for (const i of [0, 1, 2]) {
    await page.evaluate(`__game().then((m) => (m.startStage(${i}), 1))`);
    await sleep(1100);
    await page.key('Enter');
    await page.waitFor(`__audio().then((a) => a.musicState().playing && a.musicState().track === "level${i + 1}")`, `the stage ${i + 1} track to play`, 30000);
  }
  assert.equal(await page.evaluate('__tracks.length'), 4, 'four tracks were decoded along the way');
  let held = 0;
  for (let n = 0; n < 40; n++) { // garbage collection is not instant: ask, look, ask again
    await page.send('HeapProfiler.collectGarbage');
    held = await page.evaluate('__held()');
    if (held === 1) break;
    await sleep(250);
  }
  assert.equal(held, 1, 'decoded tracks still in memory');
  noErrors();
});

test('on a phone-sized touch screen the buttons fit side by side, and tapping MUTE mutes', opts, async () => {
  await page.send('Emulation.setDeviceMetricsOverride', { width: 640, height: 360, deviceScaleFactor: 2, mobile: true });
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  try {
    await load();
    const boxes = await page.evaluate(`[...document.querySelectorAll('#touch button')].filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return { key: b.dataset.key, left: r.left, right: r.right, top: r.top, bottom: r.bottom }; })`);
    assert.deepEqual(boxes.map((b) => b.key), ['brake', 'handbrake', 'quit', 'fullscreen', 'mute', 'up', 'down', 'start', 'throttle']);
    boxes.forEach((b, i) => {
      assert.ok(b.left >= 0 && b.right <= 640 && b.bottom <= 360, `${b.key} is on screen`);
      if (i) assert.ok(b.left >= boxes[i - 1].right, `${b.key} does not overlap ${boxes[i - 1].key}`);
    });
    const mute = boxes.find((b) => b.key === 'mute'), at = { x: (mute.left + mute.right) / 2, y: (mute.top + mute.bottom) / 2 };
    const tap = async () => { await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] }); await sleep(100); await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    await tap();
    await page.waitFor('__gains[0].gain.value === 0', 'mute by touch');
    await tap();
    await page.waitFor('__gains[0].gain.value === 0.5', 'unmute by touch');
    noErrors();
  } finally {
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
});
