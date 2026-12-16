// Status bar, banners, cards and the title screen.
import { W, H, HUD_H, PAL as C, TRUCKS, TRUCK_IDS } from './config.js';
import { rect as R, text, textC, textW, art } from './render.js';
import { hash } from './art.js';
import { titleArt } from './titleart.js';
import { gustWarning } from './hazards.js';
import { audioLocked } from './audio.js';

const GAUGE = [
  C.n5,
  C.n5,
  C.n6,
  C.n6,
  C.n7,
  C.n7,
  C.yellow,
  C.yellow,
  C.yellow,
  C.orange,
  C.orange,
  C.orange,
  C.red,
  C.red,
  C.red,
  C.red,
];

export function drawHUD(g) {
  const w = g.world,
    v = w.cargo.v,
    secs = Math.max(0, Math.ceil(w.timer / 60));
  R(0, 0, W, HUD_H, C.black);
  R(0, HUD_H - 2, W, 1, C.g3);
  R(0, HUD_H - 1, W, 1, C.g1);
  text(`STAGE ${g.stage + 1}`, 6, 3, C.yellow);
  text(w.stage.name, 54, 3, C.white);
  if (g.practice) text('PRACTICE - NO SCORE', 262, 3, C.orange);
  else {
    text('SCORE', 262, 3, C.g4);
    text(String(g.score).padStart(6, '0'), 296, 3, C.white);
  }
  text('TIME', W - 60, 3, C.g4);
  text(String(secs).padStart(3, '0'), W - 30, 3, secs <= 10 && g.t & 8 ? C.red : C.yellow, 1);

  // Nitro gauge: 32 lit segments in a bevelled frame
  const danger = v > 70 && g.t & 4;
  text('NITRO', 6, 14, danger ? C.red : C.g5);
  R(39, 12, 133, 11, danger ? C.red : C.g3);
  R(40, 13, 131, 9, C.g1);
  for (let i = 0; i < 32; i++) {
    const lit = v / 3.125 > i,
      col = GAUGE[i >> 1];
    R(42 + i * 4, 14, 3, 7, lit ? col : C.g2);
    if (lit) R(42 + i * 4, 14, 3, 2, 'rgba(244,244,240,0.35)');
  }
  for (let i = 0; i < g.lives; i++) ctx_img(art().icon, 182 + i * 18, 13);
  text(TRUCKS[w.truckId].name, 182, 3, C.orange); // which truck, labelled above the trucks left

  // Route progress
  const x0 = 262,
    x1 = W - 16,
    p = Math.max(0, Math.min(1, (w.truck.x - 60) / (w.terrain.finishX - 60)));
  R(x0, 18, x1 - x0, 2, C.g2);
  R(x0, 18, (x1 - x0) * p, 2, C.orange);
  for (let k = 0; k <= 4; k++) R(x0 + ((x1 - x0) * k) / 4, 16, 1, 6, C.g3);
  R(x0 + (x1 - x0) * p - 2, 15, 5, 8, C.black);
  R(x0 + (x1 - x0) * p - 1, 16, 3, 6, C.yellow);
  R(x1 + 2, 13, 1, 10, C.g5);
  R(x1 + 3, 13, 6, 4, C.red);
}
let _ctx = null;
export const setHudContext = (c) => {
  _ctx = c;
};
const ctx_img = (im, x, y) => _ctx.drawImage(im, x, y);

function banner(str, y, fg, bg = 'rgba(10,10,18,0.78)') {
  const tw = textW(str);
  R((W - tw) / 2 - 5, y - 3, tw + 10, 13, bg);
  textC(str, y, fg);
}

export function drawPlayBanners(g) {
  const w = g.world,
    tr = w.truck,
    fx = w.terrain.forkX;
  if (fx != null && tr.x < fx - 40 && tr.x > fx - 420) {
    banner('FORK AHEAD - CHOOSE YOUR ROAD', 34, C.yellow);
    banner('^ HIGH ROAD: LONG, LOOSE ROCK', 49, w.route === 'high' ? C.white : C.g4);
    banner('~ LOW ROAD: SHORT, ROUGH', 64, w.route === 'low' ? C.white : C.g4);
  } else if (w.terrain.zoneAt(tr.x, 'bridge') && gustWarning(w.t) && g.t & 8) {
    banner('WIND!', 34, C.white, C.dred);
  } else if (w.hazards.shells.length && g.t & 8) {
    banner('INCOMING!', 34, C.white, C.dred);
  } else if (w.hazards.debris.length && g.t & 8) {
    banner('LOOK UP!', 34, C.white, C.dred);
  } else if (w.t < 240 && g.stage === 0) {
    banner('> DRIVE   EASE OFF TO SLOW   SPACE HANDBRAKE', 34, C.white);
  }
}

