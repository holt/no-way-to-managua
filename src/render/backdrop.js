// Everything behind and over the road that is not part of it: sky, parallax scenery, weather, darkness.

import { W, H, HUD_H, S, GROUND_SY, PAL as C } from '../config.js';
import { BASE_Y } from '../terrain.js';
import { gustAmp, debrisPos } from '../hazards.js';
import { hash } from '../art.js';
import { ctx, K, snap, imgF, R } from './canvas.js';
import { flareLit } from './scenery.js';

function strip(im, camX, par, baseY, fill) {
  const y = snap(baseY - im.height),
    off = snap((camX * par) % im.width);
  ctx.drawImage(im, -off, y);
  ctx.drawImage(im, im.width - off, y);
  ctx.fillStyle = fill;
  ctx.fillRect(0, y + im.height - 1 / K, W, H);
}

export function drawBackdrop(th, A, camX, camY, t, lightning) {
  ctx.drawImage(A.sky, 0, 0);
  if (th.stars)
    for (let k = 0; k < 14; k++)
      if ((t + k * 23) % 90 < 45) R(hash(k * 3) * W, HUD_H + hash(k * 3 + 1) * 130, 1, 1, C.white);
  if (lightning) {
    R(0, 0, W, H, 'rgba(244,244,240,0.55)');
    let x = 120 + hash(t >> 3) * 240;
    for (let y = HUD_H; y < 150; y += 6) {
      const nx = x + (hash(y + (t >> 3)) - 0.5) * 22;
      for (let k = 0; k < 6; k++) R(x + ((nx - x) * k) / 6, y + k, 2, 1, C.white);
      x = nx;
    }
  }
  const dy = BASE_Y * S - GROUND_SY - camY; // >0 once the truck has climbed above the start
  if (!th.stormClouds)
    A.clouds.forEach((c, i) => {
      for (let k = 0; k < 2; k++) {
        const span = W + 140,
          x = ((((i * 190 + k * 310 - camX * 0.03 - t * (0.04 + i * 0.015)) % span) + span) % span) - 120;
        imgF(c, x, 36 + ((i * 37 + k * 23) % 60) + dy * 0.02);
      }
    });
  strip(A.far, camX, 0.06, 176 + dy * 0.05, th.haze);
  if (th.stormClouds)
    for (let i = 0; i < 9; i++) {
      // low racing cloud deck
      const span = W + 160,
        x = ((((i * 71 - t * (0.5 + (i % 3) * 0.2) - camX * 0.05) % span) + span) % span) - 130;
      imgF(A.clouds[i % 3], x, HUD_H - 8 + (i % 4) * 9);
    }
  strip(A.hill, camX, 0.16, 190 + dy * 0.12, th.hill[1]);
  strip(A.trees, camX, 0.4, 198 + dy * 0.3, th.trees[0]);
  strip(A.near, camX, 0.7, 208 + dy * 0.5, th.near[0]);
}

