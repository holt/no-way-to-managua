// Procedural pixel art. Every image in the game is painted here, once, onto offscreen canvases:
// the truck, wheels, props, and per-theme sky, scenery strips and ground texture.
import { PAL as C, W, H } from './config.js';
import { mulberry32 } from './terrain.js';

export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

export function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, g: c.getContext('2d') };
}
const B = (g, x, y, w, h, c) => {
  w = Math.round(w); h = Math.round(h);
  if (w > 0 && h > 0) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
};
const P = (g, x, y, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); };

export function line(g, x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  g.fillStyle = c;
  for (let n = 0; n < 2000; n++) {
    g.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
}

// Filled ellipse; level < 1 gives an ordered-dither fill.
export function oval(g, cx, cy, rx, ry, c, level = 1) {
  if (rx <= 0 || ry <= 0) return;
  g.fillStyle = c;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry, k = 1 - dy * dy;
    if (k <= 0) continue;
    const hw = rx * Math.sqrt(k), xa = Math.round(cx - hw), xb = Math.round(cx + hw);
    if (level >= 1) { if (xb > xa) g.fillRect(xa, y, xb - xa, 1); }
    else for (let x = xa; x < xb; x++) if (bayer(x, y) < level) g.fillRect(x, y, 1, 1);
  }
}
// Three-tone rounded mass lit from the upper left: foliage, boulders, smoke.
export function clump(g, cx, cy, rx, ry, [d, m, l]) {
  oval(g, cx, cy, rx, ry, d);
  oval(g, cx - rx * 0.12, cy - ry * 0.18, rx * 0.8, ry * 0.75, m);
  oval(g, cx - rx * 0.3, cy - ry * 0.38, rx * 0.46, ry * 0.42, l, 0.5);
}
// A mass of leaves: ragged silhouette, a dithered mid-tone, then individual leaf dabs -
// light ones catching the sun on the upper left, dark ones opening gaps on the lower right.
function foliage(g, cx, cy, rx, ry, [d, m, l], seed) {
  if (rx < 4 || ry < 3) return clump(g, cx, cy, rx, ry, [d, m, l]);
  cx = Math.round(cx); cy = Math.round(cy); rx = Math.round(rx); ry = Math.round(ry);
  const edge = (y) => {
    const k = 1 - (y / (ry + 0.5)) ** 2;
    return k <= 0 ? 0 : rx * Math.sqrt(k) * (0.9 + 0.1 * Math.sin(y * 0.9 + seed)) + (hash(seed + (y >> 1) * 7.3) - 0.5) * Math.min(5, rx * 0.3);
  };
  for (let y = -ry; y <= ry; y++) { // notched outline, in two-row leaf-sized steps
    const hw = edge(y), sh = Math.round(Math.sin(y * 0.7 + seed * 2) * rx * 0.06);
    if (hw > 0.5) B(g, cx - hw + sh, cy + y, hw * 2, 1, d);
  }
  const mx = cx - rx * 0.12, my = cy - ry * 0.2, mrx = rx * 0.8, mry = ry * 0.74;
  g.fillStyle = m;
  for (let y = Math.floor(my - mry); y <= my + mry; y++) for (let x = Math.floor(mx - mrx); x <= mx + mrx; x++) {
    const r2 = ((x - mx) / mrx) ** 2 + ((y - my) / mry) ** 2;
    if (r2 < 1 && (r2 < 0.55 || bayer(x, y) < (1 - r2) / 0.45) && Math.abs(x - cx) < edge(y - cy) - 1) g.fillRect(x, y, 1, 1);
  }
  const n = Math.round(rx * ry * 0.16);
  for (let i = 0; i < n; i++) {
    const a = hash(seed + i * 1.37) * 6.283, r = Math.sqrt(hash(seed + i * 2.11)) * 0.86;
    const px = Math.round(cx + Math.cos(a) * r * rx), py = Math.round(cy + Math.sin(a) * r * ry);
    const lit = (px - cx) / rx + (py - cy) / ry * 1.3; // negative toward the upper left
    if (lit < -0.15) { B(g, px, py, 2, 1, l); if (hash(seed + i) > 0.5) P(g, px - 1, py + 1, l); }
    else if (lit > 0.1) { B(g, px, py, 2, 1, d); if (hash(seed + i) > 0.6) P(g, px + 1, py + 1, d); }
    else if (hash(seed + i * 3) > 0.6) P(g, px, py, d);
  }
}

export function dither(g, x, y, w, h, c, level) {
  g.fillStyle = c;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (bayer(i, j) < level) g.fillRect(i, j, 1, 1);
}

// ---------- Vehicles and objects ----------

