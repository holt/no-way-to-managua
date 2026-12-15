// Things standing on the road or beside it: the town, logs and pipes, signs, flares, the finish and the well.

import { W, S, PAL as C } from '../config.js';
import { hash } from '../art.js';
import { townArt } from '../townart.js';
import { art, R, img, text, textW } from './canvas.js';
import { flame, smokeColumn } from './effects.js';

export const flareLit = (d, t) => (t + d.x * 3) % 200 < 110;

// The timber frames a plank bridge hangs from, at each end of it.
function drawBridgeAnchors(w, camX, camY) {
  for (const z of w.hazards.bridges)
    for (const [x, dir] of [
      [z.x0, -1],
      [z.x1, 1],
    ]) {
      // bridge anchor frames
      const sx = x * S - camX;
      if (sx < -40 || sx > W + 40) continue;
      const gy = Math.round(w.terrain.h(x + dir * 2) * S - camY);
      for (const o of [dir * 4, dir * 18]) {
        R(sx + o - 3, gy - 50, 6, 52, C.black);
        R(sx + o - 2, gy - 49, 4, 51, C.b4);
        R(sx + o - 2, gy - 49, 1, 51, C.b6);
      }
      R(sx + Math.min(dir * 1, dir * 21), gy - 46, 21, 5, C.black);
      R(sx + Math.min(dir * 2, dir * 20), gy - 45, 19, 3, C.b5);
      for (let k = 0; k < 12; k++) R(sx + dir * (20 + k * 2), gy - 40 + k * 3.3, 2, 2, C.b6); // guy rope
    }
}

// A felled log or a length of pipe lying across the road, seen end-on.
function drawLog(d, sx, gy) {
  const rx = d.hw * S,
    ry = d.h * S,
    base = gy + ry,
    log = d.type === 'log';
  for (let i = -rx; i <= rx; i++) {
    const hh = Math.round(ry * Math.sqrt(Math.max(0, 1 - (i / (rx + 0.5)) ** 2)));
    if (hh < 1) continue;
    R(sx + i, base - hh, 1, hh, log ? C.b4 : C.g3);
    R(sx + i, base - hh, 1, 1, C.black);
    if (hh > 2) R(sx + i, base - hh + 1, 1, Math.max(1, hh * 0.25), log ? C.b6 : C.g5);
    R(sx + i, base - Math.max(1, hh * 0.3), 1, Math.max(1, hh * 0.3), log ? C.b2 : C.g2);
    if (log && (i + 100) % 5 === 0 && hh > 3) R(sx + i, base - hh + 2, 1, hh - 3, C.b3);
  }
  for (const k of [0.62, 0.34])
    for (let a = 0; a < 20; a++) {
      // growth rings / flange
      const an = (a / 20) * 6.283;
      R(sx + Math.cos(an) * rx * k, base - ry * 0.5 + Math.sin(an) * ry * 0.5 * k, 1, 1, log ? C.b7 : C.g6);
    }
  if (log) {
    R(sx - rx * 0.5, base - ry + 1, rx * 0.5, 1, C.n5);
    R(sx - rx * 0.3, base - ry, rx * 0.25, 1, C.n6);
  } else {
    R(sx - 1, base - ry * 0.5 - 1, 3, 3, C.black);
    for (let a = 0; a < 6; a++)
      R(sx + Math.cos(a * 1.047) * rx * 0.82, base - ry * 0.5 + Math.sin(a * 1.047) * ry * 0.41, 1, 1, C.g1);
  }
}

function drawBuilding(d, sx, gy) {
  const im = townArt()[d.kind];
  img(im, sx - im.width / 2, gy - im.height + 1);
}

function drawFolk(d, sx, gy, { w, t }) {
  const im = townArt()[d.kind];
  // they turn out to watch the trucks go: a small shuffle as it passes, otherwise still
  const near = Math.abs(w.truck.x - d.x) < 40 && d.kind !== 'hen' ? (t >> 4) & 1 : 0;
  const peck = d.kind === 'hen' && (t + d.x * 7) % 90 < 12 ? 1 : 0;
  img(im, sx - 4, gy - im.height + 1 - near + peck);
}

