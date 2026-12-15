// Pixel snapshots, for refactoring the drawing code without changing a single pixel.
//
//   node e2e/pixels.mjs save     record what everything looks like now (to .pixels.json, not committed)
//   node e2e/pixels.mjs check    compare against the record and list anything that differs
//
// It runs the game's own drawing code in a real headless Chrome and fingerprints the result: every image
// painted at load, several hundred full frames spread along every stage (with hazards live), the status
// bar, banners, cards, title and truck-select screens. A fingerprint is only comparable with one made by
// the same browser on the same machine, so this is a tool for a before-and-after, not a CI test.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome, launch, serve } from './chrome.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [mode = 'check', file = join(root, '.pixels.json')] = process.argv.slice(2);

// Runs inside the page (it is sent there as text, never called here). Returns { name: fingerprint }.
async function snapshot() {
  const [config, { STAGES }, { THEMES }, world, render, art, hud, { titleArt }, { townArt }] = await Promise.all(
    ['config', 'stages', 'themes', 'world', 'render', 'art', 'hud', 'titleart', 'townart'].map(
      (m) => import('./src/' + m + '.js'),
    ),
  );
  const { S, W, VIEW_W, GROUND_SY, TUNE, PAL } = config;
  const out = {};
  const print = (data) => {
    // FNV-1a over the pixels, a word at a time
    const words = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >> 2);
    let h = 0x811c9dc5;
    for (let i = 0; i < words.length; i++) h = Math.imul(h ^ words[i], 0x01000193);
    return (h >>> 0).toString(16).padStart(8, '0') + ':' + words.length;
  };
  const ofCanvas = (c) => print(c.getContext('2d').getImageData(0, 0, c.width, c.height).data);
  const screen = document.getElementById('game');
  const ofScreen = () => ofCanvas(screen);

  // 1. Everything painted once at load.
  const walk = (name, v) => {
    if (v instanceof HTMLCanvasElement) out[name] = ofCanvas(v);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(name + '[' + i + ']', x));
    else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(name + '.' + k, v[k]);
  };
  walk('shared', art.sharedArt());
  for (const [k, th] of Object.entries(THEMES)) walk('theme.' + k, art.themeArt(th));
  walk('title', titleArt());
  walk('town', townArt());

  // 2. Full frames along every stage. The truck is set down at intervals and the world left to run, so
  //    rocks fall, planks sway, mortars and wreckage land, and craters open.
  const place = (w, x) => {
    const tr = w.truck,
      gy = w.groundY(x);
    Object.assign(tr, { x, vx: 0 });
    for (const wh of [tr.rear, tr.front]) Object.assign(wh, { y: gy - 5, vy: 0, b: gy - 7, bv: 0 });
    Object.assign(w.cargo, { v: 0, exploded: false });
    w.status = 'run';
  };
  const view = (w, n) => {
    const tr = w.truck;
    const camXf = Math.max(0, Math.min((w.terrain.length - VIEW_W) * S, tr.x * S - 168)) + (n % 3 === 1 ? 0.5 : 0);
    const camYf = ((tr.rear.y + tr.front.y) / 2 + TUNE.R) * S - GROUND_SY + (n % 3 === 2 ? 0.5 : 0);
    return { camX: Math.round(camXf), camY: Math.round(camYf), camXf, camYf, t: w.t + n * 7, particles: [] };
  };
  STAGES.forEach((stage, i) => {
    for (const [route, truck] of stage.segments.some((s) => s.type === 'fork')
      ? [
          ['low', 'revenant'],
          ['high', 'warlock'],
        ]
      : [['low', i % 2 ? 'warlock' : 'revenant']]) {
      const w = world.createWorld(i, route, truck);
      let n = 0;
      for (let x = 70; x < w.terrain.length - 30; x += 97) {
        place(w, x);
        for (let step = 1; step <= 60; step++) {
          world.stepWorld(w, { throttle: step > 40 && n % 2 === 0, brake: false, handbrake: step > 55 });
          if (step !== 3 && step !== 30 && step !== 60) continue;
          n++;
          render.drawWorld(w, {
            ...view(w, n),
            hideTruck: n % 11 === 0,
            lightning: n % 7 === 0,
            wellOut: n % 5 === 0,
            braking: n % 2 === 1,
          });
          out['frame.' + i + '.' + route + '.' + String(n).padStart(3, '0')] = ofScreen();
        }
      }
      for (const f of [1, 8, 20, 45, 90, 125]) {
        // the explosion, over the last view
        render.drawBoom(200, 180, f);
        out['boom.' + i + '.' + route + '.' + f] = ofScreen();
      }
    }
  });

  // 3. Status bar, banners, cards, and the screens with no world behind them.
  const g = {
    state: 'play',
    stateT: 0,
    t: 0,
    stage: 0,
    lives: 3,
    score: 12340,
    hi: 99990,
    practice: false,
    truckId: 'revenant',
  };
  STAGES.forEach((stage, i) => {
    const w = world.createWorld(i, 'low', i % 2 ? 'warlock' : 'revenant');
    for (const [k, frac] of [0.02, 0.2, 0.45, 0.7, 0.97].entries()) {
      place(w, w.terrain.finishX * frac);
      for (let step = 0; step < 90; step++) world.stepWorld(w, { throttle: false, brake: false, handbrake: true });
      w.cargo.v = [0, 35, 72, 96, 55][k];
      Object.assign(g, {
        world: w,
        stage: i,
        t: 12 * k + 4,
        lives: 3 - (k % 3),
        practice: k === 4,
        score: 1000 * k + i,
      });
      render.drawWorld(w, view(w, k));
      hud.drawHUD(g);
      hud.drawPlayBanners(g);
      if (k === 3) hud.drawMuted();
      out['hud.' + i + '.' + k] = ofScreen();
    }
    hud.drawCard(
      [
        ['STAGE ' + (i + 1), PAL.yellow],
        [stage.name],
        ...stage.hint.map((h) => [h, PAL.g5]),
        ['TRUCKS LEFT: 3', PAL.orange],
      ],
      78,
    );
    out['card.' + i] = ofScreen();
  });
  const fork = world.createWorld(3);
  place(fork, fork.terrain.forkX - 200);
  Object.assign(g, { world: fork, stage: 3, t: 9 });
  render.drawWorld(fork, view(fork, 0));
  hud.drawHUD(g);
  hud.drawPlayBanners(g);
  out['hud.fork'] = ofScreen();
  for (const t of [0, 10, 40, 70, 100, 333]) {
    hud.drawTitle({ ...g, t });
    out['titlescreen.' + t] = ofScreen();
  }
  for (const truckId of ['revenant', 'warlock'])
    for (const t of [0, 7, 40]) {
      hud.drawSelect({ ...g, t, truckId });
      out['select.' + truckId + '.' + t] = ofScreen();
    }
  // 4. The ending cut-scene, at moments across its three shots.
  const cut = await import('./src/cutscene.js');
  for (const f of [
    0, 4, 60, 149, 151, 158, 200, 329, 332, 420, 505, 512, 600, 700, 770, 796, 830, 900, 1000, 1049, 1060, 1200, 1300,
    1340, 1370, 1395, 1430, 1470, 1499,
  ]) {
    cut.drawCutscene(f);
    out['ending.' + String(f).padStart(4, '0')] = ofScreen();
  }
  return out;
}