// paint: five body colours, dark to light. stack: whether it has the tall exhaust.
function bakeTruck(paint, stack = true) {
  const { c, g } = mk(80, 34);
  // exhaust stack behind the cab
  if (stack) { B(g, 46, 0, 5, 2, C.g2); B(g, 47, 2, 3, 12, C.g3); B(g, 47, 2, 1, 12, C.g5); }
  // outlines
  B(g, 51, 1, 20, 29, C.black); B(g, 69, 12, 11, 18, C.black);
  // bed floor
  B(g, 0, 24, 52, 6, C.black); B(g, 1, 25, 50, 4, C.b4); B(g, 1, 25, 50, 1, C.b6); B(g, 1, 28, 50, 1, C.b2);
  for (let x = 7; x < 50; x += 9) B(g, x, 26, 1, 2, C.b3);
  // chassis rail
  B(g, 3, 29, 74, 4, C.black); B(g, 4, 30, 72, 2, C.g2); B(g, 4, 30, 72, 1, C.g4);
  // stake sides
  for (const x of [0, 12, 24, 36, 48]) { B(g, x, 9, 3, 16, C.black); B(g, x + 1, 10, 1, 15, C.b5); B(g, x, 10, 1, 15, C.b3); }
  B(g, 0, 10, 51, 4, C.black); B(g, 1, 11, 49, 2, C.b5); B(g, 1, 11, 49, 1, C.b7);
  B(g, 1, 18, 49, 2, C.b4); B(g, 1, 18, 49, 1, C.b6); B(g, 1, 20, 49, 1, C.b2);
  B(g, 0, 26, 2, 2, C.dred); // tail lamp
  // cab
  B(g, 52, 2, 18, 27, paint[2]);
  B(g, 52, 2, 18, 1, paint[4]); B(g, 52, 3, 18, 1, paint[3]);
  B(g, 52, 4, 1, 25, paint[1]); B(g, 52, 24, 18, 5, paint[1]);
  dither(g, 52, 21, 18, 3, paint[1], 0.5);
  B(g, 55, 6, 13, 10, C.black); B(g, 56, 7, 11, 8, C.u4); B(g, 56, 7, 11, 2, C.u5);
  line(g, 57, 14, 62, 7, C.u6); line(g, 59, 14, 64, 7, C.u7);
  B(g, 60, 8, 5, 2, C.b2); B(g, 59, 10, 7, 1, C.b2);          // hat
  B(g, 61, 11, 4, 3, C.b6); P(g, 64, 12, C.b3);               // face
  B(g, 59, 14, 7, 1, C.g2);                                   // shoulders
  B(g, 54, 5, 1, 24, paint[0]); B(g, 68, 5, 1, 24, paint[0]);          // door seams
  B(g, 56, 18, 3, 1, C.g6); B(g, 56, 19, 3, 1, C.g2);          // handle
  B(g, 55, 21, 13, 2, stack ? C.b8 : C.black); B(g, 55, 23, 13, 1, paint[0]); // painted stripe
  if (!stack) { B(g, 70, 15, 9, 1, C.black); B(g, 52, 1, 18, 1, C.g5); }      // hood stripe, roof rack
  dither(g, 61, 25, 7, 4, paint[0], 0.45); dither(g, 55, 26, 4, 3, C.b3, 0.4); P(g, 66, 17, paint[0]); P(g, 57, 4, paint[1]);
  // hood
  B(g, 70, 13, 9, 16, paint[2]); B(g, 70, 13, 9, 1, paint[4]); B(g, 70, 14, 9, 1, paint[3]); B(g, 70, 25, 9, 4, paint[1]);
  for (const x of [72, 74, 76]) { B(g, x, 17, 1, 6, paint[0]); P(g, x + 1, 17, paint[4]); }
  dither(g, 70, 22, 6, 3, paint[0], 0.3);
  B(g, 79, 15, 1, 13, C.g4); for (let y = 16; y < 28; y += 2) P(g, 79, y, C.g2); // grille edge
  B(g, 75, 18, 4, 5, C.black); B(g, 76, 19, 3, 3, C.yellow); P(g, 78, 19, C.pale); // headlamp
  B(g, 75, 28, 5, 4, C.black); B(g, 76, 29, 4, 2, C.g4); B(g, 76, 29, 4, 1, C.g6); // bumper
  // wheel wells and fenders
  for (const [ax, front] of [[16, false], [64, true]]) {
    for (let dx = -12; dx <= 12; dx++) {
      const y = Math.round(37 - Math.sqrt(144 - dx * dx));
      if (y > 33) continue;
      B(g, ax + dx, y, 1, 34 - y, C.black);
      if (front) { B(g, ax + dx, y, 1, 2, paint[1]); P(g, ax + dx, y, paint[3]); } else if (y < 30) P(g, ax + dx, y, C.g3);
    }
  }
  B(g, 2, 29, 2, 5, C.black); // mud flap
  return c;
}

function bakeWheels() { // 6 frames covering 60 degrees (the lug pattern repeats)
  const out = [];
  for (let f = 0; f < 6; f++) {
    const { c, g } = mk(20, 20), a0 = (f / 6) * (Math.PI / 3);
    oval(g, 10, 10, 10, 10, C.black); oval(g, 10, 10, 9, 9, C.g1);
    for (let k = 0; k < 12; k++) { const a = a0 + (k * Math.PI) / 6; P(g, 9.5 + Math.cos(a) * 8.6, 9.5 + Math.sin(a) * 8.6, C.g3); }
    oval(g, 10, 10, 6, 6, C.black); oval(g, 10, 10, 5, 5, C.g4); oval(g, 9.4, 9.4, 3.6, 3.6, C.g5);
    oval(g, 10, 10, 2, 2, C.g3); oval(g, 10, 10, 1, 1, C.g6);
    for (let k = 0; k < 6; k++) { const a = a0 + (k * Math.PI) / 3; P(g, 9.5 + Math.cos(a) * 3.6, 9.5 + Math.sin(a) * 3.6, C.g1); }
    P(g, 4, 5, C.g2); P(g, 5, 4, C.g2); P(g, 6, 3, C.g2);
    out.push(c);
  }
  return out;
}

