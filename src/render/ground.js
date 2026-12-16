// The road surface, one screen column at a time, the water under the bridges, and roadside props.

import { W, H, S, PAL as C } from '../config.js';
import { BASE_Y } from '../terrain.js';
import { craterAt } from '../hazards.js';
import { hash } from '../art.js';
import { ctx, R, img } from './canvas.js';

const surfCache = new WeakMap();

function surfaceOf(terrain) {
  // per world unit: 0 dirt, 1 mud, 2 bridge, 3 crumbling, 4 town street
  let s = surfCache.get(terrain);
  if (!s) {
    s = new Uint8Array(terrain.length + 1);
    for (const z of terrain.zones)
      if (z.type === 'mud' || z.type === 'bridge') s.fill(z.type === 'mud' ? 1 : 2, z.x0, z.x1);
    for (const h of terrain.hazards) if (h.type === 'crumble') s.fill(3, h.x0, h.x1);
    for (const z of terrain.zones) if (z.type === 'town') s.fill(4, z.x0, z.x1);
    surfCache.set(terrain, s);
  }
  return s;
}

const WOOD = [C.b4, C.b5, C.b6];

export function drawWater(w, camX, camY, t) {
  const wy = Math.round((BASE_Y + 20) * S - camY);
  if (wy >= H) return;
  for (const z of w.hazards.bridges) {
    const xa = Math.max(0, z.x0 * S - camX),
      xb = Math.min(W, z.x1 * S - camX);
    if (xb <= xa) continue;
    R(xa, wy - 14, xb - xa, 14, 'rgba(216,240,255,0.10)');
    R(xa, wy - 7, xb - xa, 7, 'rgba(216,240,255,0.12)'); // spray haze
    R(xa, wy, xb - xa, H - wy, C.u3);
    R(xa, wy, xb - xa, 2, C.u4);
    for (let row = 0; row < 7; row++) {
      const y = wy + 1 + row * 4;
      for (let k = 0; k < 16; k++) {
        const x = ((((k * 53 + row * 29 - camX - t * (1.2 + row * 0.25)) % 560) + 560) % 560) - 40;
        if (x > xa - 20 && x < xb)
          R(
            Math.max(xa, x),
            y + Math.round(Math.sin(t * 0.1 + k)),
            Math.min(10 + (k % 3) * 6, xb - x),
            1,
            row < 2 && k % 3 === 0 ? C.u8 : row < 4 ? C.u6 : C.u4,
          );
      }
    }
  }
}

