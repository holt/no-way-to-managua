// Single pieces of scenery, each painted standing on a base line: trees, palms, rock spires, oil-field ironwork.

import { PAL as C } from '../config.js';
import { hash, bayer, B, P, line, oval, clump, foliage } from './paint.js';

function broadleaf(g, x, base, h, cols, rnd) {
  const tw = Math.max(2, Math.round(h / 14));
  B(g, x - tw / 2, base - h * 0.62, tw, h * 0.62, cols.trunk[0]);
  B(g, x - tw / 2, base - h * 0.62, 1, h * 0.62, cols.trunk[1]);
  line(g, x, base - h * 0.45, x - h * 0.16, base - h * 0.66, cols.trunk[0]);
  line(g, x, base - h * 0.5, x + h * 0.18, base - h * 0.7, cols.trunk[0]);
  const n = 6 + Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283,
      d = rnd() * h * 0.24;
    foliage(
      g,
      x + Math.cos(a) * d * 1.5,
      base - h * 0.74 + Math.sin(a) * d * 0.8,
      h * 0.17 + rnd() * h * 0.08,
      h * 0.12 + rnd() * h * 0.06,
      cols.leaf,
      rnd() * 1000,
    );
  }
  if (rnd() < 0.5) {
    const vx = x + (rnd() - 0.5) * h * 0.4;
    for (let y = base - h * 0.6; y < base - h * 0.25; y++)
      if (Math.round(y) % 3) P(g, vx + Math.sin(y * 0.3), y, cols.leaf[0]);
  } // vine
}

export function palm(g, x, base, h, cols, rnd) {
  const lean = (rnd() - 0.5) * h * 0.35;
  for (let i = 0; i < h; i++) {
    const t = i / h,
      px = x + lean * t * t;
    B(g, px - 1, base - i, 3, 1, i % 4 === 0 ? cols.trunk[0] : cols.trunk[1]);
    P(g, px + 1, base - i, cols.trunk[0]);
  }
  const tx = x + lean,
    ty = base - h;
  for (let k = 0; k < 8; k++) {
    const a = -Math.PI * (0.04 + (0.92 * k) / 7),
      len = h * 0.42 * (0.8 + rnd() * 0.4);
    for (let s = 0; s < len; s++) {
      const t = s / len,
        fx = tx + Math.cos(a) * s,
        fy = ty + Math.sin(a) * s * 0.6 + t * t * len * 0.7;
      B(g, fx, fy, 2, 1, k % 2 ? cols.leaf[1] : cols.leaf[2]);
      if (s % 2 === 0) B(g, fx, fy + 1, 1, 1 + t * 4, cols.leaf[0]);
    }
  }
  oval(g, tx, ty + 1, 3, 2, cols.trunk[0]);
}

function deadTree(g, x, base, h, cols, rnd) {
  B(g, x - 1, base - h, 3, h, cols.trunk[0]);
  B(g, x - 1, base - h, 1, h, cols.trunk[1]);
  for (let k = 0; k < 5; k++) {
    const y = base - h * (0.4 + rnd() * 0.55),
      dir = k % 2 ? 1 : -1,
      len = h * (0.15 + rnd() * 0.25);
    line(g, x, y, x + dir * len, y - len * 0.7, cols.trunk[0]);
    line(g, x + dir * len * 0.6, y - len * 0.42, x + dir * len * 0.9, y - len * 0.95, cols.trunk[0]);
  }
}

// A butte: capped cliff with uneven ledges on each side, broken strata, fissures and a scree skirt.
// Lit from the left; every pixel is toned individually so nothing reads as ruled lines.
function spire(g, x, base, h, cols, rnd) {
  const [d, m, l] = cols.leaf,
    seed = rnd() * 1000,
    wd = h * (0.22 + rnd() * 0.2);
  x = Math.round(x);
  base = Math.round(base);
  h = Math.round(h);
  const side = () =>
    Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ at: 0.15 + rnd() * 0.5, add: 0.1 + rnd() * 0.22 }));
  const LL = side(),
    RR = side(),
    talus = 0.72 + rnd() * 0.1;
  const half = (i, ledges, s) => {
    const t = i / h;
    let w = 0.55;
    for (const k of ledges) if (t > k.at) w += k.add;
    if (t > talus) w += ((t - talus) / (1 - talus)) * 0.9;
    return Math.max(2, wd * w + (hash(seed + s + Math.floor(i / 3) * 1.9) - 0.5) * 3);
  };
  let pL = 0,
    pR = 0;
  for (let i = 0; i < h; i++) {
    const y = base - h + i,
      L = half(i, LL, 0),
      R = half(i, RR, 50),
      t = i / h,
      x0 = Math.round(x - L),
      x1 = Math.round(x + R);
    for (let px = x0; px < x1; px++) {
      const u = (px - x0) / (x1 - x0);
      let v = 1 - u * 1.7 + (hash(px * 3.3 + seed) - 0.5) * 0.3; // lit left, streaked by column
      const band = Math.floor((i + 3 * Math.sin(px * 0.09 + seed)) / 8);
      if (hash(band * 2.3 + seed) > 0.62) v -= 0.22; // broken strata
      if (hash(px * 7.7 + seed) > 0.93 && hash(px + band * 1.7) > 0.3) v -= 0.5; // fissures
      if (t > talus) v = 0.3 - u * 0.5 + (hash(px * 1.3 + i * 5.1) - 0.5) * 0.9; // scree
      const b = (bayer(px, y) - 0.5) * 0.24;
      P(g, px, y, v + b > 0.5 ? l : v + b > -0.05 ? m : d);
    }
    if (i === 0) B(g, x0, y, x1 - x0, 1, l);
    else {
      if (L > pL + 1.5) B(g, x0, y, L - pL + 1, 1, l);
      if (R > pR + 1.5) B(g, Math.round(x + pR), y, R - pR, 1, m);
    } // ledge lips
    pL = L;
    pR = R;
  }
}