function bakeRock() {
  const { c, g } = mk(18, 16);
  oval(g, 9, 8, 9, 8, C.black); oval(g, 9, 8, 8, 7, C.g2); oval(g, 8, 7, 6.5, 5.5, C.g3);
  oval(g, 7, 6, 4.5, 3.6, C.g4); oval(g, 6, 5, 2.6, 2, C.g5, 0.6);
  line(g, 10, 4, 12, 9, C.g2); line(g, 12, 9, 10, 12, C.g2); P(g, 5, 10, C.g2);
  return c;
}

function bakeCrate() {
  const { c, g } = mk(13, 10);
  B(g, 0, 0, 13, 10, C.black); B(g, 1, 1, 11, 8, C.b6); B(g, 1, 1, 11, 1, C.b7);
  B(g, 1, 4, 11, 1, C.b5); B(g, 1, 7, 11, 1, C.b5); B(g, 1, 1, 2, 8, C.b4); B(g, 10, 1, 2, 8, C.b4);
  B(g, 5, 3, 3, 4, C.red); B(g, 4, 4, 5, 2, C.red); P(g, 6, 2, C.red); P(g, 6, 7, C.red); P(g, 6, 4, C.pale);
  return c;
}

function bakeNest() {
  const { c, g } = mk(34, 26);
  B(g, 22, 8, 3, 12, C.black); B(g, 23, 6, 2, 13, C.g3); B(g, 23, 6, 1, 13, C.g5);          // mortar tube
  line(g, 24, 16, 29, 22, C.g2); line(g, 23, 16, 19, 22, C.g2);                              // bipod
  B(g, 9, 6, 7, 2, C.o1); B(g, 10, 3, 5, 3, C.o2);                                           // cap
  B(g, 10, 8, 5, 4, C.b5); B(g, 10, 10, 5, 2, C.dred);                                       // face, scarf
  B(g, 8, 12, 9, 9, C.o2); B(g, 8, 12, 2, 9, C.o3); B(g, 15, 13, 5, 2, C.o2); B(g, 19, 12, 2, 3, C.b5); // body, arm
  line(g, 9, 12, 16, 20, C.b2);                                                              // bandolier
  for (const [x, y] of [[1, 19], [12, 19], [23, 19]]) {                   // sandbags
    oval(g, x + 5, y + 3.5, 6, 3.5, C.black); oval(g, x + 5, y + 3.5, 5, 2.6, C.b6); oval(g, x + 4, y + 2.6, 3, 1.2, C.b7);
  }
  return c;
}

function bakeWarn() {
  const { c, g } = mk(13, 12);
  for (let y = 0; y < 12; y++) { const hw = Math.round(y / 2) + 1; B(g, 6 - hw, y, hw * 2 + 1, 1, C.black); if (y > 0 && y < 11) B(g, 7 - hw, y, hw * 2 - 1, 1, C.yellow); }
  B(g, 6, 3, 1, 5, C.black); P(g, 6, 9, C.black);
  return c;
}

function bakeIcon() { // tiny truck for the HUD
  const { c, g } = mk(14, 8);
  B(g, 0, 3, 8, 3, C.b5); B(g, 0, 2, 8, 1, C.b7); B(g, 8, 0, 4, 6, C.r3); B(g, 9, 1, 2, 2, C.u6); B(g, 12, 3, 2, 3, C.r4);
  B(g, 1, 5, 4, 3, C.black); B(g, 9, 5, 4, 3, C.black); P(g, 2, 6, C.g4); P(g, 10, 6, C.g4);
  return c;
}

function bakeHut() {
  const { c, g } = mk(64, 48);
  B(g, 8, 20, 46, 28, C.black); B(g, 9, 21, 44, 27, C.b6);
  for (let x = 13; x < 52; x += 5) B(g, x, 21, 1, 27, C.b5);
  dither(g, 9, 40, 44, 8, C.b4, 0.4);
  B(g, 15, 30, 11, 18, C.black); B(g, 16, 31, 9, 17, C.b3); P(g, 23, 40, C.yellow);
  B(g, 33, 28, 14, 11, C.black); B(g, 34, 29, 12, 9, C.yellow); B(g, 34, 29, 12, 2, C.pale); B(g, 39, 29, 1, 9, C.b3); B(g, 34, 33, 12, 1, C.b3);
  for (let y = 0; y < 22; y++) { // thatch
    const hw = 10 + y * 1.1, col = y % 4 === 0 ? C.b3 : y % 4 === 1 ? C.b7 : C.b6;
    B(g, 31 - hw, y, hw * 2, 1, col);
    P(g, 31 - hw, y, C.black); P(g, 31 + hw - 1, y, C.black);
    for (let x = Math.round(31 - hw) + 2; x < 31 + hw - 2; x += 3) if (hash(x * 3.1 + y) > 0.6) P(g, x, y, C.b4);
  }
  B(g, 6, 22, 52, 1, C.black);
  // oil drums
  for (const [x, col, hi] of [[52, C.red, C.r5], [58, C.u4, C.u6]]) {
    B(g, x - 1, 35, 7, 13, C.black); B(g, x, 36, 5, 12, col); B(g, x, 36, 1, 12, hi); B(g, x, 39, 5, 1, C.black); B(g, x, 44, 5, 1, C.black);
  }
  return c;
}