function drawPole(d, sx, gy, { w, camX, camY }) {
  // a line of leaning poles carrying one slack wire out of town
  const lean = Math.round((hash(d.x) - 0.5) * 6),
    top = gy - 78;
  for (let y = 0; y < 80; y++) {
    const x = sx + Math.round((lean * (80 - y)) / 80);
    R(x - 1, top + y, 3, 1, C.black);
    R(x, top + y, 1, 1, y % 9 === 0 ? C.b3 : C.b5);
  }
  R(sx + lean - 6, top + 5, 13, 3, C.black);
  R(sx + lean - 5, top + 6, 11, 1, C.b5);
  R(sx + lean - 5, top + 3, 2, 3, C.g5);
  R(sx + lean + 4, top + 3, 2, 3, C.g5);
  if (d.next != null) {
    const nx = Math.round(d.next * S - camX) + Math.round((hash(d.next) - 0.5) * 6) - 5,
      x0 = sx + lean + 5,
      ny = Math.round(w.groundY(d.next) * S - camY) - 78;
    for (let x = Math.max(0, x0); x <= Math.min(W, nx); x++) {
      const u = (x - x0) / (nx - x0);
      R(x, top + 4 + (ny - top) * u + 26 * u * (1 - u) * 4 * 0.5, 1, 1, C.black);
    }
  }
}

// The board with the town's name on it.
function drawTownSign(d, sx, gy) {
  const wd = textW(d.label) + 12,
    lx = sx - (wd >> 1); // centred on its spot in the row
  for (const o of [4, wd - 7]) {
    R(lx + o - 1, gy - 44, 4, 46, C.black);
    R(lx + o, gy - 43, 2, 44, C.b4);
    R(lx + o, gy - 43, 1, 44, C.b6);
  }
  R(lx - 1, gy - 47, wd + 2, 17, C.black);
  R(lx, gy - 46, wd, 15, C.b7);
  R(lx, gy - 46, wd, 1, C.b8);
  R(lx, gy - 33, wd, 2, C.b5);
  R(lx + 3, gy - 40, 2, 1, C.b4);
  R(lx + wd - 9, gy - 36, 5, 1, C.b5); // weathering
  text(d.label, lx + 6, gy - 42, C.b2);
  R(lx + 1, gy - 45, 1, 1, C.g3);
  R(lx + wd - 2, gy - 45, 1, 1, C.g3);
}

// The board on the way out of town: where the road leads, and how far.
function drawMileSign(d, sx, gy) {
  const far = `${d.miles} MI >`,
    wd = Math.max(textW(d.label), textW(far)) + 12,
    lx = sx - (wd >> 1);
  for (const o of [4, wd - 7]) {
    R(lx + o - 1, gy - 50, 4, 52, C.black);
    R(lx + o, gy - 49, 2, 50, C.b4);
    R(lx + o, gy - 49, 1, 50, C.b6);
  }
  R(lx - 1, gy - 55, wd + 2, 27, C.black);
  R(lx, gy - 54, wd, 25, C.b7);
  R(lx, gy - 54, wd, 1, C.b8);
  R(lx, gy - 31, wd, 2, C.b5);
  R(lx + wd - 11, gy - 42, 6, 1, C.b5); // weathering
  text(d.label, sx - (textW(d.label) >> 1), gy - 50, C.b2);
  text(far, sx - (textW(far) >> 1), gy - 40, C.dred);
  R(lx + 1, gy - 53, 1, 1, C.g3);
  R(lx + wd - 2, gy - 53, 1, 1, C.g3);
}

// The signpost at a fork: HIGH and LOW.
function drawForkSign(d, sx, gy) {
  R(sx - 2, gy - 52, 5, 54, C.black);
  R(sx - 1, gy - 51, 3, 52, C.b4);
  R(sx - 1, gy - 51, 1, 52, C.b6);
  for (const [y, label, up] of [
    [-50, 'HIGH', true],
    [-34, 'LOW', false],
  ]) {
    R(sx - 4, gy + y - 1, 40, 13, C.black);
    R(sx - 3, gy + y, 38, 11, C.b7);
    R(sx - 3, gy + y, 38, 1, C.b8);
    R(sx - 3, gy + y + 10, 38, 1, C.b5);
    text(up ? '^' : '~', sx - 1, gy + y + 2, C.dred);
    text(label, sx + 7, gy + y + 2, C.b2);
  }
}

// A gas flare stack; its flame comes and goes.
function drawFlare(d, sx, gy, { t }) {
  R(sx - 3, gy - 90, 7, 92, C.black);
  R(sx - 2, gy - 89, 5, 90, C.g3);
  R(sx - 2, gy - 89, 1, 90, C.g5);
  R(sx + 2, gy - 89, 1, 90, C.g2);
  for (let y = gy - 76; y < gy; y += 16) {
    R(sx - 3, y, 7, 2, C.g2);
    R(sx - 3, y, 7, 1, C.g5);
  }
  R(sx - 5, gy - 94, 11, 5, C.black);
  R(sx - 4, gy - 93, 9, 3, C.g4);
  for (let k = 0; k < 14; k++) {
    R(sx - 3 - k * 2, gy - 60 + k * 4.4, 1, 2, C.g2);
    R(sx + 3 + k * 2, gy - 60 + k * 4.4, 1, 2, C.g2);
  } // guy wires
  R(sx - 8, gy - 2, 17, 4, C.g2);
  R(sx - 8, gy - 2, 17, 1, C.g4);
  if (flareLit(d, t)) flame(sx, gy - 93, 18, 34, t, d.x);
  else flame(sx, gy - 93, 6, 7, t, d.x);
}