// Shown on every screen while the sound is muted, tucked under the right-hand end of the status bar.
export function drawMuted() {
  const str = 'MUTED',
    tw = textW(str),
    x = W - 8 - tw,
    y = HUD_H + 5;
  R(x - 4, y - 3, tw + 8, 13, C.black);
  R(x - 3, y - 2, tw + 6, 11, C.dred);
  text(str, x, y, C.yellow);
}

export function drawCard(lines, y0 = 96) {
  const h = lines.length * 13 + 16,
    wd = Math.max(...lines.map(([s]) => textW(s))) + 32,
    x = Math.round((W - wd) / 2);
  R(x + 3, y0 + 3, wd, h, 'rgba(10,10,18,0.5)');
  R(x, y0, wd, h, C.black);
  R(x + 1, y0 + 1, wd - 2, h - 2, C.g1);
  R(x + 1, y0 + 1, wd - 2, 1, C.g4);
  R(x + 1, y0 + h - 2, wd - 2, 1, C.g2);
  R(x + 4, y0 + 4, wd - 8, 1, C.orange);
  R(x + 4, y0 + h - 5, wd - 8, 1, C.orange);
  lines.forEach(([s, c = C.white], i) => textC(s, y0 + 10 + i * 13, c, 1, C.black));
}

export function drawTitle(g) {
  const t = g.t;
  _ctx.drawImage(titleArt(), 0, 0);
  if (t % 50 < 34) {
    R(221, 48, 2, 2, C.orange);
    R(258, 48, 2, 2, C.orange);
  } // something stirs in the smoke
  for (let k = 0; k < 40; k++) {
    // embers on the wind
    const age = (t * (0.5 + hash(k) * 0.6) + hash(k + 40) * 400) % 400;
    const x = (((hash(k + 80) * W + age * 0.5 + Math.sin(age * 0.05 + k) * 10) % W) + W) % W,
      y = H - 20 - age * 0.6;
    if (y > 0) R(x, y, k % 5 === 0 ? 2 : 1, k % 5 === 0 ? 2 : 1, age < 200 ? C.yellow : C.orange);
  }
  text('THE WELL IS BURNING.', 8, H - 38, C.b8, 1, C.black);
  text('ONLY THE NITRO CAN SNUFF IT.', 8, H - 27, C.b8, 1, C.black);
  if (t & 32) textC('PRESS ENTER', 184, C.yellow, 1, C.black);
  let kx = 8; // control legend: the key in yellow, what it does in the usual tan
  for (const [key, does] of [
    ['>', 'DRIVE'],
    ['<', 'REVERSE'],
    ['SPACE', 'HANDBRAKE'],
    ['M', 'MUTE'],
    ['F', 'FULL SCREEN'],
  ]) {
    text(key, kx, H - 12, C.yellow, 1, C.black);
    kx += textW(`${key} `);
    text(does, kx, H - 12, C.b7, 1, C.black);
    kx += textW(`${does}  `);
  }
  if (audioLocked() && t % 90 < 60) text('CLICK OR PRESS ANY KEY FOR SOUND', 8, 6, C.b7, 1, C.black);
  const hi = `HI ${String(g.hi).padStart(6, '0')}`;
  text(hi, W - 8 - textW(hi), 6, C.b7, 1, C.black);
}