function bakeCloud(rnd, [hi, lo], wd) {
  const { c, g } = mk(wd, 28);
  const n = 5 + Math.floor(rnd() * 4);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    const x = 12 + ((wd - 24) * i) / (n - 1), r = 6 + hash(i * 7.7 + wd) * 7;
    if (pass === 0) oval(g, x, 18, r + 2, r * 0.7 + 1, lo); else oval(g, x - 1, 16, r, r * 0.65, hi);
  }
  B(g, 6, 21, wd - 12, 3, lo); dither(g, 6, 20, wd - 12, 2, hi, 0.5);
  return c;
}

// ---------- Scenery painters ----------

function broadleaf(g, x, base, h, cols, rnd) {
  const tw = Math.max(2, Math.round(h / 14));
  B(g, x - tw / 2, base - h * 0.62, tw, h * 0.62, cols.trunk[0]); B(g, x - tw / 2, base - h * 0.62, 1, h * 0.62, cols.trunk[1]);
  line(g, x, base - h * 0.45, x - h * 0.16, base - h * 0.66, cols.trunk[0]); line(g, x, base - h * 0.5, x + h * 0.18, base - h * 0.7, cols.trunk[0]);
  const n = 6 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283, d = rnd() * h * 0.24;
    foliage(g, x + Math.cos(a) * d * 1.5, base - h * 0.74 + Math.sin(a) * d * 0.8, h * 0.17 + rnd() * h * 0.08, h * 0.12 + rnd() * h * 0.06, cols.leaf, rnd() * 1000);
  }
  if (rnd() < 0.5) { const vx = x + (rnd() - 0.5) * h * 0.4; for (let y = base - h * 0.6; y < base - h * 0.25; y++) if (Math.round(y) % 3) P(g, vx + Math.sin(y * 0.3), y, cols.leaf[0]); } // vine
}

export function palm(g, x, base, h, cols, rnd) {
  const lean = (rnd() - 0.5) * h * 0.35;
  for (let i = 0; i < h; i++) { const t = i / h, px = x + lean * t * t; B(g, px - 1, base - i, 3, 1, i % 4 === 0 ? cols.trunk[0] : cols.trunk[1]); P(g, px + 1, base - i, cols.trunk[0]); }
  const tx = x + lean, ty = base - h;
  for (let k = 0; k < 8; k++) {
    const a = -Math.PI * (0.04 + (0.92 * k) / 7), len = h * 0.42 * (0.8 + rnd() * 0.4);
    for (let s = 0; s < len; s++) {
      const t = s / len, fx = tx + Math.cos(a) * s, fy = ty + Math.sin(a) * s * 0.6 + t * t * len * 0.7;
      B(g, fx, fy, 2, 1, k % 2 ? cols.leaf[1] : cols.leaf[2]);
      if (s % 2 === 0) B(g, fx, fy + 1, 1, 1 + t * 4, cols.leaf[0]);
    }
  }
  oval(g, tx, ty + 1, 3, 2, cols.trunk[0]);
}

function deadTree(g, x, base, h, cols, rnd) {
  B(g, x - 1, base - h, 3, h, cols.trunk[0]); B(g, x - 1, base - h, 1, h, cols.trunk[1]);
  for (let k = 0; k < 5; k++) {
    const y = base - h * (0.4 + rnd() * 0.55), dir = k % 2 ? 1 : -1, len = h * (0.15 + rnd() * 0.25);
    line(g, x, y, x + dir * len, y - len * 0.7, cols.trunk[0]);
    line(g, x + dir * len * 0.6, y - len * 0.42, x + dir * len * 0.9, y - len * 0.95, cols.trunk[0]);
  }
}

