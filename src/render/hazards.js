// The dangers in motion: falling rock, mortar crews and their rounds, burning wreckage.

import { W, HUD_H, S, PAL as C } from '../config.js';
import { shellPos, debrisPos } from '../hazards.js';
import { hash } from '../art.js';
import { art, R, img, disc } from './canvas.js';
import { blob, flame } from './effects.js';

export function drawHazards(w, camX, camY, t) {
  const A = art();
  for (const r of w.hazards.rocks) {
    const sx = r.x * S - camX;
    if (sx < -20 || sx > W + 20 || r.state === 'idle' || r.state === 'done') continue;
    const gy = Math.round(w.groundY(r.x) * S - camY);
    if (r.state === 'warn') {
      if (t & 4) {
        disc(sx, gy, 9, 'rgba(10,10,18,0.5)');
        img(A.warn, sx - 6, gy - 96);
      }
      for (let k = 0; k < 6; k++)
        R(sx - 10 + k * 4, HUD_H + ((t * 5 + k * 61) % (gy - HUD_H)), 1 + (k & 1), 2, k % 2 ? C.g5 : C.b6);
    } else {
      const ry = Math.round(r.y * S - camY),
        near = Math.max(0, Math.min(1, 1 - (gy - ry) / 300));
      for (let dy = -2; dy <= 2; dy++)
        R(
          sx - (6 + near * 8) * (1 - Math.abs(dy) / 3),
          gy + dy,
          (12 + near * 16) * (1 - Math.abs(dy) / 3),
          1,
          'rgba(10,10,18,0.55)',
        );
      for (let k = 1; k < 5; k++) R(sx - 4 + ((k * 5) % 9), ry - 12 - k * 9, 2, 2, C.b6); // dust trail
      img(A.rock, sx - 9, ry - 14);
    }
  }
  for (const s of w.hazards.shooters) {
    // mortar crews dug in at the roadside
    const sx = s.x * S - camX;
    if (sx < -40 || sx > W + 40) continue;
    const gy = Math.round(w.groundY(s.x) * S - camY);
    img(A.nest, sx - 17, gy - 24);
    if (s.flash > 0) {
      disc(sx + 7, gy - 22, 3 + s.flash * 0.6, s.flash > 5 ? C.white : C.yellow, 1);
      disc(sx + 7, gy - 30 - (10 - s.flash) * 2, 4, C.g4, 2);
    }
  }
  for (const f of w.hazards.fires) {
    // wreckage burning itself out where it fell
    const sx = f.x * S - camX;
    if (sx < -30 || sx > W + 30) continue;
    const age = w.t - f.t0,
      k = Math.max(0, 1 - age / 300),
      gy = Math.round(w.groundY(f.x) * S - camY);
    R(sx - 5, gy - 2, 10, 3, C.black);
    R(sx - 3, gy - 4, 5, 2, C.g2);
    if (k > 0.05) flame(sx, gy - 2, 6 + 10 * k, 6 + 16 * k, t, f.x);
  }
  for (const s of w.hazards.shells) {
    // the round and its smoke trail; where it lands is for the driver to judge
    if (s.t < 0) continue;
    for (let k = 6; k >= 1; k--) {
      const p = shellPos(s, w.groundY, s.t - k * 3);
      R(p.x * S - camX, p.y * S - camY, k < 3 ? 2 : 1, k < 3 ? 2 : 1, k < 3 ? C.g5 : C.g3);
    }
    const p = shellPos(s, w.groundY);
    disc(p.x * S - camX, p.y * S - camY, 3, C.black);
    R(p.x * S - camX - 1, p.y * S - camY - 2, 2, 2, C.g4);
  }
  for (const c of w.hazards.crumbles) {
    // falling chips while the ledge gives way
    if (c.t0 < 0 || c.drop >= 7) continue;
    for (let k = 0; k < 12; k++) {
      const wx = c.x0 + hash(k + (t >> 3)) * (c.x1 - c.x0);
      R(
        wx * S - camX,
        w.groundY(wx) * S - camY + 4 + ((t * 2 + k * 9) % 30),
        1 + (k & 1),
        1 + (k & 1),
        k % 3 ? C.b7 : C.b5,
      );
    }
  }
}

// Falling wreckage: a tumbling black chunk wrapped in fire, shedding a trail of sparks and smoke.
export function drawDebris(w, camX, camY, t) {
  for (const s of w.hazards.debris) {
    if (s.t < 0) continue;
    for (let k = 9; k >= 1; k--) {
      const q = debrisPos(s, w.groundY, s.t - k * 2.5),
        j = hash(s.seed + k * 5.1 + (t >> 2)) * 4 - 2;
      const x = q.x * S - camX + j,
        y = q.y * S - camY - k;
      if (k > 5) R(x, y, 2, 2, k & 1 ? C.g3 : C.g2);
      else R(x, y, k < 3 ? 3 : 2, k < 3 ? 3 : 2, k < 3 ? C.yellow : k < 5 ? C.orange : C.red);
    }
    const p = debrisPos(s, w.groundY),
      x = p.x * S - camX,
      y = p.y * S - camY;
    blob(x, y, 7, C.dred, s.seed);
    blob(x, y, 5.5, C.red, s.seed + 1);
    blob(x - 1, y + 1, 4, C.orange, s.seed + 2);
    blob(x - 1, y + 1, 2.5, C.yellow, s.seed + 3);
    const a = t * 0.3 + s.seed;
    R(x - 2 + Math.cos(a) * 1.5, y - 2 + Math.sin(a) * 1.5, 4, 3, C.black);
    R(x - 1, y - 1, 2, 1, C.g2);
  }
}
