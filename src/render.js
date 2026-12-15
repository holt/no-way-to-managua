// Frame composition at 480x270. World units map to screen as X = wx*S - camX, Y = wy*S - camY.
import { W, H, HUD_H, S, GROUND_SY, PAL as C } from './config.js';
import { GLYPHS } from './sprites.js';
import { BASE_Y } from './terrain.js';
import { gustAmp, shellPos, craterAt, debrisPos } from './hazards.js';
import { sharedArt, themeArt, hash } from './art.js';
import { townArt } from './townart.js';

let ctx;
let cv = null, K = 1; // K = real screen pixels per game pixel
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
  cv.width = W * K; cv.height = H * K;
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(K, 0, 0, K, 0, 0);
}
const snap = (v) => Math.round(v * K) / K; // nearest real screen pixel
const imgF = (im, x, y) => ctx.drawImage(im, snap(x), snap(y));
export const art = () => sharedArt();

export function rect(x, y, w, h, c) {
  w = Math.round(w); h = Math.round(h);
  if (w <= 0 || h <= 0) return;
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}
const R = rect;
const img = (im, x, y) => ctx.drawImage(im, Math.round(x), Math.round(y));

export function text(str, x, y, color = C.white, scale = 1, shadow = null) {
  if (shadow) text(str, x + scale, y + scale, shadow, scale);
  ctx.fillStyle = color;
  let cx = Math.round(x);
  for (const ch of String(str).toUpperCase()) {
    const g = GLYPHS[ch];
    if (g) for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      if (g[r][c] === '1') ctx.fillRect(cx + c * scale, y + r * scale, scale, scale);
    }
    cx += 6 * scale;
  }
}
export const textW = (s, scale = 1) => String(s).length * 6 * scale - scale;
export const textC = (s, y, color, scale = 1, shadow = null) => text(s, (W - textW(s, scale)) / 2, y, color, scale, shadow);

export function disc(cx, cy, r, color, ragged = 0) {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.sqrt(Math.max(0, r * r - dy * dy)) - (ragged && (Math.round(cy + dy) & 1) ? ragged : 0);
    if (dx > 0) R(cx - dx, cy + dy, dx * 2, 1, color);
  }
}

// A hand-cut looking mass: a disc whose edge wobbles in two-row steps. density < 1 thins it to a
// checker (0.5) or sparse dots (0.25) so smoke can fade without transparency.
function blob(cx, cy, r, color, seed = 0, density = 1) {
  if (r < 1) return;
  ctx.fillStyle = color;
  for (let dy = -Math.floor(r); dy <= r; dy++) {
    const yy = Math.round(cy + dy), dx = Math.sqrt(Math.max(0, r * r - dy * dy)) * (0.84 + 0.16 * hash(seed + (dy >> 1) * 3.7));
    if (dx < 0.5) continue;
    const x0 = Math.round(cx - dx), wd = Math.round(dx * 2);
    if (density >= 1) ctx.fillRect(x0, yy, wd, 1);
    else if (density >= 0.5) for (let x = x0 + ((x0 + yy) & 1); x < x0 + wd; x += 2) ctx.fillRect(x, yy, 1, 1);
    else if (!(yy & 1)) for (let x = x0 + ((x0 + yy) & 3); x < x0 + wd; x += 4) ctx.fillRect(x, yy, 1, 1);
  }
}

// Fire is built from leaning, curling tongues, layered dark-to-hot so the layers merge into one body.
const FIRE = [[C.dred, 1, 1], [C.red, 0.84, 0.9], [C.orange, 0.64, 0.76], [C.yellow, 0.42, 0.58], [C.pale, 0.2, 0.36]];
function flame(cx, baseY, wd, ht, t, seed = 0) {
  const n = Math.max(2, Math.round(wd / 8));
  for (const [col, wk, hk] of FIRE) {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1, ph = seed * 1.7 + i * 2.4;
      const h = ht * (1 - 0.55 * u * u) * (0.62 + 0.38 * Math.abs(Math.sin(t * 0.11 + ph))) * hk;
      const w0 = (wd / n) * 0.95 * wk + 1, bx = cx + u * wd * 0.36;
      for (let yy = 0; yy < h; yy++) {
        const p = yy / h, w = w0 * Math.pow(1 - p, 0.7);
        const sway = Math.sin(yy * 0.16 - t * 0.33 + ph) * (1.2 + wd * 0.05) * p + Math.sin(t * 0.07 + ph) * wd * 0.08 * p;
        const x0 = Math.round(bx + sway - w), ww = Math.max(1, Math.round(w * 2)), y = Math.round(baseY - yy);
        ctx.fillRect(x0, y, ww, 1);
        if (yy & 1 && ww > 2) { ctx.fillRect(x0 - 1, y, 1, 1); ctx.fillRect(x0 + ww, y, 1, 1); } // broken rim
      }
    }
  }
  R(cx - wd * 0.42, baseY - 1, wd * 0.84, 2, C.yellow);
  for (let k = 0; k < 6; k++) { // sparks
    const age = (t * 1.3 + k * 17 + seed * 5) % 40;
    R(cx + Math.sin(k * 2.3 + age * 0.2) * wd * 0.4, baseY - ht * 0.55 - age * (ht / 30), 1, 1, age < 20 ? C.yellow : C.orange);
  }
}

function smokeColumn(cx, topY, t, n, wind) {
  for (let k = 0; k < n; k++) {
    const age = (t * 0.7 + (k * 130) / n) % 130;
    const x = cx + Math.sin(k * 2.1 + age * 0.04) * age * 0.12 + wind * age, y = topY - age * 1.1, r = 4 + age * 0.09;
    if (y < HUD_H - r) continue;
    disc(x, y, r, age < 40 ? C.g2 : C.g1, 2); disc(x - r * 0.25, y - r * 0.25, r * 0.55, age < 40 ? C.g3 : C.g2, 2);
  }
}
export const flareLit = (d, t) => (t + d.x * 3) % 200 < 110;