// A butte: capped cliff with uneven ledges on each side, broken strata, fissures and a scree skirt.
// Lit from the left; every pixel is toned individually so nothing reads as ruled lines.
function spire(g, x, base, h, cols, rnd) {
  const [d, m, l] = cols.leaf, seed = rnd() * 1000, wd = h * (0.22 + rnd() * 0.2);
  x = Math.round(x); base = Math.round(base); h = Math.round(h);
  const side = () => Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ at: 0.15 + rnd() * 0.5, add: 0.1 + rnd() * 0.22 }));
  const LL = side(), RR = side(), talus = 0.72 + rnd() * 0.1;
  const half = (i, ledges, s) => {
    const t = i / h;
    let w = 0.55;
    for (const k of ledges) if (t > k.at) w += k.add;
    if (t > talus) w += ((t - talus) / (1 - talus)) * 0.9;
    return Math.max(2, wd * w + (hash(seed + s + Math.floor(i / 3) * 1.9) - 0.5) * 3);
  };
  let pL = 0, pR = 0;
  for (let i = 0; i < h; i++) {
    const y = base - h + i, L = half(i, LL, 0), R = half(i, RR, 50), t = i / h, x0 = Math.round(x - L), x1 = Math.round(x + R);
    for (let px = x0; px < x1; px++) {
      const u = (px - x0) / (x1 - x0);
      let v = 1 - u * 1.7 + (hash(px * 3.3 + seed) - 0.5) * 0.3;            // lit left, streaked by column
      const band = Math.floor((i + 3 * Math.sin(px * 0.09 + seed)) / 8);
      if (hash(band * 2.3 + seed) > 0.62) v -= 0.22;                         // broken strata
      if (hash(px * 7.7 + seed) > 0.93 && hash(px + band * 1.7) > 0.3) v -= 0.5; // fissures
      if (t > talus) v = 0.3 - u * 0.5 + (hash(px * 1.3 + i * 5.1) - 0.5) * 0.9; // scree
      const b = (bayer(px, y) - 0.5) * 0.24;
      P(g, px, y, v + b > 0.5 ? l : v + b > -0.05 ? m : d);
    }
    if (i === 0) B(g, x0, y, x1 - x0, 1, l);
    else { if (L > pL + 1.5) B(g, x0, y, L - pL + 1, 1, l); if (R > pR + 1.5) B(g, Math.round(x + pR), y, R - pR, 1, m); } // ledge lips
    pL = L; pR = R;
  }
}

function boulder(g, x, base, h, cols) { clump(g, x, base - h * 0.12, h * 0.2, h * 0.13, [C.g2, C.g3, C.g4]); P(g, x, base - h * 0.2, cols.leaf[0]); }

function derrick(g, x, base, h, cols) {
  const hw = h * 0.16;
  for (let i = 0; i <= h; i++) { const t = i / h, w = 1 + hw * t, y = base - h + i; P(g, x - w, y, cols.leaf[1]); P(g, x + w, y, cols.leaf[1]); }
  for (let i = 8; i < h; i += 10) {
    const w0 = 1 + hw * (i / h), w1 = 1 + hw * ((i + 10) / h), y = base - h + i;
    B(g, x - w0, y, w0 * 2, 1, cols.leaf[1]);
    line(g, x - w0, y, x + w1, y + 10, cols.leaf[1]); line(g, x + w0, y, x - w1, y + 10, cols.leaf[1]);
  }
  B(g, x - 2, base - h - 3, 4, 3, cols.leaf[2]); P(g, x, base - h - 5, C.red);
}

function tank(g, x, base, h, cols) {
  const wd = h * 0.5, th = h * 0.42;
  B(g, x - wd, base - th, wd * 2, th, cols.leaf[1]); B(g, x - wd, base - th, wd * 0.35, th, cols.leaf[2]); B(g, x + wd * 0.5, base - th, wd * 0.5, th, cols.leaf[0]);
  oval(g, x, base - th, wd, 3, cols.leaf[2]);
  for (let y = base - th + 5; y < base; y += 6) B(g, x - wd, y, wd * 2, 1, cols.leaf[0]);
  line(g, x + wd, base, x + wd + 5, base - th, cols.leaf[1]); P(g, x - wd + 3, base - th - 4, C.yellow);
}

// Dry-country tree: forked trunk under a low, wide, flat-topped canopy.
function scrub(g, x, base, h, cols, rnd) {
  const top = base - h * 0.72;
  B(g, x - 1, base - h * 0.4, 3, h * 0.4, cols.trunk[0]); B(g, x - 1, base - h * 0.4, 1, h * 0.4, cols.trunk[1]);
  for (const dir of [-1, 1]) { line(g, x, base - h * 0.38, x + dir * h * 0.3, top + 2, cols.trunk[0]); line(g, x + dir, base - h * 0.38, x + dir * h * 0.3 + dir, top + 2, cols.trunk[0]); }
  line(g, x, base - h * 0.4, x + (rnd() - 0.5) * h * 0.1, top, cols.trunk[0]);
  const n = 4 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    foliage(g, x + u * h * 0.42 + (rnd() - 0.5) * 4, top - (1 - u * u) * h * 0.1 + (rnd() - 0.5) * 3, h * 0.2 + rnd() * h * 0.06, h * 0.09 + rnd() * h * 0.04, cols.leaf, rnd() * 1000);
  }
}

function plant(kind, g, x, base, h, cols, rnd) {
  const r = rnd();
  if (kind === 'jungle') return (r < 0.32 ? palm : broadleaf)(g, x, base, h, cols, rnd);
  if (kind === 'slide') return (r < 0.3 ? deadTree : r < 0.45 ? boulder : broadleaf)(g, x, base, h * (r < 0.45 ? 1 : 0.85), cols, rnd);
  if (kind === 'canyon') { // sandstone buttes among scrub, so rock reads as rock and green reads as trees
    if (r < 0.38) return spire(g, x, base, h, { ...cols, leaf: cols.rock }, rnd);
    return (r < 0.82 ? scrub : deadTree)(g, x, base, h * (r < 0.82 ? 0.5 : 0.55), cols, rnd);
  }
  if (kind === 'cliff') return (r < 0.6 ? spire : deadTree)(g, x, base, h * (r < 0.6 ? 1 : 0.6), cols, rnd);
  return (r < 0.45 ? derrick : tank)(g, x, base, h * (r < 0.45 ? 1 : 0.7), cols, rnd);
}