const chromePath = findChrome();
if (!chromePath) {
  console.error('No Chrome or Chromium found (set CHROME_PATH).');
  process.exit(2);
}
const site = await serve(root),
  page = await launch(chromePath);
let now;
try {
  await page.send('Page.navigate', { url: site.url });
  await page.waitFor('document.readyState === "complete"');
  await page.waitFor('import("./src/main.js").then((m) => m.game.t > 5)', 'the game to boot');
  now = await page.evaluate(`(${snapshot})()`);
  if (page.errors.length) throw new Error(`the page reported errors:\n${page.errors.join('\n')}`);
} finally {
  await page.close();
  site.close();
}

const names = Object.keys(now);
if (mode === 'save') {
  writeFileSync(file, JSON.stringify(now, null, 1));
  console.log(`saved ${names.length} fingerprints to ${file}`);
} else {
  if (!existsSync(file)) {
    console.error(`nothing to compare with: run "node e2e/pixels.mjs save" first`);
    process.exit(2);
  }
  const was = JSON.parse(readFileSync(file, 'utf8'));
  const changed = names.filter((n) => n in was && was[n] !== now[n]),
    added = names.filter((n) => !(n in was)),
    gone = Object.keys(was).filter((n) => !(n in now));
  console.log(`${names.length} fingerprints: ${changed.length} changed, ${added.length} new, ${gone.length} missing`);
  for (const [label, list] of [
    ['changed', changed],
    ['new', added],
    ['missing', gone],
  ])
    if (list.length) console.log(`${label}: ${list.slice(0, 40).join(' ')}${list.length > 40 ? ' ...' : ''}`);
  process.exit(changed.length || added.length || gone.length ? 1 : 0);
}