// ---------- Backdrop ----------

function strip(im, camX, par, baseY, fill) {
  const y = snap(baseY - im.height), off = snap((camX * par) % im.width);
  ctx.drawImage(im, -off, y); ctx.drawImage(im, im.width - off, y);
  ctx.fillStyle = fill; ctx.fillRect(0, y + im.height - 1 / K, W, H);
}

function drawBackdrop(th, A, camX, camY, t, lightning) {
  ctx.drawImage(A.sky, 0, 0);
  if (th.stars) for (let k = 0; k < 14; k++) if ((t + k * 23) % 90 < 45) R(hash(k * 3) * W, HUD_H + hash(k * 3 + 1) * 130, 1, 1, C.white);
  if (lightning) {
    R(0, 0, W, H, 'rgba(244,244,240,0.55)');
    let x = 120 + hash(t >> 3) * 240;
    for (let y = HUD_H; y < 150; y += 6) { const nx = x + (hash(y + (t >> 3)) - 0.5) * 22; for (let k = 0; k < 6; k++) R(x + ((nx - x) * k) / 6, y + k, 2, 1, C.white); x = nx; }
  }
  const dy = BASE_Y * S - GROUND_SY - camY; // >0 once the truck has climbed above the start
  if (!th.stormClouds) A.clouds.forEach((c, i) => {
    for (let k = 0; k < 2; k++) {
      const span = W + 140, x = (((i * 190 + k * 310 - camX * 0.03 - t * (0.04 + i * 0.015)) % span) + span) % span - 120;
      imgF(c, x, 36 + ((i * 37 + k * 23) % 60) + dy * 0.02);
    }
  });
  strip(A.far, camX, 0.06, 176 + dy * 0.05, th.haze);
  if (th.stormClouds) for (let i = 0; i < 9; i++) { // low racing cloud deck
    const span = W + 160, x = (((i * 71 - t * (0.5 + (i % 3) * 0.2) - camX * 0.05) % span) + span) % span - 130;
    imgF(A.clouds[i % 3], x, HUD_H - 8 + (i % 4) * 9);
  }
  strip(A.hill, camX, 0.16, 190 + dy * 0.12, th.hill[1]);
  strip(A.trees, camX, 0.4, 198 + dy * 0.3, th.trees[0]);
  strip(A.near, camX, 0.7, 208 + dy * 0.5, th.near[0]);
}

// ---------- Ground ----------

const surfCache = new WeakMap();
function surfaceOf(terrain) { // per world unit: 0 dirt, 1 mud, 2 bridge, 3 crumbling, 4 town street
  let s = surfCache.get(terrain);
  if (!s) {
    s = new Uint8Array(terrain.length + 1);
    for (const z of terrain.zones) if (z.type === 'mud' || z.type === 'bridge') s.fill(z.type === 'mud' ? 1 : 2, z.x0, z.x1);
    for (const h of terrain.hazards) if (h.type === 'crumble') s.fill(3, h.x0, h.x1);
    for (const z of terrain.zones) if (z.type === 'town') s.fill(4, z.x0, z.x1);
    surfCache.set(terrain, s);
  }
  return s;
}
const WOOD = [C.b4, C.b5, C.b6];

function drawWater(w, camX, camY, t) {
  const wy = Math.round((BASE_Y + 20) * S - camY);
  if (wy >= H) return;
  for (const z of w.hazards.bridges) {
    const xa = Math.max(0, z.x0 * S - camX), xb = Math.min(W, z.x1 * S - camX);
    if (xb <= xa) continue;
    R(xa, wy - 14, xb - xa, 14, 'rgba(216,240,255,0.10)'); R(xa, wy - 7, xb - xa, 7, 'rgba(216,240,255,0.12)'); // spray haze
    R(xa, wy, xb - xa, H - wy, C.u3); R(xa, wy, xb - xa, 2, C.u4);
    for (let row = 0; row < 7; row++) {
      const y = wy + 1 + row * 4;
      for (let k = 0; k < 16; k++) {
        const x = (((k * 53 + row * 29 - camX - t * (1.2 + row * 0.25)) % 560) + 560) % 560 - 40;
        if (x > xa - 20 && x < xb) R(Math.max(xa, x), y + Math.round(Math.sin(t * 0.1 + k)), Math.min(10 + (k % 3) * 6, xb - x), 1, row < 2 && k % 3 === 0 ? C.u8 : row < 4 ? C.u6 : C.u4);
      }
    }
  }
}