const SW = 960; // scenery strips tile horizontally at this width

function bakeFar(th, rnd) {
  const Hs = 150, { c, g } = mk(SW, Hs), [sh, base, li] = th.far, k = (2 * Math.PI) / SW;
  const ph = [rnd() * 6, rnd() * 6, rnd() * 6, rnd() * 6];
  const ridge = (x) => 70 + 34 * Math.sin(k * 2 * x + ph[0]) + 20 * Math.sin(k * 5 * x + ph[1]) + 9 * Math.sin(k * 11 * x + ph[2]) + 4 * Math.sin(k * 23 * x + ph[3]);
  for (let x = 0; x < SW; x++) {
    const r = ridge(x) + 2 * (hash(Math.floor(x / 3)) - 0.5), top = Math.round(Hs - r), slope = ridge(x + 3) - ridge(x - 3);
    B(g, x, top, 1, Hs - top, base);
    const depth = 12 + Math.abs(slope) * 6 + hash(x * 0.37) * 8;
    g.fillStyle = slope > 0 ? li : sh;
    for (let y = top; y < top + depth && y < Hs; y++) if (bayer(x, y) < 1 - ((y - top) / depth) * 0.9) g.fillRect(x, y, 1, 1);
    if (hash(x * 1.7) > 0.86) { g.fillStyle = sh; const len = 24 + hash(x) * 36; for (let y = top + 5; y < top + len && y < Hs; y++) if (bayer(x, y) < 0.5) g.fillRect(x, y, 1, 1); }
    if (th.snow && r > 98) B(g, x, top, 1, (r - 98) * 0.6 + hash(x) * 2, slope > 0 ? th.snow : li);
    g.fillStyle = th.haze;
    for (let y = Hs - 50; y < Hs; y++) if (bayer(x, y) < ((y - (Hs - 50)) / 50) * 0.8) g.fillRect(x, y, 1, 1);
  }
  return c;
}

function bakeHill(th, rnd) {
  const Hs = 100, { c, g } = mk(SW, Hs), [d, m, l] = th.hill, k = (2 * Math.PI) / SW;
  const p = [rnd() * 6, rnd() * 6, rnd() * 6];
  if (th.kind === 'cliff' || th.kind === 'canyon') { // a horizon of mesas: flat caps, short cliffs, long scree slopes
    const mesas = Array.from({ length: 9 }, (_, i) => ({ c: ((i + 0.2 + rnd() * 0.6) * SW) / 9, w: 26 + rnd() * 44, h: 24 + rnd() * 30 }));
    const ridge = (x) => {
      let r = 0;
      for (const ms of mesas) {
        let dx = Math.abs(x - ms.c); dx = Math.min(dx, SW - dx);
        const e = dx - ms.w, v = e <= 0 ? ms.h : e < 5 ? ms.h * (1 - (0.4 * e) / 5) : Math.max(0, ms.h * 0.6 - (e - 5) * 0.75);
        if (v > r) r = v;
      }
      return 26 + r + (hash(Math.floor(x / 4) * 1.3) - 0.5) * 3;
    };
    const seed = rnd() * 100;
    for (let x = 0; x < SW; x++) {
      const top = Math.round(Hs - ridge(x)), slope = ridge(x + 3) - ridge(x - 3);
      for (let y = top; y < Hs; y++) {
        let v = (slope > 1.5 ? 0.75 : slope < -1.5 ? -0.3 : 0.25) + (hash(x * 3.1 + seed) - 0.5) * 0.3;
        if (hash(Math.floor((y + 3 * Math.sin(x * 0.05 + seed)) / 7) * 2.3 + seed) > 0.6) v -= 0.25;
        if (hash(x * 7.7 + seed) > 0.94) v -= 0.4;
        if (y - top < 2) v += 0.5;
        if (y > Hs - 20) v = 0.2 + (hash(x * 1.3 + y * 5.1) - 0.5) * 0.7;
        const b = (bayer(x, y) - 0.5) * 0.24;
        P(g, x, y, v + b > 0.5 ? l : v + b > -0.05 ? m : d);
      }
    }
    return c;
  }
  const flat = th.kind === 'oil';
  const ridge = (x) => (flat ? 26 + 6 * Math.sin(k * 3 * x + p[0]) : 46 + 16 * Math.sin(k * 3 * x + p[0]) + 9 * Math.sin(k * 7 * x + p[1]) + 4 * Math.sin(k * 17 * x + p[2]));
  for (let x = 0; x < SW; x++) { const top = Math.round(Hs - ridge(x)); B(g, x, top, 1, Hs - top, m); }
  if (flat) {
    for (let i = 0; i < 16; i++) { const x = rnd() * SW; plant('oil', g, x, Hs - ridge(x) + 2, 26 + rnd() * 30, { leaf: [d, d, m] }, rnd); }
    return c;
  }
  for (let i = 0; i < 700; i++) { // tree-covered slopes
    const x = rnd() * SW, top = Hs - ridge(x), y = top + rnd() * rnd() * (Hs - top);
    const rx = 4 + rnd() * 6, ry = 2 + rnd() * 3;
    for (const dx of x < 12 ? [0, SW] : x > SW - 12 ? [0, -SW] : [0]) clump(g, x + dx, y, rx, ry, [d, m, l]);
  }
  return c;
}

