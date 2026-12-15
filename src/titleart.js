// The title screen painting: a blood-orange sky with a skull in the smoke, a cliff road, and the logo.
// Painted once per session onto a 480x270 canvas using a single dark-red-to-cream ramp.
import { W, H, TITLE_LINES } from './config.js';
import { GLYPHS } from './sprites.js';
import { mk, bayer, hash, oval, dither, palm, clump, sharedArt } from './art.js';

const K = ['#120406', '#2a0a08', '#4a120a', '#7a1c0c', '#a83210', '#d4501a', '#f07a2a', '#f8a850', '#fcd8a0'];

// Smooth value noise and a 3-octave sum, for clouds.
function noise(x, y) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    fx = x - xi,
    fy = y - yi;
  const s = (v) => v * v * (3 - 2 * v),
    h = (a, b) => hash(a * 57.3 + b * 131.7);
  const a = h(xi, yi),
    b = h(xi + 1, yi),
    c = h(xi, yi + 1),
    d = h(xi + 1, yi + 1);
  return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy);
}
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;
const ell = (x, y, cx, cy, rx, ry) => Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2);

function skull(px, py, n) {
  // brightness offset: bone glows, hollows go dark
  const x = 240 + (px - 240) / 0.8,
    y = 50 + (py - 44) / 0.8;
  const bone = Math.max(
    ell(x, y, 240, 50, 64, 50),
    ell(x, y, 240, 94, 36, 30) * 0.9,
    ell(x, y, 204, 78, 16, 12) * 0.7,
    ell(x, y, 276, 78, 16, 12) * 0.7,
  );
  if (bone <= 0) return [0, 0];
  let v = Math.sqrt(bone) * 0.5 * (0.6 + n * 0.8);
  const hollow = Math.max(
    ell(x, y, 217, 56, 18, 15),
    ell(x, y, 263, 56, 18, 15),
    ell(x, y, 236, 82, 6, 11),
    ell(x, y, 244, 82, 6, 11),
  );
  v -= Math.min(1, hollow * 2.2) * 0.6;
  if (y > 99 && y < 116 && Math.abs(x - 240) < 27) {
    if (Math.round(x - 240 + 28) % 8 === 0 || Math.abs(y - 107) < 1) v -= 0.3;
    else v += 0.08;
  }
  return [v, Math.min(1, bone * 3)];
}

function paintSky(g) {
  const HZ = 198;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const n = fbm(x * 0.011 + y * 0.004, y * 0.055),
        n2 = fbm(x * 0.03 + 40, y * 0.09 + 9);
      let lum = 0.1 + 0.78 * Math.min(1, y / HZ) ** 1.5 + (n - 0.5) * 0.5 + (n2 - 0.5) * 0.16;
      const [sk, mask] = skull(x, y, n);
      if (n < 0.44) lum -= (0.44 - n) * 3.2 * (1 - (y / HZ) * 0.6) * (1 - mask * 0.8); // dark cloud bands
      lum += sk;
      lum += ell(x, y, 352, 196, 150, 60) * 0.3; // glow behind the cliff edge
      const f = Math.max(0, Math.min(7.999, lum * 8)),
        i = Math.floor(f);
      g.fillStyle = bayer(x, y) < f - i ? K[i + 1] : K[i];
      g.fillRect(x, y, 1, 1);
    }
}

function paintRidges(g) {
  for (const [base, amp, col, hazeTo, ph] of [
    [196, 30, 3, 5, 0.4],
    [212, 24, 2, 3, 2.1],
  ]) {
    for (let x = 0; x < W; x++) {
      const top = Math.round(
        base - amp * (0.5 + 0.5 * Math.sin(x * 0.013 + ph)) - 8 * Math.sin(x * 0.041 + ph * 3) - 3 * Math.sin(x * 0.13),
      );
      g.fillStyle = K[col];
      g.fillRect(x, top, 1, H - top);
      g.fillStyle = K[hazeTo];
      for (let y = top; y < top + 5; y++) if (bayer(x, y) < 0.5 - (y - top) * 0.1) g.fillRect(x, y, 1, 1); // rim light
    }
  }
}

function paintCliff(g) {
  const topAt = (x) => 214 + Math.round(2 * Math.sin(x * 0.07));
  for (let x = 236; x < W; x++) {
    const top = topAt(x),
      edge = x < 262 ? top + (262 - x) * 2.6 : top; // sloping left face
    for (let y = Math.round(edge); y < H; y++) {
      const st = hash(Math.floor((x + (y - 214) * 0.3) / 3) * 1.7),
        d = (y - edge) / 56;
      const i = st > 0.7 ? 3 : st > 0.35 ? 2 : 1;
      g.fillStyle = K[Math.max(0, bayer(x, y) < d ? i - 1 : i)];
      g.fillRect(x, y, 1, 1);
    }
    if (x >= 262) {
      g.fillStyle = K[6];
      g.fillRect(x, top, 1, 1);
      g.fillStyle = K[4];
      g.fillRect(x, top + 1, 1, 2);
    }
  }
  for (let t = 0; t <= 1; t += 0.004) {
    // the road, winding down toward the viewer
    const x = 372 + 80 * t + 30 * Math.sin(t * 5.2),
      y = 214 + 58 * t * t + 2,
      wd = 5 + 40 * t;
    g.fillStyle = K[t < 0.5 ? 6 : 5];
    g.fillRect(Math.round(x - wd / 2), Math.round(y), Math.round(wd), 2);
    g.fillStyle = K[7];
    g.fillRect(Math.round(x - wd / 2), Math.round(y), Math.max(1, Math.round(wd * 0.18)), 1);
    g.fillStyle = K[3];
    g.fillRect(Math.round(x - wd * 0.2), Math.round(y), Math.max(1, Math.round(wd * 0.07)), 2);
    g.fillRect(Math.round(x + wd * 0.2), Math.round(y), Math.max(1, Math.round(wd * 0.07)), 2);
  }
}

