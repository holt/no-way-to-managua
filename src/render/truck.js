// The truck: wheels, sprung and tilting body, its load, lamps and brake lights.

import { S, PAL as C } from '../config.js';
import { ctx, art, R, img } from './canvas.js';

// The truck body is rotated, not sheared: the cab and stakes lean with the slope. It is composed
// on a small game-resolution scratch canvas with smoothing off, so it stays hard-edged pixel art,
// and the angle moves in small steps with some stickiness so the pixels don't swim on every tremor.
const TILT_STEP = 0.025; // radians, about 1.4 degrees: one pixel of rise along the wheelbase

const tilts = new WeakMap();
let scratch = null;

export function drawTruck(w, th, camX, camY, t, v) {
  const A = art(),
    tr = w.truck,
    cxm = Math.round(tr.x * S) - camX;
  const yr = tr.rear.b * S - camY - (tr.skid ? 1 : 0),
    yf = tr.front.b * S - camY + (tr.skid ? 3 : 0); // nose dives in a skid
  const raw = Math.atan2(yf - yr, 48);
  let ang = tilts.get(tr) ?? 0;
  if (Math.abs(raw - ang) > TILT_STEP * 0.75) {
    ang = Math.round(raw / TILT_STEP) * TILT_STEP;
    tilts.set(tr, ang);
  }
  const midY = Math.round((yr + yf) / 2),
    cos = Math.cos(ang),
    sin = Math.sin(ang);

  const wheels = [
    [tr.rear, -24],
    [tr.front, 24],
  ].map(([wh, off]) => [cxm + off, Math.round(wh.y * S - camY), Math.round(midY + off * sin)]);
  for (const [cx, cy, my] of wheels) {
    R(cx - 2, my - 3, 4, cy - my + 4, C.black);
    R(cx - 6, my - 1, 12, 2, C.g2);
  } // axle + leaf spring

  if (!scratch) {
    scratch = document.createElement('canvas');
    scratch.width = 120;
    scratch.height = 104;
  }
  const g = scratch.getContext('2d'),
    hot = w.cargo.v;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, 120, 104);
  g.imageSmoothingEnabled = false;
  g.setTransform(cos, sin, -sin, cos, 60, 64);
  g.translate(-40, -33); // sprite point (40,33), mid-chassis, sits at (60,64)
  [2, 17, 32].forEach((c, i) =>
    g.drawImage(A.crate, c, 15 - (hot > 50 && ((t >> 1) + i) % 3 === 0 ? (hot > 80 ? 2 : 1) : 0)),
  );
  g.fillStyle = C.b7;
  for (let k = 0; k < 4; k++) g.fillRect(12 + k * 9, 14, 1, 3); // lashing
  if (hot > 70 && t & 4) {
    g.fillStyle = C.red;
    g.fillRect(1, 12, 47, 1);
  }
  g.drawImage(A.trucks[w.truckId], 0, 0);
  if (v.braking) {
    g.fillStyle = C.red;
    g.fillRect(-1, 25, 3, 4);
    g.fillStyle = C.orange;
    g.fillRect(-2, 26, 1, 2);
  }
  if (th.dark || th.rain) {
    g.fillStyle = C.pale;
    g.fillRect(78, 18, 3, 4);
    g.fillStyle = C.yellow;
    g.fillRect(81, 19, 2, 2);
  }
  ctx.drawImage(scratch, cxm - 60, midY - 64);

  // locked wheels don't turn
  const frame = tr.skid ? 0 : Math.floor((((((tr.x * S) / 10 / (Math.PI / 3)) % 1) + 1) % 1) * 6);
  for (const [cx, cy] of wheels) img(A.wheels[frame], cx - 10, cy - 10);
}