function drawTerrain(w, th, A, camX, camY, t) {
  const surf = surfaceOf(w.terrain), g = th.grass, last = surf.length - 1;
  for (let sx = 0; sx < W; sx++) {
    const wpx = camX + sx, wx = wpx / S, s = surf[Math.min(last, wx | 0)];
    const gy = Math.round(w.groundY(wx) * S - camY);
    const blast = w.hazards.craters.length ? craterAt(w.hazards, wx) : 0;
    if (s === 2) { // plank bridge
      if (blast > 0.12) { // the deck is simply gone; splintered ends hang at the edges
        if (blast < 0.3 && (wpx & 3) !== 3) R(sx, gy - (blast - 0.12) * 60, 1, 4, C.b3);
        continue;
      }
      const pl = Math.floor(wpx / 16), u = wpx & 15;
      if (u !== 15) {
        R(sx, gy, 1, 5, WOOD[Math.floor(hash(pl) * 3)]);
        R(sx, gy, 1, 1, C.b7); R(sx, gy + 4, 1, 1, C.b2);
        if (u === 2 || u === 12) R(sx, gy + 1, 1, 1, C.b2);
        if (u === 0) R(sx, gy, 1, 5, C.b3);
      }
      R(sx, gy + 5, 1, 2, C.b2); // stringer rope under the deck
      const v = (wpx & 63) / 64, ry = gy - 26 + Math.round(22 * v * (1 - v));
      R(sx, ry, 1, 2, wpx % 3 ? C.b7 : C.b5);
      R(sx, ry + 12, 1, 1, C.b5);
      if ((wpx & 63) < 3) { R(sx, gy - 30, 1, 30, (wpx & 63) === 0 ? C.b5 : C.b3); }
      else if ((wpx & 15) === 8) for (let y = ry + 2; y < gy; y += 2) R(sx, y, 1, 1, C.b3);
      continue;
    }
    ctx.drawImage(A.dirt, wpx & 63, 0, 1, 80, sx, gy, 1, 80);
    if (gy + 80 < H) R(sx, gy + 80, 1, H - gy - 80, th.dirt[0]);
    if (blast > 0) { // charred, still-glowing earth in the crater
      R(sx, gy, 1, 4 + blast * 8, C.black); R(sx, gy + 4 + blast * 8, 1, 4, C.b1);
      if (hash(wpx * 1.9) > 0.6) R(sx, gy + 2 + hash(wpx) * 6, 1, 2, C.g1);
      const glow = hash(wpx * 3.7 + (t >> 3));
      if (glow > 0.9) R(sx, gy + 1 + (wpx & 3), 1, 1, glow > 0.96 ? C.yellow : C.orange);
      if (blast < 0.2 && hash(wpx * 5.3) > 0.5) R(sx, gy - 2, 1, 2, th.dirt[2]); // thrown-up lip
    } else if (s === 1) { // mud
      R(sx, gy, 1, 6, C.b2); R(sx, gy, 1, 1, C.b1);
      if ((wpx * 7 + (wpx >> 3) * 13) % 17 < 6) R(sx, gy + 1, 1, 1, C.b5);
      if (hash(wpx >> 3) > 0.6) R(sx, gy + 2, 1, 1, C.b6);
      if (hash(wpx * 0.77) > 0.9) R(sx, gy + 6, 1, 2 + hash(wpx) * 4, C.b2);
    } else if (s === 4) { // town street: bare earth packed hard, wheel ruts, a little litter
      R(sx, gy, 1, 4, C.b5); R(sx, gy, 1, 1, C.b6); R(sx, gy + 4, 1, 1, C.b3);
      if (hash(wpx * 0.91) > 0.82) R(sx, gy + 1, 1, 1, C.b7);
      if ((wpx >> 1) % 23 < 9 && hash(wpx >> 1) > 0.4) R(sx, gy + 2, 1, 1, C.b4);
      if (hash(wpx * 4.7) > 0.985) R(sx, gy - 1, 1, 1, hash(wpx) > 0.5 ? C.g5 : C.b8);
    } else if (s === 3) { // crumbling ledge
      R(sx, gy, 1, 5, C.b7); R(sx, gy, 1, 1, C.b8); R(sx, gy + 5, 1, 1, C.b4);
      if (hash((wpx >> 1) * 3.3) > 0.78) R(sx, gy + 1, 1, 2 + hash(wpx) * 5, C.b3);
    } else {
      const cap = 3 + Math.floor(hash(wpx >> 2) * 3);
      R(sx, gy, 1, cap, g[1]); R(sx, gy, 1, 1, g[2]); R(sx, gy + cap, 1, 1, g[0]);
      if (hash(wpx * 2.13) > 0.8) R(sx, gy + 1, 1, 1, g[3]);
      if (th.blades && hash(wpx * 1.31) > 0.7) {
        const bh = 1 + Math.floor(hash(wpx * 2.7) * 4);
        R(sx, gy - bh, 1, bh, g[2]); if (bh > 2) R(sx, gy - bh, 1, 1, g[3]);
      }
    }
  }
  for (const k of w.hazards.weak) { // weak planks: paler and split; broken ones hang
    const sx = k.x * S - camX;
    if (sx < -20 || sx > W) continue;
    const gy = Math.round(w.groundY(k.x + 4) * S - camY);
    if (k.broken) { R(sx, gy - 1, 15, 7, C.b1); R(sx, gy + 4, 6, 2, C.b4); R(sx + 10, gy + 3, 5, 2, C.b3); }
    else { R(sx, gy, 15, 5, C.b8); R(sx, gy + 4, 15, 1, C.b5); for (let i = 0; i < 6; i++) R(sx + 5 + (i & 1) * 2 + (i >> 1), gy + i * 0.8, 1, 1, C.b3); R(sx + 11, gy + 1, 1, 3, C.b4); }
  }
}

function drawProps(w, A, camX, camY, front) {
  const surf = surfaceOf(w.terrain), x0 = Math.floor(camX / S) - 10, n = A.props.length;
  for (let wx = Math.max(4, x0); wx < x0 + W / S + 20 && wx < surf.length - 4; wx++) {
    const h = hash(wx * 9.71 + w.stage.seed);
    if (h < 0.95 || (h > 0.988) !== front || surf[wx] || surf[wx - 3] || surf[wx + 3]) continue;
    const p = A.props[Math.floor(hash(wx * 3.3) * n)];
    img(p, wx * S - camX - p.width / 2, w.terrain.h(wx) * S - camY - p.height + 2);
  }
}

// ---------- Scenery objects ----------