// The end of a stage: a hut and a chequered flag.
function drawFinish(d, sx, gy, { t }) {
  img(art().hut, sx + 20, gy - 46);
  R(sx - 1, gy - 64, 3, 66, C.black);
  R(sx, gy - 63, 1, 64, C.g6);
  for (let i = 0; i < 26; i++) {
    // waving chequered flag
    const oy = Math.round(Math.sin(i * 0.35 - t * 0.15) * (i / 9));
    for (let j = 0; j < 14; j++) R(sx + 2 + i, gy - 62 + j + oy, 1, 1, ((i >> 2) + (j >> 2)) & 1 ? C.black : C.yellow);
  }
}

// The burning well at the end of the last stage, or capped once the fire is out.
function drawWell(d, sx, gy, { t, wellOut }) {
  const hgt = 124,
    half = 30;
  R(sx - half - 8, gy - 6, half * 2 + 16, 8, C.black);
  R(sx - half - 7, gy - 5, half * 2 + 14, 6, C.g3);
  R(sx - half - 7, gy - 5, half * 2 + 14, 1, C.g5);
  for (let i = 0; i <= hgt; i++) {
    const hw = 4 + (half - 4) * (i / hgt),
      y = gy - 6 - hgt + i;
    R(sx - hw - 1, y, 3, 1, C.g4);
    R(sx + hw - 1, y, 3, 1, C.g3);
    R(sx - hw - 1, y, 1, 1, C.g6);
  }
  for (let i = 6; i < hgt; i += 14) {
    const h0 = 4 + (half - 4) * (i / hgt),
      h1 = 4 + (half - 4) * ((i + 14) / hgt),
      y = gy - 6 - hgt + i;
    R(sx - h0, y, h0 * 2, 2, C.g4);
    R(sx - h0, y, h0 * 2, 1, C.g5);
    for (let k = 0; k <= 14; k++) {
      const f = k / 14;
      R(sx - h0 + (h0 + h1) * f, y + k, 1, 1, C.g3);
      R(sx + h0 - (h0 + h1) * f, y + k, 1, 1, C.g3);
    }
  }
  R(sx - 7, gy - hgt - 12, 14, 7, C.black);
  R(sx - 6, gy - hgt - 11, 12, 5, C.g4);
  R(sx - 2, gy - 40, 5, 36, C.g2);
  R(sx - 2, gy - 40, 1, 36, C.g5); // well pipe
  R(sx + half + 10, gy - 16, 14, 18, C.black);
  R(sx + half + 11, gy - 15, 12, 17, C.g3);
  R(sx + half + 11, gy - 15, 3, 17, C.g5); // tank
  if (!wellOut) {
    smokeColumn(sx + 6, gy - hgt - 40, t, 9, 0.25);
    flame(sx, gy - 36, 44, 120, t, 1);
    flame(sx - 3, gy - 30, 26, 150, t + 40, 4);
    flame(sx - 46, gy + 1, 16, 20, t, 2);
    flame(sx + 44, gy + 1, 20, 26, t, 3);
    flame(sx + 70, gy + 1, 10, 12, t, 5);
  } else {
    smokeColumn(sx, gy - 44, t, 4, 0.1);
    R(sx - 5, gy - 46, 11, 8, C.black);
    R(sx - 4, gy - 45, 9, 6, C.red);
    R(sx - 8, gy - 49, 17, 3, C.g5); // capped
  }
}

// Each kind of roadside object has a painter of its own: (the object, its screen x, the ground under it, the view).
const PAINTERS = {
  log: drawLog,
  pipe: drawLog,
  building: drawBuilding,
  folk: drawFolk,
  pole: drawPole,
  townsign: drawTownSign,
  milesign: drawMileSign,
  sign: drawForkSign,
  flare: drawFlare,
  flag: drawFinish,
  well: drawWell,
};

export function drawDecos(w, th, camX, camY, t, wellOut) {
  drawBridgeAnchors(w, camX, camY);
  const view = { w, camX, camY, t, wellOut };
  for (const d of w.terrain.decos) {
    const sx = Math.round(d.x * S - camX);
    if (sx < -90 || sx > W + 90) continue;
    PAINTERS[d.type]?.(d, sx, Math.round(w.groundY(d.x) * S - camY), view);
  }
}
