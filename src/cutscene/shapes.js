// Drawing with flat polygons, and the pieces of scenery the ending is built from: sky, mesas, derrick, fire, smoke.
// Polygons are filled a screen row at a time, so their edges are hard pixel steps like the rest of the game.

import { W, H, PAL as C } from '../config.js';
import { R } from '../render/canvas.js';
import { hash } from '../art.js';

export const BAR = 22; // black bars top and bottom, like a film frame
export const INK = C.black;

// Where the next polygons land on screen: an offset and a scale, so a figure can be worked out at one size
// and shown at another.
const view = { x: 0, y: 0, k: 1 };

export const lens = (x, y, k) => Object.assign(view, { x, y, k });

// Fill a polygon given as [x0, y0, x1, y1, ...], one screen row at a time, so its edges are hard pixel steps
// like the rest of the game.
export function poly(flat, c) {
  const n = flat.length >> 1,
    px = (i) => view.x + flat[(i % n) * 2] * view.k,
    py = (i) => view.y + flat[(i % n) * 2 + 1] * view.k;
  let top = Infinity,
    bottom = -Infinity;
  for (let i = 0; i < n; i++) {
    top = Math.min(top, py(i));
    bottom = Math.max(bottom, py(i));
  }
  for (let y = Math.max(BAR, Math.floor(top)); y <= Math.min(H - BAR - 1, Math.ceil(bottom)); y++) {
    const yc = y + 0.5,
      xs = [];
    for (let i = 0; i < n; i++) {
      const ay = py(i),
        by = py(i + 1);
      if (ay <= yc !== by <= yc) xs.push(px(i) + ((yc - ay) / (by - ay)) * (px(i + 1) - px(i)));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) R(Math.round(xs[i]), y, Math.round(xs[i + 1]) - Math.round(xs[i]), 1, c);
  }
}

// A tapered bar from one point to another: every limb, strut and beam.
export function bar(ax, ay, bx, by, wa, wb, c) {
  const dx = bx - ax,
    dy = by - ay,
    d = Math.hypot(dx, dy) || 1,
    nx = -dy / d / 2,
    ny = dx / d / 2;
  poly(
    [ax + nx * wa, ay + ny * wa, bx + nx * wb, by + ny * wb, bx - nx * wb, by - ny * wb, ax - nx * wa, ay - ny * wa],
    c,
  );
}

export const disc = (cx, cy, r, c, n = 10) =>
  poly(
    Array.from({ length: n * 2 }, (_, i) =>
      i & 1 ? cy + r * Math.sin((i >> 1) * (6.283 / n)) : cx + r * Math.cos((i >> 1) * (6.283 / n)),
    ),
    c,
  );

export const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));

export const ease = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};

// The sky as bands of flat colour, each tilted a little so nothing in the frame is quite level.
// `stops` is [y at the left edge, colour], top to bottom; the last band runs down past the horizon.
export function sky(stops, horizon) {
  for (const [i, [y, c]] of stops.entries()) {
    const next = i + 1 < stops.length ? stops[i + 1][0] : horizon + 12;
    poly([0, y, W, y - 8, W, next - 8, 0, next], c);
  }
}

const RANGE = [
  0, 176, 38, 160, 92, 157, 112, 170, 150, 167, 192, 149, 248, 150, 272, 166, 330, 171, 384, 155, 442, 153, 480, 176,
];

// A far line of mesas along `base`, slid sideways by dx (it repeats) and flattened by sy.
export function mesas(c, base, dx = 0, sy = 1) {
  for (const off of [dx - W, dx]) {
    const pts = RANGE.map((v, i) => (i & 1 ? base - (190 - v) * sy : v + off));
    poly([...pts, W + off, base + 6, off, base + 6], c);
  }
}

// The derrick: two legs leaning together, cross-braced, drawn as a lattice of thin bars.
export function derrick(x, base, h, half, c) {
  const top = base - h,
    edge = (k, side) => x + side * mix(half, half * 0.14, k);
  for (const side of [-1, 1]) bar(edge(0, side), base, edge(1, side), top, h * 0.035, h * 0.02, c);
  for (let k = 0; k < 6; k++) {
    const a = k / 6,
      b = (k + 1) / 6,
      ya = mix(base, top, a),
      yb = mix(base, top, b),
      th = Math.max(1, h * 0.012);
    bar(edge(a, -1), ya, edge(a, 1), ya, th, th, c);
    bar(edge(a, -1), ya, edge(b, 1), yb, th, th, c);
    bar(edge(a, 1), ya, edge(b, -1), yb, th, th, c);
  }
  bar(x - half * 0.3, top, x + half * 0.3, top, h * 0.05, h * 0.05, c);
}

// A flame as one ragged polygon: a wide foot, three tongues. It changes shape only every fourth frame,
// which gives it the stutter of hand-drawn fire.
export function flame(x, base, wd, ht, f, seed, c) {
  const j = (i) => hash(seed * 7.1 + i * 3.3 + (f >> 2) * 1.7),
    lean = (j(9) - 0.5) * wd * 0.5,
    up = (k) => base - ht * k;
  poly(
    [x - wd, base, x - wd * (0.9 + 0.3 * j(1)), up(0.28), x - wd * 0.62 + lean * 0.3, up(0.5 + 0.2 * j(2))]
      .concat([x - wd * 0.42, up(0.4), x + lean, up(0.85 + 0.15 * j(3)), x + wd * 0.3, up(0.45)])
      .concat([
        x + wd * 0.6 + lean * 0.4,
        up(0.55 + 0.25 * j(4)),
        x + wd * (0.85 + 0.3 * j(5)),
        up(0.24),
        x + wd,
        base,
      ]),
    c,
  );
}

// Smoke climbing from (x, base): a leaning string of puffs that has risen `rise` pixels so far.
export function smoke(x, base, rise, lean, wd, f, c) {
  const n = Math.ceil(rise / (wd * 0.8));
  for (let i = 0; i <= n; i++) {
    const u = i / Math.max(1, n),
      cx = x + lean * u * u * rise * 0.01 + Math.sin(u * 5 + f * 0.02) * wd * 0.3 * u,
      r = wd * (0.55 + u * 0.75) + (hash(i * 3.1 + (f >> 4)) - 0.5) * wd * 0.3;
    disc(cx, base - rise * u, r, c, 9);
  }
}
