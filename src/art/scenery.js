// Per-theme backdrops: sky, clouds, the parallax strips from far hills to foreground leaves, ground texture, props.

import { PAL as C, W, H } from '../config.js';
import { mulberry32 } from '../terrain.js';
import { hash, bayer, mk, B, P, line, oval, clump, foliage, dither } from './paint.js';
import { plant } from './plants.js';

export function bakeCloud(rnd, [hi, lo], wd) {
  const { c, g } = mk(wd, 28);
  const n = 5 + Math.floor(rnd() * 4);
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < n; i++) {
      const x = 12 + ((wd - 24) * i) / (n - 1),
        r = 6 + hash(i * 7.7 + wd) * 7;
      if (pass === 0) oval(g, x, 18, r + 2, r * 0.7 + 1, lo);
      else oval(g, x - 1, 16, r, r * 0.65, hi);
    }
  B(g, 6, 21, wd - 12, 3, lo);
  dither(g, 6, 20, wd - 12, 2, hi, 0.5);
  return c;
}

const SW = 960; // scenery strips tile horizontally at this width

export function bakeFar(th, rnd) {
  const Hs = 150,
    { c, g } = mk(SW, Hs),
    [sh, base, li] = th.far,
    k = (2 * Math.PI) / SW;
  const ph = [rnd() * 6, rnd() * 6, rnd() * 6, rnd() * 6];
  const ridge = (x) =>
    70 +
    34 * Math.sin(k * 2 * x + ph[0]) +
    20 * Math.sin(k * 5 * x + ph[1]) +
    9 * Math.sin(k * 11 * x + ph[2]) +
    4 * Math.sin(k * 23 * x + ph[3]);
  for (let x = 0; x < SW; x++) {
    const r = ridge(x) + 2 * (hash(Math.floor(x / 3)) - 0.5),
      top = Math.round(Hs - r),
      slope = ridge(x + 3) - ridge(x - 3);
    B(g, x, top, 1, Hs - top, base);
    const depth = 12 + Math.abs(slope) * 6 + hash(x * 0.37) * 8;
    g.fillStyle = slope > 0 ? li : sh;
    for (let y = top; y < top + depth && y < Hs; y++)
      if (bayer(x, y) < 1 - ((y - top) / depth) * 0.9) g.fillRect(x, y, 1, 1);
    if (hash(x * 1.7) > 0.86) {
      g.fillStyle = sh;
      const len = 24 + hash(x) * 36;
      for (let y = top + 5; y < top + len && y < Hs; y++) if (bayer(x, y) < 0.5) g.fillRect(x, y, 1, 1);
    }
    if (th.snow && r > 98) B(g, x, top, 1, (r - 98) * 0.6 + hash(x) * 2, slope > 0 ? th.snow : li);
    g.fillStyle = th.haze;
    for (let y = Hs - 50; y < Hs; y++) if (bayer(x, y) < ((y - (Hs - 50)) / 50) * 0.8) g.fillRect(x, y, 1, 1);
  }
  return c;
}