export function drawWeather(w, th, camX, camY, t) {
  if (th.rain) {
    const gust = gustAmp(w.t),
      slant = 2 + gust;
    for (let k = 0; k < 110; k++) {
      const span = W + 80,
        x = ((((hash(k) * span - t * slant * 1.6 - camX * 0.3) % span) + span) % span) - 20,
        y = HUD_H + ((hash(k + 50) * H + t * (8 + (k % 3))) % (H - HUD_H));
      for (let s = 0; s < 3; s++) R(x - s * slant * 0.5, y + s * 3, 1, 3, k % 4 ? C.u7 : C.g5);
    }
    for (let k = 0; k < 14; k++) {
      // splashes
      const sx = hash(k * 5 + (t >> 2)) * W,
        gy = w.groundY((camX + sx) / S) * S - camY,
        ph = (t + k) & 3;
      R(sx - ph, gy - 1 - ph, 1, 1, C.u8);
      R(sx + ph, gy - 1 - ph, 1, 1, C.u8);
    }
  } else if (th.ambient === 'birds') {
    for (let k = 0; k < 4; k++) {
      const span = W + 60,
        x = ((((k * 170 + t * (0.3 + k * 0.07) - camX * 0.05) % span) + span) % span) - 30,
        y = 50 + k * 14 + Math.sin(t * 0.03 + k) * 6,
        f = ((t >> 3) + k) & 1;
      R(x - 3, y - (f ? 2 : 0), 3, 1, C.g1);
      R(x + 1, y - (f ? 2 : 0), 3, 1, C.g1);
      R(x, y + (f ? 0 : 1), 1, 1, C.g1);
    }
    for (let k = 0; k < 16; k++)
      R(
        (((hash(k) * W + t * 0.2 - camX * 0.6) % W) + W) % W,
        90 + hash(k + 7) * 110 + Math.sin(t * 0.05 + k) * 5,
        1,
        1,
        C.pale,
      ); // pollen
  } else if (th.ambient === 'leaves' || th.ambient === 'dust') {
    const leaf = th.ambient === 'leaves';
    for (let k = 0; k < (leaf ? 18 : 26); k++) {
      const x = (((hash(k) * W - t * (0.8 + hash(k + 3)) - camX * 0.8) % W) + W) % W,
        y = HUD_H + ((hash(k + 11) * 220 + t * 0.35 + Math.sin(t * 0.06 + k) * 8) % 230);
      R(x, y, leaf ? 2 : 1, 1, leaf ? (k % 2 ? C.o4 : C.b5) : C.b8);
      if (leaf && k % 3 === 0) R(x + 1, y + 1, 1, 1, C.b4);
    }
  } else if (th.ambient === 'fireflies') {
    for (let k = 0; k < 12; k++)
      if ((t + k * 31) % 120 < 70) {
        const x = ((((hash(k) * W * 2 - camX * 0.9) % W) + W) % W) + Math.sin(t * 0.04 + k) * 8;
        R(x, GROUND_SY - 10 - hash(k + 5) * 50 + Math.cos(t * 0.05 + k * 2) * 5, 1, 1, (t + k) & 8 ? C.n7 : C.yellow);
      }
  }
}

// Stage 5: three stacked darkening passes with shrinking light radii give a soft, stepped falloff.
export function drawDark(w, camX, camY, t, wellOut) {
  const tr = w.truck,
    fx = (tr.x + 20) * S - camX,
    fy = (tr.front.b - 4) * S - camY;
  const lights = [{ x: tr.x * S - camX, y: (tr.rear.b - 6) * S - camY, r: 54 }];
  for (const d of w.terrain.decos) {
    const sx = d.x * S - camX;
    if (sx < -220 || sx > W + 220) continue;
    const gy = w.groundY(d.x) * S - camY;
    if (d.type === 'flare') lights.push({ x: sx, y: gy - 92, r: flareLit(d, t) ? 96 + (t & 2) * 2 : 18 });
    if (d.type === 'well') lights.push({ x: sx, y: gy - 70, r: wellOut ? 120 : 150 + (t & 3) * 2 });
  }
  for (const f of w.hazards.fires)
    lights.push({
      x: f.x * S - camX,
      y: w.groundY(f.x) * S - camY - 6,
      r: 10 + 26 * Math.max(0, 1 - (w.t - f.t0) / 300) + (t & 2),
    });
  for (const d of w.hazards.debris)
    if (d.t >= 0) {
      const q = debrisPos(d, w.groundY);
      lights.push({ x: q.x * S - camX, y: q.y * S - camY, r: 22 + (t & 2) });
    }
  for (const [grow, col] of [
    [34, 'rgba(3,3,14,0.34)'],
    [16, 'rgba(3,3,14,0.4)'],
    [0, 'rgba(3,3,14,0.5)'],
  ]) {
    for (let y = HUD_H; y < H; y++) {
      const iv = [],
        rag = (y & 1) * 2 + ((y >> 1) & 1);
      for (const l of lights) {
        const dy = y - l.y,
          r = l.r + grow;
        if (Math.abs(dy) < r) {
          const dx = Math.sqrt(r * r - dy * dy) - rag;
          iv.push([Math.round(l.x - dx), Math.round(l.x + dx)]);
        }
      }
      const dy = Math.abs(y - fy),
        reach = 190 + grow;
      if (dy < 62 + grow * 0.5) {
        const x0 = Math.round(fx + Math.max(0, (dy - 8 - grow * 0.5) / 0.3));
        if (x0 < fx + reach) iv.push([x0, Math.round(fx + reach - rag * 2)]);
      }
      iv.sort((a, b) => a[0] - b[0]);
      let x = 0;
      for (const [a, b] of iv) {
        if (a > x) R(x, y, a - x, 1, col);
        x = Math.max(x, b);
      }
      if (x < W) R(x, y, W - x, 1, col);
    }
  }
}