function drawDecos(w, th, camX, camY, t, wellOut) {
  for (const z of w.hazards.bridges) for (const [x, dir] of [[z.x0, -1], [z.x1, 1]]) { // bridge anchor frames
    const sx = x * S - camX;
    if (sx < -40 || sx > W + 40) continue;
    const gy = Math.round(w.terrain.h(x + dir * 2) * S - camY);
    for (const o of [dir * 4, dir * 18]) { R(sx + o - 3, gy - 50, 6, 52, C.black); R(sx + o - 2, gy - 49, 4, 51, C.b4); R(sx + o - 2, gy - 49, 1, 51, C.b6); }
    R(sx + Math.min(dir * 1, dir * 21), gy - 46, 21, 5, C.black); R(sx + Math.min(dir * 2, dir * 20), gy - 45, 19, 3, C.b5);
    for (let k = 0; k < 12; k++) R(sx + dir * (20 + k * 2), gy - 40 + k * 3.3, 2, 2, C.b6); // guy rope
  }
  for (const d of w.terrain.decos) {
    const sx = Math.round(d.x * S - camX);
    if (sx < -90 || sx > W + 90) continue;
    const gy = Math.round(w.groundY(d.x) * S - camY);
    switch (d.type) {
      case 'log': case 'pipe': {
        const rx = d.hw * S, ry = d.h * S, base = gy + ry, log = d.type === 'log';
        for (let i = -rx; i <= rx; i++) {
          const hh = Math.round(ry * Math.sqrt(Math.max(0, 1 - (i / (rx + 0.5)) ** 2)));
          if (hh < 1) continue;
          R(sx + i, base - hh, 1, hh, log ? C.b4 : C.g3);
          R(sx + i, base - hh, 1, 1, C.black);
          if (hh > 2) R(sx + i, base - hh + 1, 1, Math.max(1, hh * 0.25), log ? C.b6 : C.g5);
          R(sx + i, base - Math.max(1, hh * 0.3), 1, Math.max(1, hh * 0.3), log ? C.b2 : C.g2);
          if (log && ((i + 100) % 5 === 0) && hh > 3) R(sx + i, base - hh + 2, 1, hh - 3, C.b3);
        }
        for (const k of [0.62, 0.34]) for (let a = 0; a < 20; a++) { // growth rings / flange
          const an = (a / 20) * 6.283;
          R(sx + Math.cos(an) * rx * k, base - ry * 0.5 + Math.sin(an) * ry * 0.5 * k, 1, 1, log ? C.b7 : C.g6);
        }
        if (log) { R(sx - rx * 0.5, base - ry + 1, rx * 0.5, 1, C.n5); R(sx - rx * 0.3, base - ry, rx * 0.25, 1, C.n6); }
        else { R(sx - 1, base - ry * 0.5 - 1, 3, 3, C.black); for (let a = 0; a < 6; a++) R(sx + Math.cos(a * 1.047) * rx * 0.82, base - ry * 0.5 + Math.sin(a * 1.047) * ry * 0.41, 1, 1, C.g1); }
        break;
      }
      case 'building': {
        const im = townArt()[d.kind];
        img(im, sx - im.width / 2, gy - im.height + 1);
        break;
      }
      case 'folk': {
        const im = townArt()[d.kind];
        // they turn out to watch the trucks go: a small shuffle as it passes, otherwise still
        const near = Math.abs(w.truck.x - d.x) < 40 && d.kind !== 'hen' ? (t >> 4) & 1 : 0;
        const peck = d.kind === 'hen' && (t + d.x * 7) % 90 < 12 ? 1 : 0;
        img(im, sx - 4, gy - im.height + 1 - near + peck);
        break;
      }
      case 'pole': { // a line of leaning poles carrying one slack wire out of town
        const lean = Math.round((hash(d.x) - 0.5) * 6), top = gy - 78;
        for (let y = 0; y < 80; y++) { const x = sx + Math.round((lean * (80 - y)) / 80); R(x - 1, top + y, 3, 1, C.black); R(x, top + y, 1, 1, y % 9 === 0 ? C.b3 : C.b5); }
        R(sx + lean - 6, top + 5, 13, 3, C.black); R(sx + lean - 5, top + 6, 11, 1, C.b5);
        R(sx + lean - 5, top + 3, 2, 3, C.g5); R(sx + lean + 4, top + 3, 2, 3, C.g5);
        if (d.next != null) {
          const nx = Math.round(d.next * S - camX) + Math.round((hash(d.next) - 0.5) * 6) - 5, x0 = sx + lean + 5, ny = Math.round(w.groundY(d.next) * S - camY) - 78;
          for (let x = Math.max(0, x0); x <= Math.min(W, nx); x++) {
            const u = (x - x0) / (nx - x0);
            R(x, top + 4 + (ny - top) * u + 26 * u * (1 - u) * 4 * 0.5, 1, 1, C.black);
          }
        }
        break;
      }
      case 'townsign': {
        const wd = textW(d.label) + 12, lx = sx - (wd >> 1); // centred on its spot in the row
        for (const o of [4, wd - 7]) { R(lx + o - 1, gy - 44, 4, 46, C.black); R(lx + o, gy - 43, 2, 44, C.b4); R(lx + o, gy - 43, 1, 44, C.b6); }
        R(lx - 1, gy - 47, wd + 2, 17, C.black); R(lx, gy - 46, wd, 15, C.b7); R(lx, gy - 46, wd, 1, C.b8); R(lx, gy - 33, wd, 2, C.b5);
        R(lx + 3, gy - 40, 2, 1, C.b4); R(lx + wd - 9, gy - 36, 5, 1, C.b5); // weathering
        text(d.label, lx + 6, gy - 42, C.b2);
        R(lx + 1, gy - 45, 1, 1, C.g3); R(lx + wd - 2, gy - 45, 1, 1, C.g3);
        break;
      }
      case 'sign':
        R(sx - 2, gy - 52, 5, 54, C.black); R(sx - 1, gy - 51, 3, 52, C.b4); R(sx - 1, gy - 51, 1, 52, C.b6);
        for (const [y, label, up] of [[-50, 'HIGH', true], [-34, 'LOW', false]]) {
          R(sx - 4, gy + y - 1, 40, 13, C.black); R(sx - 3, gy + y, 38, 11, C.b7); R(sx - 3, gy + y, 38, 1, C.b8); R(sx - 3, gy + y + 10, 38, 1, C.b5);
          text(up ? '^' : '~', sx - 1, gy + y + 2, C.dred); text(label, sx + 7, gy + y + 2, C.b2);
        }
        break;
      case 'flare': {
        R(sx - 3, gy - 90, 7, 92, C.black); R(sx - 2, gy - 89, 5, 90, C.g3); R(sx - 2, gy - 89, 1, 90, C.g5); R(sx + 2, gy - 89, 1, 90, C.g2);
        for (let y = gy - 76; y < gy; y += 16) { R(sx - 3, y, 7, 2, C.g2); R(sx - 3, y, 7, 1, C.g5); }
        R(sx - 5, gy - 94, 11, 5, C.black); R(sx - 4, gy - 93, 9, 3, C.g4);
        for (let k = 0; k < 14; k++) { R(sx - 3 - k * 2, gy - 60 + k * 4.4, 1, 2, C.g2); R(sx + 3 + k * 2, gy - 60 + k * 4.4, 1, 2, C.g2); } // guy wires
        R(sx - 8, gy - 2, 17, 4, C.g2); R(sx - 8, gy - 2, 17, 1, C.g4);
        if (flareLit(d, t)) flame(sx, gy - 93, 18, 34, t, d.x); else flame(sx, gy - 93, 6, 7, t, d.x);
        break;
      }
      case 'flag': {
        img(art().hut, sx + 20, gy - 46);
        R(sx - 1, gy - 64, 3, 66, C.black); R(sx, gy - 63, 1, 64, C.g6);
        for (let i = 0; i < 26; i++) { // waving chequered flag
          const oy = Math.round(Math.sin(i * 0.35 - t * 0.15) * (i / 9));
          for (let j = 0; j < 14; j++) R(sx + 2 + i, gy - 62 + j + oy, 1, 1, ((i >> 2) + (j >> 2)) & 1 ? C.black : C.yellow);
        }
        break;
      }
      case 'well': {
        const hgt = 124, half = 30;
        R(sx - half - 8, gy - 6, half * 2 + 16, 8, C.black); R(sx - half - 7, gy - 5, half * 2 + 14, 6, C.g3); R(sx - half - 7, gy - 5, half * 2 + 14, 1, C.g5);
        for (let i = 0; i <= hgt; i++) {
          const hw = 4 + (half - 4) * (i / hgt), y = gy - 6 - hgt + i;
          R(sx - hw - 1, y, 3, 1, C.g4); R(sx + hw - 1, y, 3, 1, C.g3); R(sx - hw - 1, y, 1, 1, C.g6);
        }
        for (let i = 6; i < hgt; i += 14) {
          const h0 = 4 + (half - 4) * (i / hgt), h1 = 4 + (half - 4) * ((i + 14) / hgt), y = gy - 6 - hgt + i;
          R(sx - h0, y, h0 * 2, 2, C.g4); R(sx - h0, y, h0 * 2, 1, C.g5);
          for (let k = 0; k <= 14; k++) { const f = k / 14; R(sx - h0 + (h0 + h1) * f, y + k, 1, 1, C.g3); R(sx + h0 - (h0 + h1) * f, y + k, 1, 1, C.g3); }
        }
        R(sx - 7, gy - hgt - 12, 14, 7, C.black); R(sx - 6, gy - hgt - 11, 12, 5, C.g4);
        R(sx - 2, gy - 40, 5, 36, C.g2); R(sx - 2, gy - 40, 1, 36, C.g5); // well pipe
        R(sx + half + 10, gy - 16, 14, 18, C.black); R(sx + half + 11, gy - 15, 12, 17, C.g3); R(sx + half + 11, gy - 15, 3, 17, C.g5); // tank
        if (!wellOut) {
          smokeColumn(sx + 6, gy - hgt - 40, t, 9, 0.25);
          flame(sx, gy - 36, 44, 120, t, 1); flame(sx - 3, gy - 30, 26, 150, t + 40, 4);
          flame(sx - 46, gy + 1, 16, 20, t, 2); flame(sx + 44, gy + 1, 20, 26, t, 3); flame(sx + 70, gy + 1, 10, 12, t, 5);
        } else {
          smokeColumn(sx, gy - 44, t, 4, 0.1);
          R(sx - 5, gy - 46, 11, 8, C.black); R(sx - 4, gy - 45, 9, 6, C.red); R(sx - 8, gy - 49, 17, 3, C.g5); // capped
        }
        break;
      }
    }
  }
}

