// The canvas itself and the few primitives everything else draws with: rectangles, images, text.
// Game art lands on whole game pixels; the canvas behind it is scaled up by a whole number K.

import { W, H, PAL as C } from '../config.js';
import { GLYPHS } from '../sprites.js';
import { sharedArt } from '../art.js';

export let ctx;

export let cv = null,
  K = 1; // K = real screen pixels per game pixel

export function initRender(canvas) {
  cv = canvas;
  ctx = canvas.getContext('2d');
  setScale(1);
  return ctx;
}

// The canvas is backed at full screen resolution and drawn through a K-times transform. Game art
// still lands on whole game pixels, but slow-moving scenery can sit between them, so it glides
// instead of ticking along one chunky pixel at a time.
export function setScale(k) {
  K = Math.max(1, Math.round(k));
  cv.width = W * K;
  cv.height = H * K;
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(K, 0, 0, K, 0, 0);
}

export const snap = (v) => Math.round(v * K) / K; // nearest real screen pixel
export const imgF = (im, x, y) => ctx.drawImage(im, snap(x), snap(y));
export const art = () => sharedArt();

export function rect(x, y, w, h, c) {
  w = Math.round(w);
  h = Math.round(h);
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

export const R = rect;
export const img = (im, x, y) => ctx.drawImage(im, Math.round(x), Math.round(y));

export function text(str, x, y, color = C.white, scale = 1, shadow = null) {
  if (shadow) text(str, x + scale, y + scale, shadow, scale);
  ctx.fillStyle = color;
  let cx = Math.round(x);
  for (const ch of String(str).toUpperCase()) {
    const g = GLYPHS[ch];
    if (g)
      for (let r = 0; r < 7; r++)
        for (let c = 0; c < 5; c++) {
          if (g[r][c] === '1') ctx.fillRect(cx + c * scale, y + r * scale, scale, scale);
        }
    cx += 6 * scale;
  }
}

export const textW = (s, scale = 1) => String(s).length * 6 * scale - scale;

export const textC = (s, y, color, scale = 1, shadow = null) =>
  text(s, (W - textW(s, scale)) / 2, y, color, scale, shadow);

export function disc(cx, cy, r, color, ragged = 0) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.sqrt(Math.max(0, r * r - dy * dy)) - (ragged && Math.round(cy + dy) & 1 ? ragged : 0);
    if (dx > 0) R(cx - dx, cy + dy, dx * 2, 1, color);
  }
}
