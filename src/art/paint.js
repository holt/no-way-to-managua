// Painting primitives for offscreen canvases: pixels, boxes, lines, ovals, dithering and masses of foliage.

export const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

export function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d') };
}

export const B = (g, x, y, w, h, c) => {
  w = Math.round(w);
  h = Math.round(h);
  if (w > 0 && h > 0) {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  }
};

export const P = (g, x, y, c) => {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), 1, 1);
};

export function line(g, x0, y0, x1, y1, c) {
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0),
    dy = -Math.abs(y1 - y0),
    sx = x0 < x1 ? 1 : -1,
    sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  g.fillStyle = c;
  for (let n = 0; n < 2000; n++) {
    g.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * e;
    if (e2 >= dy) {
      e += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      e += dx;
      y0 += sy;
    }
  }
}

// Filled ellipse; level < 1 gives an ordered-dither fill.
export function oval(g, cx, cy, rx, ry, c, level = 1) {
  if (rx <= 0 || ry <= 0) return;
  g.fillStyle = c;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry,
      k = 1 - dy * dy;
    if (k <= 0) continue;
    const hw = rx * Math.sqrt(k),
      xa = Math.round(cx - hw),
      xb = Math.round(cx + hw);
    if (level >= 1) {
      if (xb > xa) g.fillRect(xa, y, xb - xa, 1);
    } else for (let x = xa; x < xb; x++) if (bayer(x, y) < level) g.fillRect(x, y, 1, 1);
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
export function foliage(g, cx, cy, rx, ry, [d, m, l], seed) {
  if (rx < 4 || ry < 3) return clump(g, cx, cy, rx, ry, [d, m, l]);
  cx = Math.round(cx);
  cy = Math.round(cy);
  rx = Math.round(rx);
  ry = Math.round(ry);
  const edge = (y) => {
    const k = 1 - (y / (ry + 0.5)) ** 2;
    return k <= 0
      ? 0
      : rx * Math.sqrt(k) * (0.9 + 0.1 * Math.sin(y * 0.9 + seed)) +
          (hash(seed + (y >> 1) * 7.3) - 0.5) * Math.min(5, rx * 0.3);
  };
  for (let y = -ry; y <= ry; y++) {
    // notched outline, in two-row leaf-sized steps
    const hw = edge(y),
      sh = Math.round(Math.sin(y * 0.7 + seed * 2) * rx * 0.06);
    if (hw > 0.5) B(g, cx - hw + sh, cy + y, hw * 2, 1, d);
  }
  const mx = cx - rx * 0.12,
    my = cy - ry * 0.2,
    mrx = rx * 0.8,
    mry = ry * 0.74;
  g.fillStyle = m;
  for (let y = Math.floor(my - mry); y <= my + mry; y++)
    for (let x = Math.floor(mx - mrx); x <= mx + mrx; x++) {
      const r2 = ((x - mx) / mrx) ** 2 + ((y - my) / mry) ** 2;
      if (r2 < 1 && (r2 < 0.55 || bayer(x, y) < (1 - r2) / 0.45) && Math.abs(x - cx) < edge(y - cy) - 1)
        g.fillRect(x, y, 1, 1);
    }
  const n = Math.round(rx * ry * 0.16);
  for (let i = 0; i < n; i++) {
    const a = hash(seed + i * 1.37) * 6.283,
      r = Math.sqrt(hash(seed + i * 2.11)) * 0.86;
    const px = Math.round(cx + Math.cos(a) * r * rx),
      py = Math.round(cy + Math.sin(a) * r * ry);
    const lit = (px - cx) / rx + ((py - cy) / ry) * 1.3; // negative toward the upper left
    if (lit < -0.15) {
      B(g, px, py, 2, 1, l);
      if (hash(seed + i) > 0.5) P(g, px - 1, py + 1, l);
    } else if (lit > 0.1) {
      B(g, px, py, 2, 1, d);
      if (hash(seed + i) > 0.6) P(g, px + 1, py + 1, d);
    } else if (hash(seed + i * 3) > 0.6) P(g, px, py, d);
  }
}

export function dither(g, x, y, w, h, c, level) {
  g.fillStyle = c;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (bayer(i, j) < level) g.fillRect(i, j, 1, 1);
}