function drawHazards(w, camX, camY, t) {
  const A = art();
  for (const r of w.hazards.rocks) {
    const sx = r.x * S - camX;
    if (sx < -20 || sx > W + 20 || r.state === 'idle' || r.state === 'done') continue;
    const gy = Math.round(w.groundY(r.x) * S - camY);
    if (r.state === 'warn') {
      if (t & 4) { disc(sx, gy, 9, 'rgba(10,10,18,0.5)'); img(A.warn, sx - 6, gy - 96); }
      for (let k = 0; k < 6; k++) R(sx - 10 + k * 4, HUD_H + ((t * 5 + k * 61) % (gy - HUD_H)), 1 + (k & 1), 2, k % 2 ? C.g5 : C.b6);
    } else {
      const ry = Math.round(r.y * S - camY), near = Math.max(0, Math.min(1, 1 - (gy - ry) / 300));
      for (let dy = -2; dy <= 2; dy++) R(sx - (6 + near * 8) * (1 - Math.abs(dy) / 3), gy + dy, (12 + near * 16) * (1 - Math.abs(dy) / 3), 1, 'rgba(10,10,18,0.55)');
      for (let k = 1; k < 5; k++) R(sx - 4 + ((k * 5) % 9), ry - 12 - k * 9, 2, 2, C.b6); // dust trail
      img(A.rock, sx - 9, ry - 14);
    }
  }
  for (const s of w.hazards.shooters) { // mortar crews dug in at the roadside
    const sx = s.x * S - camX;
    if (sx < -40 || sx > W + 40) continue;
    const gy = Math.round(w.groundY(s.x) * S - camY);
    img(A.nest, sx - 17, gy - 24);
    if (s.flash > 0) { disc(sx + 7, gy - 22, 3 + s.flash * 0.6, s.flash > 5 ? C.white : C.yellow, 1); disc(sx + 7, gy - 30 - (10 - s.flash) * 2, 4, C.g4, 2); }
  }
  for (const f of w.hazards.fires) { // wreckage burning itself out where it fell
    const sx = f.x * S - camX;
    if (sx < -30 || sx > W + 30) continue;
    const age = w.t - f.t0, k = Math.max(0, 1 - age / 300), gy = Math.round(w.groundY(f.x) * S - camY);
    R(sx - 5, gy - 2, 10, 3, C.black); R(sx - 3, gy - 4, 5, 2, C.g2);
    if (k > 0.05) flame(sx, gy - 2, 6 + 10 * k, 6 + 16 * k, t, f.x);
  }
  for (const s of w.hazards.shells) { // the round and its smoke trail; where it lands is for the driver to judge
    if (s.t < 0) continue;
    for (let k = 6; k >= 1; k--) { const p = shellPos(s, w.groundY, s.t - k * 3); R(p.x * S - camX, p.y * S - camY, k < 3 ? 2 : 1, k < 3 ? 2 : 1, k < 3 ? C.g5 : C.g3); }
    const p = shellPos(s, w.groundY);
    disc(p.x * S - camX, p.y * S - camY, 3, C.black); R(p.x * S - camX - 1, p.y * S - camY - 2, 2, 2, C.g4);
  }
  for (const c of w.hazards.crumbles) { // falling chips while the ledge gives way
    if (c.t0 < 0 || c.drop >= 7) continue;
    for (let k = 0; k < 12; k++) {
      const wx = c.x0 + hash(k + (t >> 3)) * (c.x1 - c.x0);
      R(wx * S - camX, w.groundY(wx) * S - camY + 4 + ((t * 2 + k * 9) % 30), 1 + (k & 1), 1 + (k & 1), k % 3 ? C.b7 : C.b5);
    }
  }
}

