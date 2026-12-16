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

// Runs in the page before the game's own code, to let the tests see the audio the game creates.
// (It is sent to the page as text, never called here.)
function instrument() {
  const AC = window.AudioContext;
  const gain = AC.prototype.createGain,
    decode = AC.prototype.decodeAudioData;
  window.__gains = [];
  window.__tracks = [];
  // the first gain made is the master volume
  AC.prototype.createGain = function () {
    const g = gain.call(this);
    if (!window.__gains.length) window.__ctx = this;
    window.__gains.push(g);
    return g;
  };
  AC.prototype.decodeAudioData = function (...a) {
    return decode.apply(this, a).then((b) => {
      window.__tracks.push(new WeakRef(b));
      return b;
    });
  };
  window.__held = () => window.__tracks.filter((r) => r.deref()).length; // decoded tracks still in memory
  window.__game = () => import('./src/main.js'); // the same module instances the page itself is running
  window.__audio = () => import('./src/audio.js');
}

// The two functions below also run in the page: where an element is on screen, and a drive along a whole stage.
function boxOf(el) {
  const r = el.getBoundingClientRect();
  return { key: el.dataset.key, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
}
// Move the truck along the road in jumps, so every stretch of the stage passes through the view.
async function sweepStage(m) {
  const w = m.game.world,
    tr = w.truck;
  let n = 0;
  for (let x = 100; x < w.terrain.finishX - 40; x += 110) {
    const gy = w.groundY(x);
    Object.assign(tr, { x, vx: 0 });
    for (const wh of [tr.rear, tr.front]) Object.assign(wh, { y: gy - 5, vy: 0, b: gy - 7, bv: 0 });
    w.cargo.v = 0;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    n++;
  }
  return n;
}

const state = () => page.evaluate('__game().then((m) => m.game.state)');
const masterVolume = () => page.evaluate('__gains[0].gain.value');
const load = async (query = '') => {
  page.errors.length = 0;
  await page.send('Page.navigate', { url: site.url + query });
  await page.waitFor(
    'window.__gains && window.__gains.length > 0 && document.readyState === "complete"',
    'the game to boot',
  );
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
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${instrument})()` });
});
after(async () => {
  await page?.close();
  site?.close();
});

test('the game boots to the title screen with no errors', opts, async () => {
  await load();
  assert.equal(await state(), 'title');
  const canvas = await page.evaluate(
    '(() => { const c = document.getElementById("game"); return { w: c.width, h: c.height }; })()',
  );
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
    const drawn = await page.evaluate(`__game().then(${sweepStage})`);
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

test(
  'a MUTED label is on screen while muted, on the title screen and while driving, and gone otherwise',
  opts,
  async () => {
    await load();
    // Count the label's yellow lettering in the corner where it is drawn, in game pixels whatever the canvas scale.
    const lettering = () =>
      page.evaluate(`(() => {
    const c = document.getElementById('game'), k = c.width / 480;
    const d = c.getContext('2d').getImageData(436 * k, 28 * k, 44 * k, 14 * k).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] === 0xfc && d[i + 1] === 0xd8 && d[i + 2] === 0x38) n++;
    return n / (k * k);
  })()`);
    const settle = () => sleep(150); // a few frames, so the canvas has been redrawn
    for (const where of ['title', 'play']) {
      if (where === 'play') await startDriving();
      await settle();
      assert.ok((await lettering()) < 12, `${where}: no label before muting`);
      await page.key('KeyM');
      await settle();
      assert.ok((await lettering()) > 40, `${where}: label shown while muted`);
      await page.key('KeyM');
      await settle();
      assert.ok((await lettering()) < 12, `${where}: label gone after unmuting`);
    }
    noErrors();
  },
);

test(
  'hiding the tab silences the game and pauses the run; showing it restores sound but stays paused',
  opts,
  async () => {
    await load();
    await startDriving();
    await page.waitFor('__ctx.state === "running"', 'audio running');
    const hide = (hidden) =>
      page.evaluate(
        `Object.defineProperty(document, 'hidden', { configurable: true, get: () => ${hidden} });
         document.dispatchEvent(new Event('visibilitychange')); 1`,
      );
    await hide(true);
    await page.waitFor('__ctx.state === "suspended"', 'audio to stop');
    assert.equal(await state(), 'paused');
    await hide(false);
    await page.waitFor('__ctx.state === "running"', 'audio to come back');
    assert.equal(await state(), 'paused');
    await page.key('Enter');
    assert.equal(await state(), 'play');
    noErrors();
  },
);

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
  await page.waitFor(
    '__audio().then((a) => a.musicState().playing && a.musicState().track === "title")',
    'the title track to play',
    30000,
  );
  for (const i of [0, 1, 2]) {
    await page.evaluate(`__game().then((m) => (m.startStage(${i}), 1))`);
    await sleep(1100);
    await page.key('Enter');
    await page.waitFor(
      `__audio().then((a) => a.musicState().playing && a.musicState().track === "level${i + 1}")`,
      `the stage ${i + 1} track to play`,
      30000,
    );
  }
  assert.equal(await page.evaluate('__tracks.length'), 4, 'four tracks were decoded along the way');
  let held = 0;
  for (let n = 0; n < 40; n++) {
    // garbage collection is not instant: ask, look, ask again
    await page.send('HeapProfiler.collectGarbage');
    held = await page.evaluate('__held()');
    if (held === 1) break;
    await sleep(250);
  }
  assert.equal(held, 1, 'decoded tracks still in memory');
  noErrors();
});

// Runs in the page: draw every frame of the ending on the real canvas, and count the colours in a few of them.
async function sweepEnding() {
  const { drawCutscene, CUTSCENE_FRAMES, BLAST, SHOT2, SHOT3, SHOT4, WHITEOUT } = await import('./src/cutscene.js');
  const canvas = document.getElementById('game'),
    g = canvas.getContext('2d');
  const colours = (f) => {
    drawCutscene(f);
    const d = new Uint32Array(g.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
    return new Set(d).size;
  };
  for (let f = 0; f < CUTSCENE_FRAMES; f++) drawCutscene(f);
  return {
    frames: CUTSCENE_FRAMES,
    burning: colours(BLAST - 30),
    flash: colours(BLAST + 1),
    hands: colours(SHOT2 + 90),
    standing: colours(SHOT3 + 100),
    kneeling: colours(SHOT3 + 480),
    mud: colours(SHOT4 + 200),
    whiteout: colours(WHITEOUT),
    end: colours(CUTSCENE_FRAMES - 1),
  };
}

test(
  'the ending cut-scene plays from ?ending, draws every frame on a real canvas, and can be skipped',
  opts,
  async () => {
    await load('?ending');
    assert.equal(await state(), 'cutscene');
    const seen = await page.evaluate(`(${sweepEnding})()`);
    assert.ok(seen.frames > 600, JSON.stringify(seen));
    assert.equal(seen.flash, 2, 'the blast is a white frame between the black bars');
    for (const shot of ['burning', 'hands', 'standing', 'kneeling', 'mud']) {
      // flat colour: a real picture, but painted from a small palette
      assert.ok(seen[shot] >= 6 && seen[shot] <= 24, `${shot}: ${seen[shot]} colours`);
    }
    assert.equal(seen.whiteout, 2, 'the sunrise fills the frame with white, between the black bars');
    assert.equal(seen.end, 1, 'and it ends on black');
    await page.waitFor('__game().then((m) => m.game.stateT > 70)', 'the first second to pass');
    await page.key('Enter');
    await page.waitFor('__game().then((m) => m.game.state === "ending")', 'the final score');
    noErrors();
  },
);

// Run `body` with the page emulating a touch phone of the given size.
async function onPhone(width, height, body) {
  await page.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 2,
    mobile: true,
    screenOrientation: width < height ? { type: 'portraitPrimary', angle: 0 } : { type: 'landscapePrimary', angle: 90 },
  });
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  try {
    await load();
    await body();
    noErrors();
  } finally {
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await page.send('Emulation.clearDeviceMetricsOverride');
  }
}
const rectOf = (sel) => `(${boxOf})(document.querySelector('${sel}'))`;
const touchButtons = () =>
  page.evaluate(`[...document.querySelectorAll('#touch button')].filter((b) => b.offsetParent).map(${boxOf})`);
const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const ALL_KEYS = ['brake', 'fullscreen', 'handbrake', 'mute', 'down', 'quit', 'start', 'throttle', 'up'].sort();
function assertLaidOut(boxes, width, height) {
  assert.deepEqual(boxes.map((b) => b.key).sort(), ALL_KEYS);
  for (const b of boxes) {
    assert.ok(b.left >= 0 && b.right <= width && b.top >= 0 && b.bottom <= height, `${b.key} is on screen`);
    assert.ok(b.right - b.left >= 44 && b.bottom - b.top >= 44, `${b.key} is big enough to tap`);
    for (const o of boxes) if (o !== b) assert.ok(!overlap(b, o), `${b.key} does not overlap ${o.key}`);
  }
}
const tapButton = async (b) => {
  await page.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 }],
  });
  await sleep(100);
  await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

test('on a phone held sideways the buttons fit in one row, and tapping MUTE mutes and lights the button', opts, () =>
  onPhone(640, 360, async () => {
    const boxes = await touchButtons();
    assertLaidOut(boxes, 640, 360);
    assert.equal(new Set(boxes.map((b) => b.top)).size, 1, 'one row');
    const mute = boxes.find((b) => b.key === 'mute'),
      pressed = () => page.evaluate(`document.querySelector('[data-key="mute"]').getAttribute('aria-pressed')`);
    assert.equal(await pressed(), 'false', 'the button says it is off before it is ever touched');
    await tapButton(mute);
    await page.waitFor('__gains[0].gain.value === 0', 'mute by touch');
    assert.equal(await pressed(), 'true');
    await tapButton(mute);
    await page.waitFor('__gains[0].gain.value === 0.5', 'unmute by touch');
    assert.equal(await pressed(), 'false');
  }),
);

test('on a phone held sideways the game fills the height of the screen', opts, () =>
  onPhone(915, 412, async () => {
    const canvas = await page.evaluate(rectOf('#game'));
    assert.ok(canvas.bottom - canvas.top >= 412 * 0.92, `the game is ${canvas.bottom - canvas.top} of 412 pixels tall`);
    assert.ok(canvas.top >= 0 && canvas.bottom <= 412 && canvas.left >= 0 && canvas.right <= 915, 'and all on screen');
    const backing = await page.evaluate('document.getElementById("game").width');
    assert.ok(backing >= (canvas.right - canvas.left) * 2, "drawn at the screen's own resolution, not stretched up");
  }),
);

for (const [width, height] of [
  [390, 844],
  [360, 640],
]) {
  test(`on a ${width}x${height} phone held upright the buttons fit in two rows, clear of the game`, opts, () =>
    onPhone(width, height, async () => {
      const boxes = await touchButtons(),
        canvas = await page.evaluate(rectOf('#game'));
      assertLaidOut(boxes, width, height);
      assert.equal(new Set(boxes.map((b) => b.top)).size, 2, 'two rows');
      for (const b of boxes) assert.ok(!overlap(b, canvas), `${b.key} does not cover the game`);
      const drive = boxes.filter((b) => ['brake', 'handbrake', 'throttle'].includes(b.key));
      assert.ok(
        drive.every(
          (b) => b.right - b.left >= 100 && b.top === drive[0].top && b.top > boxes.find((o) => o.key === 'mute').top,
        ),
        'the three driving buttons are wide and on the bottom row',
      );
      // and the game is still playable from them
      await tapButton(boxes.find((b) => b.key === 'start'));
      await page.waitFor('__game().then((m) => m.game.state === "select")', 'GO to leave the title screen');
    }),
  );
}