export function drawTerrain(w, th, A, camX, camY, t) {
  const surf = surfaceOf(w.terrain),
    g = th.grass,
    last = surf.length - 1;
  for (let sx = 0; sx < W; sx++) {
    const wpx = camX + sx,
      wx = wpx / S,
      s = surf[Math.min(last, wx | 0)];
    const gy = Math.round(w.groundY(wx) * S - camY);
    const blast = w.hazards.craters.length ? craterAt(w.hazards, wx) : 0;
    if (s === 2) {
      // plank bridge
      if (blast > 0.12) {
        // the deck is simply gone; splintered ends hang at the edges
        if (blast < 0.3 && (wpx & 3) !== 3) R(sx, gy - (blast - 0.12) * 60, 1, 4, C.b3);
        continue;
      }
      const pl = Math.floor(wpx / 16),
        u = wpx & 15;
      if (u !== 15) {
        R(sx, gy, 1, 5, WOOD[Math.floor(hash(pl) * 3)]);
        R(sx, gy, 1, 1, C.b7);
        R(sx, gy + 4, 1, 1, C.b2);
        if (u === 2 || u === 12) R(sx, gy + 1, 1, 1, C.b2);
        if (u === 0) R(sx, gy, 1, 5, C.b3);
      }
      R(sx, gy + 5, 1, 2, C.b2); // stringer rope under the deck
      const v = (wpx & 63) / 64,
        ry = gy - 26 + Math.round(22 * v * (1 - v));
      R(sx, ry, 1, 2, wpx % 3 ? C.b7 : C.b5);
      R(sx, ry + 12, 1, 1, C.b5);
      if ((wpx & 63) < 3) {
        R(sx, gy - 30, 1, 30, (wpx & 63) === 0 ? C.b5 : C.b3);
      } else if ((wpx & 15) === 8) for (let y = ry + 2; y < gy; y += 2) R(sx, y, 1, 1, C.b3);
      continue;
    }
    ctx.drawImage(A.dirt, wpx & 63, 0, 1, 80, sx, gy, 1, 80);
    if (gy + 80 < H) R(sx, gy + 80, 1, H - gy - 80, th.dirt[0]);
    if (blast > 0) {
      // charred, still-glowing earth in the crater
      R(sx, gy, 1, 4 + blast * 8, C.black);
      R(sx, gy + 4 + blast * 8, 1, 4, C.b1);
      if (hash(wpx * 1.9) > 0.6) R(sx, gy + 2 + hash(wpx) * 6, 1, 2, C.g1);
      const glow = hash(wpx * 3.7 + (t >> 3));
      if (glow > 0.9) R(sx, gy + 1 + (wpx & 3), 1, 1, glow > 0.96 ? C.yellow : C.orange);
      if (blast < 0.2 && hash(wpx * 5.3) > 0.5) R(sx, gy - 2, 1, 2, th.dirt[2]); // thrown-up lip
    } else if (s === 1) {
      // mud
      R(sx, gy, 1, 6, C.b2);
      R(sx, gy, 1, 1, C.b1);
      if ((wpx * 7 + (wpx >> 3) * 13) % 17 < 6) R(sx, gy + 1, 1, 1, C.b5);
      if (hash(wpx >> 3) > 0.6) R(sx, gy + 2, 1, 1, C.b6);
      if (hash(wpx * 0.77) > 0.9) R(sx, gy + 6, 1, 2 + hash(wpx) * 4, C.b2);
    } else if (s === 4) {
      // town street: bare earth packed hard, wheel ruts, a little litter
      R(sx, gy, 1, 4, C.b5);
      R(sx, gy, 1, 1, C.b6);
      R(sx, gy + 4, 1, 1, C.b3);
      if (hash(wpx * 0.91) > 0.82) R(sx, gy + 1, 1, 1, C.b7);
      if ((wpx >> 1) % 23 < 9 && hash(wpx >> 1) > 0.4) R(sx, gy + 2, 1, 1, C.b4);
      if (hash(wpx * 4.7) > 0.985) R(sx, gy - 1, 1, 1, hash(wpx) > 0.5 ? C.g5 : C.b8);
    } else if (s === 3) {
      // crumbling ledge
      R(sx, gy, 1, 5, C.b7);
      R(sx, gy, 1, 1, C.b8);
      R(sx, gy + 5, 1, 1, C.b4);
      if (hash((wpx >> 1) * 3.3) > 0.78) R(sx, gy + 1, 1, 2 + hash(wpx) * 5, C.b3);
    } else {
      const cap = 3 + Math.floor(hash(wpx >> 2) * 3);
      R(sx, gy, 1, cap, g[1]);
      R(sx, gy, 1, 1, g[2]);
      R(sx, gy + cap, 1, 1, g[0]);
      if (hash(wpx * 2.13) > 0.8) R(sx, gy + 1, 1, 1, g[3]);
      if (th.blades && hash(wpx * 1.31) > 0.7) {
        const bh = 1 + Math.floor(hash(wpx * 2.7) * 4);
        R(sx, gy - bh, 1, bh, g[2]);
        if (bh > 2) R(sx, gy - bh, 1, 1, g[3]);
      }
    }
  }
  for (const k of w.hazards.weak) {
    // weak planks: paler and split; broken ones hang
    const sx = k.x * S - camX;
    if (sx < -20 || sx > W) continue;
    const gy = Math.round(w.groundY(k.x + 4) * S - camY);
    if (k.broken) {
      R(sx, gy - 1, 15, 7, C.b1);
      R(sx, gy + 4, 6, 2, C.b4);
      R(sx + 10, gy + 3, 5, 2, C.b3);
    } else {
      R(sx, gy, 15, 5, C.b8);
      R(sx, gy + 4, 15, 1, C.b5);
      for (let i = 0; i < 6; i++) R(sx + 5 + (i & 1) * 2 + (i >> 1), gy + i * 0.8, 1, 1, C.b3);
      R(sx + 11, gy + 1, 1, 3, C.b4);
    }
  }
}

export function drawProps(w, A, camX, camY, front) {
  const surf = surfaceOf(w.terrain),
    x0 = Math.floor(camX / S) - 10,
    n = A.props.length;
  for (let wx = Math.max(4, x0); wx < x0 + W / S + 20 && wx < surf.length - 4; wx++) {
    const h = hash(wx * 9.71 + w.stage.seed);
    const inFront = h > 0.988; // a few props stand in front of the truck, most behind it
    if (h < 0.95 || inFront !== front || surf[wx] || surf[wx - 3] || surf[wx + 3]) continue;
    const p = A.props[Math.floor(hash(wx * 3.3) * n)];
    img(p, wx * S - camX - p.width / 2, w.terrain.h(wx) * S - camY - p.height + 2);
  }
}