// The truck body is rotated, not sheared: the cab and stakes lean with the slope. It is composed
// on a small game-resolution scratch canvas with smoothing off, so it stays hard-edged pixel art,
// and the angle moves in small steps with some stickiness so the pixels don't swim on every tremor.
const TILT_STEP = 0.025; // radians, about 1.4 degrees: one pixel of rise along the wheelbase
const tilts = new WeakMap();
let scratch = null;
function drawTruck(w, th, camX, camY, t, v) {
  const A = art(), tr = w.truck, cxm = Math.round(tr.x * S) - camX;
  const yr = tr.rear.b * S - camY - (tr.skid ? 1 : 0), yf = tr.front.b * S - camY + (tr.skid ? 3 : 0); // nose dives in a skid
  const raw = Math.atan2(yf - yr, 48);
  let ang = tilts.get(tr) ?? 0;
  if (Math.abs(raw - ang) > TILT_STEP * 0.75) { ang = Math.round(raw / TILT_STEP) * TILT_STEP; tilts.set(tr, ang); }
  const midY = Math.round((yr + yf) / 2), cos = Math.cos(ang), sin = Math.sin(ang);

  const wheels = [[tr.rear, -24], [tr.front, 24]].map(([wh, off]) => [cxm + off, Math.round(wh.y * S - camY), Math.round(midY + off * sin)]);
  for (const [cx, cy, my] of wheels) { R(cx - 2, my - 3, 4, cy - my + 4, C.black); R(cx - 6, my - 1, 12, 2, C.g2); } // axle + leaf spring

  if (!scratch) { scratch = document.createElement('canvas'); scratch.width = 120; scratch.height = 104; }
  const g = scratch.getContext('2d'), hot = w.cargo.v;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 120, 104); g.imageSmoothingEnabled = false;
  g.setTransform(cos, sin, -sin, cos, 60, 64); g.translate(-40, -33); // sprite point (40,33), mid-chassis, sits at (60,64)
  [2, 17, 32].forEach((c, i) => g.drawImage(A.crate, c, 15 - (hot > 50 && ((t >> 1) + i) % 3 === 0 ? (hot > 80 ? 2 : 1) : 0)));
  g.fillStyle = C.b7; for (let k = 0; k < 4; k++) g.fillRect(12 + k * 9, 14, 1, 3); // lashing
  if (hot > 70 && t & 4) { g.fillStyle = C.red; g.fillRect(1, 12, 47, 1); }
  g.drawImage(A.trucks[w.truckId], 0, 0);
  if (v.braking) { g.fillStyle = C.red; g.fillRect(-1, 25, 3, 4); g.fillStyle = C.orange; g.fillRect(-2, 26, 1, 2); }
  if (th.dark || th.rain) { g.fillStyle = C.pale; g.fillRect(78, 18, 3, 4); g.fillStyle = C.yellow; g.fillRect(81, 19, 2, 2); }
  ctx.drawImage(scratch, cxm - 60, midY - 64);

  const frame = tr.skid ? 0 : Math.floor((((tr.x * S) / 10 / (Math.PI / 3)) % 1 + 1) % 1 * 6); // locked wheels don't turn
  for (const [cx, cy] of wheels) img(A.wheels[frame], cx - 10, cy - 10);
}