function bakeTrees(th, rnd, Hs, count, hMin, hMax, leaf, trunk, rock = leaf) {
  const { c, g } = mk(SW, Hs), cols = { leaf, trunk, rock };
  const items = Array.from({ length: count }, (_, i) => ({ x: ((i + rnd() * 0.8) * SW) / count, h: hMin + rnd() * (hMax - hMin), seed: Math.floor(rnd() * 1e9) }));
  items.sort((a, b) => b.h - a.h);
  for (const it of items) {
    for (const dx of it.x < 90 ? [0, SW] : it.x > SW - 90 ? [0, -SW] : [0]) plant(th.kind, g, it.x + dx, Hs - 4, it.h, cols, mulberry32(it.seed));
  }
  const bush = th.kind === 'oil' || th.kind === 'cliff' ? [leaf[0], leaf[0], leaf[1]] : leaf;
  for (let x = -10; x < SW + 10; x += 11) foliage(g, x + rnd() * 8, Hs - 5 - rnd() * 5, 9 + rnd() * 8, 5 + rnd() * 5, bush, x * 3.1);
  B(g, 0, Hs - 5, SW, 5, leaf[0]);
  return c;
}

function bakeDirt(th, rnd) { // 64 wide (tiles), 80 deep
  const { c, g } = mk(64, 80), [d0, d1, d2, hi] = th.dirt;
  for (let x = 0; x < 64; x++) {
    const a = 11 + 2 * Math.sin((x / 64) * 6.283), b = 40 + 4 * Math.sin((x / 64) * 12.566 + 1);
    for (let y = 0; y < 80; y++) {
      let col = y < a ? d2 : y < b ? d1 : d0;
      if (y >= a - 3 && y < a && bayer(x, y) < (y - a + 4) / 4) col = d1;
      if (y >= b - 6 && y < b && bayer(x, y) < (y - b + 7) / 7) col = d0;
      P(g, x, y, col);
    }
  }
  for (let i = 0; i < 70; i++) P(g, rnd() * 64, rnd() * 80, rnd() < 0.5 ? d0 : d2);
  for (let i = 0; i < 9; i++) { // buried stones
    const x = rnd() * 64, y = 8 + rnd() * 66, rx = 2 + rnd() * 3, ry = 1.5 + rnd() * 1.5;
    for (const dx of [0, -64, 64]) { oval(g, x + dx, y + 1, rx, ry, d0); oval(g, x + dx, y, rx, ry, hi); oval(g, x + dx + 0.6, y + 0.6, rx * 0.7, ry * 0.6, d2); }
  }
  for (let i = 0; i < 5; i++) { const x = rnd() * 64; let y = 2; for (let s = 0; s < 8 + rnd() * 10; s++) { P(g, (x + Math.sin(s) * 1.5 + 64) % 64, y, d0); y += 1; } } // roots
  return c;
}

function bakeSky(th) {
  const { c, g } = mk(W, H), n = th.sky.length, span = H * 0.72;
  for (let y = 0; y < H; y++) {
    const t = Math.min(n - 1.001, (y / span) * (n - 1)), i = Math.floor(t), f = t - i;
    B(g, 0, y, W, 1, th.sky[i]);
    g.fillStyle = th.sky[i + 1];
    for (let x = 0; x < W; x++) if (bayer(x, y) < f) g.fillRect(x, y, 1, 1);
  }
  if (th.stars) for (let k = 0; k < 110; k++) P(g, hash(k) * W, hash(k + 300) * 170, hash(k + 9) > 0.8 ? C.white : hash(k + 9) > 0.4 ? C.u7 : C.u5);
  if (th.sun) {
    const s = th.sun;
    oval(g, s.x, s.y, s.r + 14, s.r + 14, s.glow, 0.2); oval(g, s.x, s.y, s.r + 7, s.r + 7, s.glow, 0.5);
    oval(g, s.x, s.y, s.r + 2, s.r + 2, s.glow); oval(g, s.x, s.y, s.r, s.r, s.c);
  }
  if (th.moon) {
    const m = th.moon;
    oval(g, m.x, m.y, m.r + 8, m.r + 8, C.u3, 0.3); oval(g, m.x, m.y, m.r, m.r, C.u8);
    oval(g, m.x + 4, m.y - 2, m.r - 2, m.r - 1, C.u7, 0.5); oval(g, m.x - 3, m.y + 3, 2, 2, C.u7); oval(g, m.x + 2, m.y - 4, 1.5, 1.5, C.u7);
  }
  return c;
}

function bakeForeground(th, rnd) { // out-of-focus leaves passing close to the camera
  const { c, g } = mk(720, 40), [d, m] = th.fg;
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 720, big = rnd() < 0.4;
    for (const dx of [0, -720, 720]) {
      if (big) { for (let k = 0; k < 7; k++) { const a = -Math.PI * (0.15 + 0.1 * k), len = 22 + hash(i * 3 + k) * 14; for (let s = 0; s < len; s++) { const t = s / len; B(g, x + dx + Math.cos(a) * s, 40 + Math.sin(a) * s + t * t * 10, 3, 2, k % 3 ? d : m); } } }
      else oval(g, x + dx, 38, 14 + hash(i) * 12, 8 + hash(i + 5) * 8, d);
    }
  }
  return c;
}