function paintTruck(g) {
  const A = sharedArt(),
    { c: tmp, g: tg } = mk(80, 48),
    left = 330,
    base = 214;
  [2, 17, 32].forEach((c) => tg.drawImage(A.crate, c, 1));
  tg.drawImage(A.trucks.revenant, 0, 1);
  tg.drawImage(A.wheels[1], 6, 28);
  tg.drawImage(A.wheels[3], 54, 28);
  tg.globalCompositeOperation = 'source-atop'; // sink it into silhouette against the glow
  tg.fillStyle = 'rgba(18,4,6,0.72)';
  tg.fillRect(0, 0, 80, 48);
  g.drawImage(tmp, left, base - 48);
  g.fillStyle = K[8];
  g.fillRect(left + 77, base - 29, 3, 3); // one lamp burning
  dither(g, left + 80, base - 31, 30, 7, K[7], 0.3);
}

function paintJungle(g, rnd) {
  const far = { trunk: [K[2], K[2]], leaf: [K[2], K[2], K[3]] },
    near = { trunk: [K[0], K[0]], leaf: [K[0], K[0], K[1]] };
  for (const [x, h] of [
    [112, 70],
    [166, 58],
    [214, 46],
  ])
    palm(g, x, 272, h, far, rnd);
  for (let x = -10; x < 250; x += 14) clump(g, x, 268 - hash(x) * 6, 14, 9, [K[1], K[1], K[2]]);
  for (const [x, h] of [
    [30, 158],
    [86, 104],
    [-4, 96],
  ]) {
    palm(g, x, 274, h, near, rnd);
    palm(g, x, 274, h, near, rnd);
  }
  for (let x = -10; x < 150; x += 12) oval(g, x, 270, 13, 8 + hash(x + 3) * 6, K[0]);
  palm(g, 462, 236, 108, near, rnd);
  palm(g, 462, 236, 108, near, rnd);
  palm(g, 436, 250, 66, near, rnd);
  for (let i = 0; i < 12; i++) oval(g, 420 + i * 6, 244 - i * 3.2 + hash(i) * 6, 12, 9, i % 3 ? K[0] : K[1]);
  for (let i = 0; i < 8; i++) oval(g, 446 + i * 6, 262 - hash(i + 9) * 8, 12, 10, K[0]);
}

// depth scales the extrusion and outline, so a small line of lettering isn't swamped by its own shadow
function paintLogo(g, str, cy, sc, depth = 1) {
  const wd = str.length * 6 * sc - sc,
    lean = 0.24,
    x0 = Math.round((W - wd) / 2 - 3 * sc * lean),
    y0 = Math.round(cy - 3.5 * sc);
  const blocks = [];
  [...str].forEach((ch, i) => {
    const gl = GLYPHS[ch];
    if (gl)
      for (let r = 0; r < 7; r++)
        for (let c = 0; c < 5; c++)
          if (gl[r][c] === '1')
            blocks.push([x0 + i * 6 * sc + c * sc + Math.round((6 - r) * sc * lean), y0 + r * sc, r]);
  });
  const pass = (dy, grow, col) => {
    g.fillStyle = col;
    for (const [x, y] of blocks) g.fillRect(x - grow, y + dy - grow, sc + 2 + grow * 2, sc + grow * 2);
  };
  const e = (n) => Math.max(1, Math.round(n * depth)),
    grow = depth < 1 ? 2 : 3;
  for (let d = 0; d <= e(9) + 2; d++) pass(d, grow, K[0]); // heavy outline and cast shadow
  for (let d = e(9); d > e(6); d--) pass(d, 0, K[3]); // stacked extrusion
  for (let d = e(6); d > e(3); d--) pass(d, 0, K[5]);
  for (let d = e(3); d >= 1; d--) pass(d, 0, K[6]);
  pass(0, 0, K[8]);
  for (const [x, y, r] of blocks) {
    // weathered lower edge, bright top edge
    if (r >= 4) dither(g, x, y, sc + 2, sc, K[6], (r - 3) * 0.13);
    if (hash(x * 0.37 + y) > 0.8) {
      g.fillStyle = K[6];
      g.fillRect(x + Math.floor(hash(x + y) * sc), y + Math.floor(hash(x - y) * sc), 1, 1);
    }
  }
}

let baked = null;
export function titleArt() {
  if (!baked) {
    const { c, g } = mk(W, H);
    let seed = 5;
    const rnd = () => hash(seed++);
    paintSky(g);
    paintRidges(g);
    paintCliff(g);
    paintTruck(g);
    paintJungle(g, rnd);
    paintLogo(g, TITLE_LINES[0], 104, 3, 0.5);
    paintLogo(g, TITLE_LINES[1], 140, 6);
    baked = c;
  }
  return baked;
}