function boulder(g, x, base, h, cols) {
  clump(g, x, base - h * 0.12, h * 0.2, h * 0.13, [C.g2, C.g3, C.g4]);
  P(g, x, base - h * 0.2, cols.leaf[0]);
}

function derrick(g, x, base, h, cols) {
  const hw = h * 0.16;
  for (let i = 0; i <= h; i++) {
    const t = i / h,
      w = 1 + hw * t,
      y = base - h + i;
    P(g, x - w, y, cols.leaf[1]);
    P(g, x + w, y, cols.leaf[1]);
  }
  for (let i = 8; i < h; i += 10) {
    const w0 = 1 + hw * (i / h),
      w1 = 1 + hw * ((i + 10) / h),
      y = base - h + i;
    B(g, x - w0, y, w0 * 2, 1, cols.leaf[1]);
    line(g, x - w0, y, x + w1, y + 10, cols.leaf[1]);
    line(g, x + w0, y, x - w1, y + 10, cols.leaf[1]);
  }
  B(g, x - 2, base - h - 3, 4, 3, cols.leaf[2]);
  P(g, x, base - h - 5, C.red);
}

function tank(g, x, base, h, cols) {
  const wd = h * 0.5,
    th = h * 0.42;
  B(g, x - wd, base - th, wd * 2, th, cols.leaf[1]);
  B(g, x - wd, base - th, wd * 0.35, th, cols.leaf[2]);
  B(g, x + wd * 0.5, base - th, wd * 0.5, th, cols.leaf[0]);
  oval(g, x, base - th, wd, 3, cols.leaf[2]);
  for (let y = base - th + 5; y < base; y += 6) B(g, x - wd, y, wd * 2, 1, cols.leaf[0]);
  line(g, x + wd, base, x + wd + 5, base - th, cols.leaf[1]);
  P(g, x - wd + 3, base - th - 4, C.yellow);
}

// Dry-country tree: forked trunk under a low, wide, flat-topped canopy.
function scrub(g, x, base, h, cols, rnd) {
  const top = base - h * 0.72;
  B(g, x - 1, base - h * 0.4, 3, h * 0.4, cols.trunk[0]);
  B(g, x - 1, base - h * 0.4, 1, h * 0.4, cols.trunk[1]);
  for (const dir of [-1, 1]) {
    line(g, x, base - h * 0.38, x + dir * h * 0.3, top + 2, cols.trunk[0]);
    line(g, x + dir, base - h * 0.38, x + dir * h * 0.3 + dir, top + 2, cols.trunk[0]);
  }
  line(g, x, base - h * 0.4, x + (rnd() - 0.5) * h * 0.1, top, cols.trunk[0]);
  const n = 4 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1;
    foliage(
      g,
      x + u * h * 0.42 + (rnd() - 0.5) * 4,
      top - (1 - u * u) * h * 0.1 + (rnd() - 0.5) * 3,
      h * 0.2 + rnd() * h * 0.06,
      h * 0.09 + rnd() * h * 0.04,
      cols.leaf,
      rnd() * 1000,
    );
  }
}

export function plant(kind, g, x, base, h, cols, rnd) {
  const r = rnd();
  if (kind === 'jungle') return (r < 0.32 ? palm : broadleaf)(g, x, base, h, cols, rnd);
  if (kind === 'slide')
    return (r < 0.3 ? deadTree : r < 0.45 ? boulder : broadleaf)(g, x, base, h * (r < 0.45 ? 1 : 0.85), cols, rnd);
  if (kind === 'canyon') {
    // sandstone buttes among scrub, so rock reads as rock and green reads as trees
    if (r < 0.38) return spire(g, x, base, h, { ...cols, leaf: cols.rock }, rnd);
    return (r < 0.82 ? scrub : deadTree)(g, x, base, h * (r < 0.82 ? 0.5 : 0.55), cols, rnd);
  }
  if (kind === 'cliff') return (r < 0.6 ? spire : deadTree)(g, x, base, h * (r < 0.6 ? 1 : 0.6), cols, rnd);
  return (r < 0.45 ? derrick : tank)(g, x, base, h * (r < 0.45 ? 1 : 0.7), cols, rnd);
}
