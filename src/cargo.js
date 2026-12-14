// Pure cargo volatility model. 0 = calm, 100 = detonation.
import { TUNE } from './config.js';

export function createCargo() {
  return { v: 0, peak: 0, exploded: false };
}

export function bumpCargo(c, amount) {
  c.v = Math.max(0, Math.min(100, c.v + amount));
  c.peak = Math.max(c.peak, c.v);
  if (c.v >= 100) c.exploded = true;
}

export function stepCargo(c, jolt) {
  const ex = jolt - TUNE.SAFE;
  bumpCargo(c, ex > 0 ? ex * TUNE.GAIN + ex * ex * TUNE.GAIN2 : -TUNE.DECAY);
}