export function bakeHill(th, rnd) {
  const Hs = 100,
    { c, g } = mk(SW, Hs),
    [d, m, l] = th.hill,
    k = (2 * Math.PI) / SW;
  const p = [rnd() * 6, rnd() * 6, rnd() * 6];
  if (th.kind === 'cliff' || th.kind === 'canyon') {
    // a horizon of mesas: flat caps, short cliffs, long scree slopes
    const mesas = Array.from({ length: 9 }, (_, i) => ({
      c: ((i + 0.2 + rnd() * 0.6) * SW) / 9,
      w: 26 + rnd() * 44,
      h: 24 + rnd() * 30,
    }));
    const ridge = (x) => {
      let r = 0;
      for (const ms of mesas) {
        let dx = Math.abs(x - ms.c);
        dx = Math.min(dx, SW - dx);
        const e = dx - ms.w,
          v = e <= 0 ? ms.h : e < 5 ? ms.h * (1 - (0.4 * e) / 5) : Math.max(0, ms.h * 0.6 - (e - 5) * 0.75);
        if (v > r) r = v;
      }
      return 26 + r + (hash(Math.floor(x / 4) * 1.3) - 0.5) * 3;
    };
    const seed = rnd() * 100;
    for (let x = 0; x < SW; x++) {
      const top = Math.round(Hs - ridge(x)),
        slope = ridge(x + 3) - ridge(x - 3);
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
  const ridge = (x) =>
    flat
      ? 26 + 6 * Math.sin(k * 3 * x + p[0])
      : 46 + 16 * Math.sin(k * 3 * x + p[0]) + 9 * Math.sin(k * 7 * x + p[1]) + 4 * Math.sin(k * 17 * x + p[2]);
  for (let x = 0; x < SW; x++) {
    const top = Math.round(Hs - ridge(x));
    B(g, x, top, 1, Hs - top, m);
  }
  if (flat) {
    for (let i = 0; i < 16; i++) {
      const x = rnd() * SW;
      plant('oil', g, x, Hs - ridge(x) + 2, 26 + rnd() * 30, { leaf: [d, d, m] }, rnd);
    }
    return c;
  }
  for (let i = 0; i < 700; i++) {
    // tree-covered slopes
    const x = rnd() * SW,
      top = Hs - ridge(x),
      y = top + rnd() * rnd() * (Hs - top);
    const rx = 4 + rnd() * 6,
      ry = 2 + rnd() * 3;
    for (const dx of x < 12 ? [0, SW] : x > SW - 12 ? [0, -SW] : [0]) clump(g, x + dx, y, rx, ry, [d, m, l]);
  }
  return c;
}

export function bakeTrees(th, rnd, Hs, count, hMin, hMax, leaf, trunk, rock = leaf) {
  const { c, g } = mk(SW, Hs),
    cols = { leaf, trunk, rock };
  const items = Array.from({ length: count }, (_, i) => ({
    x: ((i + rnd() * 0.8) * SW) / count,
    h: hMin + rnd() * (hMax - hMin),
    seed: Math.floor(rnd() * 1e9),
  }));
  items.sort((a, b) => b.h - a.h);
  for (const it of items) {
    for (const dx of it.x < 90 ? [0, SW] : it.x > SW - 90 ? [0, -SW] : [0])
      plant(th.kind, g, it.x + dx, Hs - 4, it.h, cols, mulberry32(it.seed));
  }
  const bush = th.kind === 'oil' || th.kind === 'cliff' ? [leaf[0], leaf[0], leaf[1]] : leaf;
  for (let x = -10; x < SW + 10; x += 11)
    foliage(g, x + rnd() * 8, Hs - 5 - rnd() * 5, 9 + rnd() * 8, 5 + rnd() * 5, bush, x * 3.1);
  B(g, 0, Hs - 5, SW, 5, leaf[0]);
  return c;
}

export function bakeDirt(th, rnd) {
  // 64 wide (tiles), 80 deep
  const { c, g } = mk(64, 80),
    [d0, d1, d2, hi] = th.dirt;
  for (let x = 0; x < 64; x++) {
    const a = 11 + 2 * Math.sin((x / 64) * 6.283),
      b = 40 + 4 * Math.sin((x / 64) * 12.566 + 1);
    for (let y = 0; y < 80; y++) {
      let col = y < a ? d2 : y < b ? d1 : d0;
      if (y >= a - 3 && y < a && bayer(x, y) < (y - a + 4) / 4) col = d1;
      if (y >= b - 6 && y < b && bayer(x, y) < (y - b + 7) / 7) col = d0;
      P(g, x, y, col);
    }
  }
  for (let i = 0; i < 70; i++) P(g, rnd() * 64, rnd() * 80, rnd() < 0.5 ? d0 : d2);
  for (let i = 0; i < 9; i++) {
    // buried stones
    const x = rnd() * 64,
      y = 8 + rnd() * 66,
      rx = 2 + rnd() * 3,
      ry = 1.5 + rnd() * 1.5;
    for (const dx of [0, -64, 64]) {
      oval(g, x + dx, y + 1, rx, ry, d0);
      oval(g, x + dx, y, rx, ry, hi);
      oval(g, x + dx + 0.6, y + 0.6, rx * 0.7, ry * 0.6, d2);
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = rnd() * 64;
    let y = 2;
    for (let s = 0; s < 8 + rnd() * 10; s++) {
      P(g, (x + Math.sin(s) * 1.5 + 64) % 64, y, d0);
      y += 1;
    }
  } // roots
  return c;
}

export function bakeSky(th) {
  const { c, g } = mk(W, H),
    n = th.sky.length,
    span = H * 0.72;
  for (let y = 0; y < H; y++) {
    const t = Math.min(n - 1.001, (y / span) * (n - 1)),
      i = Math.floor(t),
      f = t - i;
    B(g, 0, y, W, 1, th.sky[i]);
    g.fillStyle = th.sky[i + 1];
    for (let x = 0; x < W; x++) if (bayer(x, y) < f) g.fillRect(x, y, 1, 1);
  }
  if (th.stars)
    for (let k = 0; k < 110; k++)
      P(g, hash(k) * W, hash(k + 300) * 170, hash(k + 9) > 0.8 ? C.white : hash(k + 9) > 0.4 ? C.u7 : C.u5);
  if (th.sun) {
    const s = th.sun;
    oval(g, s.x, s.y, s.r + 14, s.r + 14, s.glow, 0.2);
    oval(g, s.x, s.y, s.r + 7, s.r + 7, s.glow, 0.5);
    oval(g, s.x, s.y, s.r + 2, s.r + 2, s.glow);
    oval(g, s.x, s.y, s.r, s.r, s.c);
  }
  if (th.moon) {
    const m = th.moon;
    oval(g, m.x, m.y, m.r + 8, m.r + 8, C.u3, 0.3);
    oval(g, m.x, m.y, m.r, m.r, C.u8);
    oval(g, m.x + 4, m.y - 2, m.r - 2, m.r - 1, C.u7, 0.5);
    oval(g, m.x - 3, m.y + 3, 2, 2, C.u7);
    oval(g, m.x + 2, m.y - 4, 1.5, 1.5, C.u7);
  }
  return c;
}

export function bakeForeground(th, rnd) {
  // out-of-focus leaves passing close to the camera
  const { c, g } = mk(720, 40),
    [d, m] = th.fg;
  for (let i = 0; i < 26; i++) {
    const x = rnd() * 720,
      big = rnd() < 0.4;
    for (const dx of [0, -720, 720]) {
      if (big) {
        for (let k = 0; k < 7; k++) {
          const a = -Math.PI * (0.15 + 0.1 * k),
            len = 22 + hash(i * 3 + k) * 14;
          for (let s = 0; s < len; s++) {
            const t = s / len;
            B(g, x + dx + Math.cos(a) * s, 40 + Math.sin(a) * s + t * t * 10, 3, 2, k % 3 ? d : m);
          }
        }
      } else oval(g, x + dx, 38, 14 + hash(i) * 12, 8 + hash(i + 5) * 8, d);
    }
  }
  return c;
}

export function bakeProps(th) {
  const [g0, g1, g2, g3] = th.grass,
    out = [];
  const add = (w, h, fn) => {
    const { c, g } = mk(w, h);
    fn(g);
    out.push(c);
  };
  const rockS = (g) => {
    oval(g, 5, 4, 5, 3.5, C.black);
    oval(g, 5, 4, 4.2, 2.8, C.g3);
    oval(g, 4, 3, 2.6, 1.6, C.g5);
  };
  const tuft = (g) => {
    for (let k = 0; k < 6; k++) line(g, 5, 8, 1 + k * 1.7, 1 + Math.abs(k - 2.5) * 1.6, k % 2 ? g2 : g1);
    P(g, 5, 2, g3);
  };
  const fern = (g) => {
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI * (0.1 + 0.16 * k);
      for (let s = 0; s < 9; s++) {
        const t = s / 9;
        B(g, 9 + Math.cos(a) * s, 10 + Math.sin(a) * s + t * t * 4, 2, 1, s % 2 ? g2 : g1);
      }
    }
  };
  const flower = (col) => (g) => {
    B(g, 3, 4, 1, 6, g1);
    P(g, 2, 7, g2);
    B(g, 2, 1, 3, 3, col);
    P(g, 3, 2, C.yellow);
    P(g, 3, 0, col);
    P(g, 1, 2, col);
    P(g, 5, 2, col);
  };
  const bush = (g) => {
    clump(g, 8, 7, 7, 5, [C.b2, C.b4, C.b6]);
    line(g, 8, 10, 3, 2, C.b3);
    line(g, 8, 10, 12, 1, C.b3);
  };
  const stump = (g) => {
    B(g, 1, 3, 9, 7, C.b2);
    B(g, 2, 3, 7, 7, C.b4);
    B(g, 2, 3, 2, 7, C.b5);
    oval(g, 5.5, 3, 4.5, 2, C.b7);
    oval(g, 5.5, 3, 2.5, 1, C.b5);
  };
  const reeds = (g) => {
    for (let k = 0; k < 4; k++) {
      B(g, 1 + k * 2, 3 + (k % 2) * 2, 1, 11, g1);
      B(g, 1 + k * 2, 2 + (k % 2) * 2, 1, 3, C.b3);
    }
  };
  const valve = (g) => {
    B(g, 4, 4, 2, 8, C.g3);
    B(g, 1, 2, 8, 2, C.red);
    B(g, 4, 1, 2, 1, C.g5);
    B(g, 2, 9, 6, 3, C.g2);
  };
  const pebbles = (g) => {
    oval(g, 2, 3, 2, 1.5, C.g4);
    oval(g, 7, 3.5, 1.5, 1, C.g3);
    P(g, 4, 4, C.g5);
  };
  if (th.kind === 'jungle') {
    add(18, 12, fern);
    add(10, 9, tuft);
    add(7, 10, flower(th.rain ? C.u7 : C.red));
    add(7, 10, flower(C.yellow));
    add(10, 8, rockS);
    if (th.rain) add(8, 14, reeds);
  } else if (th.kind === 'cliff' || th.kind === 'canyon') {
    add(10, 8, rockS);
    add(16, 12, bush);
    add(10, 6, pebbles);
    add(10, 6, pebbles);
  } else if (th.kind === 'slide') {
    add(11, 10, stump);
    add(10, 8, rockS);
    add(16, 12, bush);
    add(10, 9, tuft);
    add(18, 12, fern);
  } else {
    add(10, 8, rockS);
    add(10, 9, tuft);
    add(10, 12, valve);
    add(10, 6, pebbles);
  }
  return out;
}