// ---------- Weather, ambience, lighting ----------

function drawWeather(w, th, camX, camY, t) {
  if (th.rain) {
    const gust = gustAmp(w.t), slant = 2 + gust;
    for (let k = 0; k < 110; k++) {
      const span = W + 80, x = (((hash(k) * span - t * slant * 1.6 - camX * 0.3) % span) + span) % span - 20, y = HUD_H + ((hash(k + 50) * H + t * (8 + (k % 3))) % (H - HUD_H));
      for (let s = 0; s < 3; s++) R(x - s * slant * 0.5, y + s * 3, 1, 3, k % 4 ? C.u7 : C.g5);
    }
    for (let k = 0; k < 14; k++) { // splashes
      const sx = hash(k * 5 + (t >> 2)) * W, gy = w.groundY((camX + sx) / S) * S - camY, ph = (t + k) & 3;
      R(sx - ph, gy - 1 - ph, 1, 1, C.u8); R(sx + ph, gy - 1 - ph, 1, 1, C.u8);
    }
  } else if (th.ambient === 'birds') {
    for (let k = 0; k < 4; k++) {
      const span = W + 60, x = (((k * 170 + t * (0.3 + k * 0.07) - camX * 0.05) % span) + span) % span - 30, y = 50 + k * 14 + Math.sin(t * 0.03 + k) * 6, f = ((t >> 3) + k) & 1;
      R(x - 3, y - (f ? 2 : 0), 3, 1, C.g1); R(x + 1, y - (f ? 2 : 0), 3, 1, C.g1); R(x, y + (f ? 0 : 1), 1, 1, C.g1);
    }
    for (let k = 0; k < 16; k++) R(((hash(k) * W + t * 0.2 - camX * 0.6) % W + W) % W, 90 + hash(k + 7) * 110 + Math.sin(t * 0.05 + k) * 5, 1, 1, C.pale); // pollen
  } else if (th.ambient === 'leaves' || th.ambient === 'dust') {
    const leaf = th.ambient === 'leaves';
    for (let k = 0; k < (leaf ? 18 : 26); k++) {
      const x = ((hash(k) * W - t * (0.8 + hash(k + 3)) - camX * 0.8) % W + W) % W, y = HUD_H + ((hash(k + 11) * 220 + t * 0.35 + Math.sin(t * 0.06 + k) * 8) % 230);
      R(x, y, leaf ? 2 : 1, 1, leaf ? (k % 2 ? C.o4 : C.b5) : C.b8); if (leaf && k % 3 === 0) R(x + 1, y + 1, 1, 1, C.b4);
    }
  } else if (th.ambient === 'fireflies') {
    for (let k = 0; k < 12; k++) if ((t + k * 31) % 120 < 70) {
      const x = ((hash(k) * W * 2 - camX * 0.9) % W + W) % W + Math.sin(t * 0.04 + k) * 8;
      R(x, GROUND_SY - 10 - hash(k + 5) * 50 + Math.cos(t * 0.05 + k * 2) * 5, 1, 1, (t + k) & 8 ? C.n7 : C.yellow);
    }
  }
}

// Stage 5: three stacked darkening passes with shrinking light radii give a soft, stepped falloff.
function drawDark(w, camX, camY, t, wellOut) {
  const tr = w.truck, fx = (tr.x + 20) * S - camX, fy = (tr.front.b - 4) * S - camY;
  const lights = [{ x: tr.x * S - camX, y: (tr.rear.b - 6) * S - camY, r: 54 }];
  for (const d of w.terrain.decos) {
    const sx = d.x * S - camX;
    if (sx < -220 || sx > W + 220) continue;
    const gy = w.groundY(d.x) * S - camY;
    if (d.type === 'flare') lights.push({ x: sx, y: gy - 92, r: flareLit(d, t) ? 96 + (t & 2) * 2 : 18 });
    if (d.type === 'well') lights.push({ x: sx, y: gy - 70, r: wellOut ? 120 : 150 + (t & 3) * 2 });
  }
  for (const f of w.hazards.fires) lights.push({ x: f.x * S - camX, y: w.groundY(f.x) * S - camY - 6, r: 10 + 26 * Math.max(0, 1 - (w.t - f.t0) / 300) + (t & 2) });
  for (const d of w.hazards.debris) if (d.t >= 0) { const q = debrisPos(d, w.groundY); lights.push({ x: q.x * S - camX, y: q.y * S - camY, r: 22 + (t & 2) }); }
  for (const [grow, col] of [[34, 'rgba(3,3,14,0.34)'], [16, 'rgba(3,3,14,0.4)'], [0, 'rgba(3,3,14,0.5)']]) {
    for (let y = HUD_H; y < H; y++) {
      const iv = [], rag = (y & 1) * 2 + ((y >> 1) & 1);
      for (const l of lights) {
        const dy = y - l.y, r = l.r + grow;
        if (Math.abs(dy) < r) { const dx = Math.sqrt(r * r - dy * dy) - rag; iv.push([Math.round(l.x - dx), Math.round(l.x + dx)]); }
      }
      const dy = Math.abs(y - fy), reach = 190 + grow;
      if (dy < 62 + grow * 0.5) { const x0 = Math.round(fx + Math.max(0, (dy - 8 - grow * 0.5) / 0.3)); if (x0 < fx + reach) iv.push([x0, Math.round(fx + reach - rag * 2)]); }
      iv.sort((a, b) => a[0] - b[0]);
      let x = 0;
      for (const [a, b] of iv) { if (a > x) R(x, y, a - x, 1, col); x = Math.max(x, b); }
      if (x < W) R(x, y, W - x, 1, col);
    }
  }
}