export function drawSelect(g) {
  const A = art();
  _ctx.drawImage(titleArt(), 0, 0);
  R(0, 0, W, H, 'rgba(10,10,18,0.8)');
  textC('CHOOSE YOUR TRUCK', 18, C.yellow, 2, C.black);
  TRUCK_IDS.forEach((id, i) => {
    const tk = TRUCKS[id],
      on = id === g.truckId,
      x = 34 + i * 214,
      y = 50,
      wd = 198,
      ht = 176;
    R(x - 2, y - 2, wd + 4, ht + 4, on ? C.orange : C.g2);
    R(x, y, wd, ht, C.black);
    R(x + 1, y + 1, wd - 2, ht - 2, on ? C.g1 : C.black);
    text(tk.name, x + (wd - textW(tk.name, 3)) / 2, y + 10, on ? C.pale : C.g4, 3, C.black);
    // the truck itself, at double size on a strip of road
    const tx = x + 19,
      ty = y + 34,
      bob = on ? Math.round(Math.sin(g.t * 0.25)) : 0;
    R(x + 8, ty + 86, wd - 16, 2, C.b5);
    R(x + 8, ty + 88, wd - 16, 3, C.b3);
    [2, 17, 32].forEach((c) => _ctx.drawImage(A.crate, 0, 0, 13, 10, tx + c * 2, ty + 14 * 2 + bob, 26, 20));
    _ctx.drawImage(A.trucks[id], 0, 0, 80, 34, tx, ty + bob, 160, 68);
    const fr = on ? (g.t >> 2) % 6 : 0;
    _ctx.drawImage(A.wheels[fr], 0, 0, 20, 20, tx + 12, ty + 48, 40, 40);
    _ctx.drawImage(A.wheels[fr], 0, 0, 20, 20, tx + 108, ty + 48, 40, 40);
    if (!on) R(x + 1, ty - 2, wd - 2, 96, 'rgba(10,10,18,0.55)');
    Object.entries(tk.stats).forEach(([label, n], k) => {
      const sy = y + 142 + (k >> 1) * 13,
        sx = x + 10 + (k & 1) * 96;
      text(label, sx, sy, on ? C.g5 : C.g3);
      for (let p = 0; p < 5; p++) R(sx + 46 + p * 8, sy, 6, 7, p < n ? (on ? C.orange : C.g3) : C.g2);
    });
    textC2(tk.blurb, x + wd / 2, y + 129, on ? C.white : C.g3);
  });
  if (g.t & 32) textC('<  >  TO CHOOSE     ENTER TO DRIVE', H - 22, C.yellow, 1, C.black);
}
const textC2 = (s, cx, y, c) => text(s, cx - textW(s) / 2, y, c, 1, C.black);

// What is written over the world in each state of the game: banners while driving, a card otherwise.
export function drawStateOverlay(g) {
  const st = g.world.stage;
  switch (g.state) {
    case 'play':
      drawPlayBanners(g);
      break;
    case 'intro':
      drawCard(
        [
          [`STAGE ${g.stage + 1}`, C.yellow],
          [st.name],
          ...st.hint.map((h) => [h, C.g5]),
          [`${TRUCKS[g.truckId].name}  -  TRUCKS LEFT: ${g.lives}`, C.orange],
        ],
        78,
      );
      break;
    case 'paused':
      drawCard([
        ['PAUSED', C.yellow],
        ['ENTER   RESUME', C.g5],
        ['ESC     QUIT TO TITLE', C.g5],
      ]);
      break;
    case 'confirm':
      drawCard([
        ['QUIT TO THE TITLE SCREEN?', C.red],
        ['THIS RUN WILL BE LOST.', C.g5],
        ['ENTER   YES, QUIT', C.yellow],
        ['ESC     NO, KEEP DRIVING', C.yellow],
      ]);
      break;
    case 'boom':
      if (g.stateT > 50) drawCard([['THE LOAD WENT UP', C.red]]);
      break;
    case 'late':
      drawCard([
        ['TOO LATE', C.red],
        ['THE FIELD IS LOST', C.g5],
      ]);
      break;
    case 'clear':
      drawCard(
        [
          ['STAGE CLEAR', C.yellow],
          [`TIME BONUS    ${g.tally.time}`],
          [`SMOOTH BONUS  ${g.tally.smooth}`],
          [`SCORE  ${g.score}`, C.orange],
        ],
        88,
      );
      break;
    case 'gameover':
      drawCard([['GAME OVER', C.red], [`SCORE  ${g.score}`], ['PRESS ENTER', C.g5]]);
      break;
    case 'ending':
      drawCard(
        [
          ['THE BLAST SNUFFED THE FIRE', C.yellow],
          ['THE WELL IS SAVED.'],
          // a practice run was not scored, so it is shown no bonus and no total
          ...(g.practice
            ? [['PRACTICE - NO SCORE', C.orange]]
            : [
                [`TRUCKS BONUS  ${g.lives} = ${g.lives * 1000}`, C.g5],
                [`FINAL SCORE  ${g.score}`, C.orange],
              ]),
          ['PRESS ENTER', C.g5],
        ],
        40,
      );
      break;
  }
}
