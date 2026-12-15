// Fire, smoke and the explosion: shapes built from ragged discs, animated by frame number alone.

import { W, H, HUD_H, PAL as C } from '../config.js';
import { hash } from '../art.js';
import { ctx, R, disc } from './canvas.js';

// A hand-cut looking mass: a disc whose edge wobbles in two-row steps. density < 1 thins it to a
// checker (0.5) or sparse dots (0.25) so smoke can fade without transparency.
export function blob(cx, cy, r, color, seed = 0, density = 1) {
  if (r < 1) return;
  ctx.fillStyle = color;
  for (let dy = -Math.floor(r); dy <= r; dy++) {
    const yy = Math.round(cy + dy),
      dx = Math.sqrt(Math.max(0, r * r - dy * dy)) * (0.84 + 0.16 * hash(seed + (dy >> 1) * 3.7));
    if (dx < 0.5) continue;
    const x0 = Math.round(cx - dx),
      wd = Math.round(dx * 2);
    if (density >= 1) ctx.fillRect(x0, yy, wd, 1);
    else if (density >= 0.5) for (let x = x0 + ((x0 + yy) & 1); x < x0 + wd; x += 2) ctx.fillRect(x, yy, 1, 1);
    else if (!(yy & 1)) for (let x = x0 + ((x0 + yy) & 3); x < x0 + wd; x += 4) ctx.fillRect(x, yy, 1, 1);
  }
}

// Fire is built from leaning, curling tongues, layered dark-to-hot so the layers merge into one body.
const FIRE = [
  [C.dred, 1, 1],
  [C.red, 0.84, 0.9],
  [C.orange, 0.64, 0.76],
  [C.yellow, 0.42, 0.58],
  [C.pale, 0.2, 0.36],
];

export function flame(cx, baseY, wd, ht, t, seed = 0) {
  const n = Math.max(2, Math.round(wd / 8));
  for (const [col, wk, hk] of FIRE) {
    ctx.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1,
        ph = seed * 1.7 + i * 2.4;
      const h = ht * (1 - 0.55 * u * u) * (0.62 + 0.38 * Math.abs(Math.sin(t * 0.11 + ph))) * hk;
      const w0 = (wd / n) * 0.95 * wk + 1,
        bx = cx + u * wd * 0.36;
      for (let yy = 0; yy < h; yy++) {
        const p = yy / h,
          w = w0 * Math.pow(1 - p, 0.7);
        const sway =
          Math.sin(yy * 0.16 - t * 0.33 + ph) * (1.2 + wd * 0.05) * p + Math.sin(t * 0.07 + ph) * wd * 0.08 * p;
        const x0 = Math.round(bx + sway - w),
          ww = Math.max(1, Math.round(w * 2)),
          y = Math.round(baseY - yy);
        ctx.fillRect(x0, y, ww, 1);
        if (yy & 1 && ww > 2) {
          ctx.fillRect(x0 - 1, y, 1, 1);
          ctx.fillRect(x0 + ww, y, 1, 1);
        } // broken rim
      }
    }
  }
  R(cx - wd * 0.42, baseY - 1, wd * 0.84, 2, C.yellow);
  for (let k = 0; k < 6; k++) {
    // sparks
    const age = (t * 1.3 + k * 17 + seed * 5) % 40;
    R(
      cx + Math.sin(k * 2.3 + age * 0.2) * wd * 0.4,
      baseY - ht * 0.55 - age * (ht / 30),
      1,
      1,
      age < 20 ? C.yellow : C.orange,
    );
  }
}

export function smokeColumn(cx, topY, t, n, wind) {
  for (let k = 0; k < n; k++) {
    const age = (t * 0.7 + (k * 130) / n) % 130;
    const x = cx + Math.sin(k * 2.1 + age * 0.04) * age * 0.12 + wind * age,
      y = topY - age * 1.1,
      r = 4 + age * 0.09;
    if (y < HUD_H - r) continue;
    disc(x, y, r, age < 40 ? C.g2 : C.g1, 2);
    disc(x - r * 0.25, y - r * 0.25, r * 0.55, age < 40 ? C.g3 : C.g2, 2);
  }
}

// A detonation that began f frames ago at screen (x, y): flash, a lobed fireball that boils upward and cools
// from the outside in, smoke that thins out, flung sparks and a shock ring. (The crater itself is real terrain.)
const LOBES = 9,
  BOOM_LIFE = [46, 38, 30, 22, 14]; // frames each fire layer lasts, outer to inner

export function drawBoom(x, y, f) {
  if (f < 5) R(0, 0, W, H, 'rgba(255,242,160,0.8)');
  const g = Math.min(1, f / 12),
    ease = 1 - (1 - g) * (1 - g);
  const lobe = (i) => {
    const a = hash(i * 5.1) * 6.283,
      sp = 0.5 + hash(i * 9.3) * 0.7,
      dist = ease * 34 * sp + f * 0.25 * sp;
    return {
      lx: x + Math.cos(a) * dist * 1.25,
      ly: y - 8 + Math.sin(a) * dist * 0.8 - f * 0.5 * (0.5 + sp * 0.5),
      r: (14 + hash(i * 2.7) * 14) * ease,
    };
  };
  if (f > 10 && f < 130)
    for (let i = 0; i < LOBES; i++) {
      // smoke, behind the fire
      const age = f - 10,
        { lx, ly, r } = lobe(i),
        rr = r * (1 + age * 0.012),
        dens = age < 60 ? 1 : age < 95 ? 0.5 : 0.25;
      blob(lx, ly, rr, i % 2 ? C.g1 : C.g2, i * 7, dens);
      blob(lx - rr * 0.3, ly - rr * 0.3, rr * 0.5, C.g3, i * 7 + 3, dens);
    }
  FIRE.forEach(([, k], li) => {
    const col = [C.dred, C.red, C.orange, C.yellow, C.white][li],
      life = BOOM_LIFE[li];
    if (f > life) return;
    const cool = Math.max(0, 1 - Math.max(0, f - life * 0.5) / (life * 0.5));
    for (let i = 0; i < LOBES; i++) {
      const { lx, ly, r } = lobe(i);
      blob(lx, ly, r * k * (0.6 + 0.4 * cool), col, i * 13 + li, cool > 0.35 ? 1 : 0.5);
    }
  });
  if (f < 10) blob(x, y - 8, 16 + f * 5, C.white, 1);
  if (f < 30)
    for (let k = 0; k < 14; k++) {
      // flung sparks
      const a = hash(k * 3.3) * 6.283,
        r0 = f * 5.5 * (0.6 + hash(k) * 0.8);
      for (let s = 0; s < 5; s++)
        R(
          x + Math.cos(a) * (r0 - s * 3),
          y - 8 + Math.sin(a) * (r0 - s * 3) * 0.8 + f * f * 0.03,
          s < 2 ? 2 : 1,
          s < 2 ? 2 : 1,
          s < 2 ? C.pale : s < 4 ? C.yellow : C.orange,
        );
    }
  if (f < 26)
    for (let a = 0; a < 72; a++) {
      const an = (a / 72) * 6.283,
        rr = f * 11;
      R(x + Math.cos(an) * rr, y + Math.sin(an) * rr * 0.6, 3, 2, f < 12 ? C.white : C.pale);
    }
}