function bakeProps(th) {
  const [g0, g1, g2, g3] = th.grass, out = [];
  const add = (w, h, fn) => { const { c, g } = mk(w, h); fn(g); out.push(c); };
  const rockS = (g) => { oval(g, 5, 4, 5, 3.5, C.black); oval(g, 5, 4, 4.2, 2.8, C.g3); oval(g, 4, 3, 2.6, 1.6, C.g5); };
  const tuft = (g) => { for (let k = 0; k < 6; k++) line(g, 5, 8, 1 + k * 1.7, 1 + Math.abs(k - 2.5) * 1.6, k % 2 ? g2 : g1); P(g, 5, 2, g3); };
  const fern = (g) => { for (let k = 0; k < 6; k++) { const a = -Math.PI * (0.1 + 0.16 * k); for (let s = 0; s < 9; s++) { const t = s / 9; B(g, 9 + Math.cos(a) * s, 10 + Math.sin(a) * s + t * t * 4, 2, 1, s % 2 ? g2 : g1); } } };
  const flower = (col) => (g) => { B(g, 3, 4, 1, 6, g1); P(g, 2, 7, g2); B(g, 2, 1, 3, 3, col); P(g, 3, 2, C.yellow); P(g, 3, 0, col); P(g, 1, 2, col); P(g, 5, 2, col); };
  const bush = (g) => { clump(g, 8, 7, 7, 5, [C.b2, C.b4, C.b6]); line(g, 8, 10, 3, 2, C.b3); line(g, 8, 10, 12, 1, C.b3); };
  const stump = (g) => { B(g, 1, 3, 9, 7, C.b2); B(g, 2, 3, 7, 7, C.b4); B(g, 2, 3, 2, 7, C.b5); oval(g, 5.5, 3, 4.5, 2, C.b7); oval(g, 5.5, 3, 2.5, 1, C.b5); };
  const reeds = (g) => { for (let k = 0; k < 4; k++) { B(g, 1 + k * 2, 3 + (k % 2) * 2, 1, 11, g1); B(g, 1 + k * 2, 2 + (k % 2) * 2, 1, 3, C.b3); } };
  const valve = (g) => { B(g, 4, 4, 2, 8, C.g3); B(g, 1, 2, 8, 2, C.red); B(g, 4, 1, 2, 1, C.g5); B(g, 2, 9, 6, 3, C.g2); };
  const pebbles = (g) => { oval(g, 2, 3, 2, 1.5, C.g4); oval(g, 7, 3.5, 1.5, 1, C.g3); P(g, 4, 4, C.g5); };
  if (th.kind === 'jungle') { add(18, 12, fern); add(10, 9, tuft); add(7, 10, flower(th.rain ? C.u7 : C.red)); add(7, 10, flower(C.yellow)); add(10, 8, rockS); if (th.rain) add(8, 14, reeds); }
  else if (th.kind === 'cliff' || th.kind === 'canyon') { add(10, 8, rockS); add(16, 12, bush); add(10, 6, pebbles); add(10, 6, pebbles); }
  else if (th.kind === 'slide') { add(11, 10, stump); add(10, 8, rockS); add(16, 12, bush); add(10, 9, tuft); add(18, 12, fern); }
  else { add(10, 8, rockS); add(10, 9, tuft); add(10, 12, valve); add(10, 6, pebbles); }
  return out;
}

// ---------- Asset sets ----------

let shared = null;
export function sharedArt() {
  if (!shared) {
    const rnd = mulberry32(7);
    shared = {
      trucks: {
        revenant: bakeTruck([C.r1, C.r2, C.r3, C.r4, C.r5]),
        warlock: bakeTruck(['#4a3406', '#7a5a0c', '#b88a14', '#dcb02c', '#f6d868'], false),
      },
      wheels: bakeWheels(), rock: bakeRock(), crate: bakeCrate(), warn: bakeWarn(), nest: bakeNest(), icon: bakeIcon(), hut: bakeHut(),
    };
    shared.rnd = rnd;
  }
  return shared;
}

const themeCache = new Map();
export function themeArt(th) {
  let a = themeCache.get(th);
  if (!a) {
    const rnd = mulberry32(th.sky.length * 97 + th.kind.length * 13 + (th.rain ? 5 : 0));
    a = {
      sky: bakeSky(th), far: bakeFar(th, rnd), hill: bakeHill(th, rnd),
      trees: bakeTrees(th, rnd, 120, 34, 44, 92, th.trees, [th.trees[0], th.trees[0]], th.rockFar),
      near: bakeTrees(th, rnd, 170, th.kind === 'canyon' ? 22 : 15, 84, 150, th.near, th.trunk, th.rock),
      dirt: bakeDirt(th, rnd), props: bakeProps(th),
      fg: th.fg ? bakeForeground(th, rnd) : null,
      clouds: th.clouds ? [bakeCloud(rnd, th.clouds, 70), bakeCloud(rnd, th.clouds, 104), bakeCloud(rnd, th.clouds, 48)] : [],
    };
    themeCache.set(th, a);
  }
  return a;
}