// A detonation that began f frames ago at screen (x, y): flash, a lobed fireball that boils upward
// and cools from the outside in, smoke that thins out, flung sparks and a shock ring. (The crater itself is real terrain.)
const LOBES = 9, BOOM_LIFE = [46, 38, 30, 22, 14]; // frames each fire layer lasts, outer to inner
export function drawBoom(x, y, f) {
  if (f < 5) R(0, 0, W, H, 'rgba(255,242,160,0.8)');
  const g = Math.min(1, f / 12), ease = 1 - (1 - g) * (1 - g);
  const lobe = (i) => {
    const a = hash(i * 5.1) * 6.283, sp = 0.5 + hash(i * 9.3) * 0.7, dist = ease * 34 * sp + f * 0.25 * sp;
    return { lx: x + Math.cos(a) * dist * 1.25, ly: y - 8 + Math.sin(a) * dist * 0.8 - f * 0.5 * (0.5 + sp * 0.5), r: (14 + hash(i * 2.7) * 14) * ease };
  };
  if (f > 10 && f < 130) for (let i = 0; i < LOBES; i++) { // smoke, behind the fire
    const age = f - 10, { lx, ly, r } = lobe(i), rr = r * (1 + age * 0.012), dens = age < 60 ? 1 : age < 95 ? 0.5 : 0.25;
    blob(lx, ly, rr, i % 2 ? C.g1 : C.g2, i * 7, dens); blob(lx - rr * 0.3, ly - rr * 0.3, rr * 0.5, C.g3, i * 7 + 3, dens);
  }
  FIRE.forEach(([, k], li) => {
    const col = [C.dred, C.red, C.orange, C.yellow, C.white][li], life = BOOM_LIFE[li];
    if (f > life) return;
    const cool = Math.max(0, 1 - Math.max(0, f - life * 0.5) / (life * 0.5));
    for (let i = 0; i < LOBES; i++) { const { lx, ly, r } = lobe(i); blob(lx, ly, r * k * (0.6 + 0.4 * cool), col, i * 13 + li, cool > 0.35 ? 1 : 0.5); }
  });
  if (f < 10) blob(x, y - 8, 16 + f * 5, C.white, 1);
  if (f < 30) for (let k = 0; k < 14; k++) { // flung sparks
    const a = hash(k * 3.3) * 6.283, r0 = f * 5.5 * (0.6 + hash(k) * 0.8);
    for (let s = 0; s < 5; s++) R(x + Math.cos(a) * (r0 - s * 3), y - 8 + Math.sin(a) * (r0 - s * 3) * 0.8 + f * f * 0.03, s < 2 ? 2 : 1, s < 2 ? 2 : 1, s < 2 ? C.pale : s < 4 ? C.yellow : C.orange);
  }
  if (f < 26) for (let a = 0; a < 72; a++) { const an = (a / 72) * 6.283, rr = f * 11; R(x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.6, 3, 2, f < 12 ? C.white : C.pale); }
}

// view: { camX, camY (pixels), t, particles, hideTruck, lightning, wellOut, braking }
export function drawWorld(w, v) {
  const th = w.stage.theme, A = themeArt(th), { camX, camY, t } = v;
  drawBackdrop(th, A, v.camXf ?? camX, v.camYf ?? camY, t, v.lightning); // unrounded camera for the scenery
  drawWater(w, camX, camY, t);
  drawTerrain(w, th, A, camX, camY, t);
  drawDecos(w, th, camX, camY, t, v.wellOut);
  drawProps(w, A, camX, camY, false);
  drawHazards(w, camX, camY, t);
  if (!v.hideTruck) drawTruck(w, th, camX, camY, t, v);
  for (const p of v.particles) {
    const x = p.x * S - camX, y = p.y * S - camY;
    if (p.img) img(p.img, x - p.img.width / 2, y - p.img.height / 2); else R(x, y, p.s, p.s, p.c);
  }
  drawProps(w, A, camX, camY, true);
  drawWeather(w, th, camX, camY, t);
  if (A.fg) { const off = Math.floor(camX * 1.6) % 720; ctx.drawImage(A.fg, -off, H - 26); ctx.drawImage(A.fg, 720 - off, H - 26); }
  if (th.dark) drawDark(w, camX, camY, t, v.wellOut);
  drawDebris(w, camX, camY, t); // over the darkness: it is its own light
}

// Falling wreckage: a tumbling black chunk wrapped in fire, shedding a trail of sparks and smoke.
function drawDebris(w, camX, camY, t) {
  for (const s of w.hazards.debris) {
    if (s.t < 0) continue;
    for (let k = 9; k >= 1; k--) {
      const q = debrisPos(s, w.groundY, s.t - k * 2.5), j = hash(s.seed + k * 5.1 + (t >> 2)) * 4 - 2;
      const x = q.x * S - camX + j, y = q.y * S - camY - k;
      if (k > 5) R(x, y, 2, 2, k & 1 ? C.g3 : C.g2); else R(x, y, k < 3 ? 3 : 2, k < 3 ? 3 : 2, k < 3 ? C.yellow : k < 5 ? C.orange : C.red);
    }
    const p = debrisPos(s, w.groundY), x = p.x * S - camX, y = p.y * S - camY;
    blob(x, y, 7, C.dred, s.seed); blob(x, y, 5.5, C.red, s.seed + 1); blob(x - 1, y + 1, 4, C.orange, s.seed + 2);
    blob(x - 1, y + 1, 2.5, C.yellow, s.seed + 3);
    const a = t * 0.3 + s.seed;
    R(x - 2 + Math.cos(a) * 1.5, y - 2 + Math.sin(a) * 1.5, 4, 3, C.black); R(x - 1, y - 1, 2, 1, C.g2);
  }
}
