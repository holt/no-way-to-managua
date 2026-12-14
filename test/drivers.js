// Scripted drivers for headless simulation: used by tests and for tuning stages.
import { createWorld, stepWorld } from '../src/world.js';
import { gustAmp } from '../src/hazards.js';

const dodges = new WeakMap(); // the dodge each world's driver has committed to, kept out of the sim object

export function careful(w) {
  const tr = w.truck, hz = w.hazards;
  let target = 1.25;
  if (w.cargo.v > 30) target = 0.8;
  if (w.cargo.v > 55) target = 0.4;

  // Look at the ground under and ahead of the truck; slow for sharp features.
  let sharp = 0;
  for (let x = tr.x - 14; x < tr.x + 48; x += 2) {
    sharp = Math.max(sharp, Math.abs(w.groundY(x + 2) - 2 * w.groundY(x) + w.groundY(x - 2)));
  }
  if (sharp > 0.5) target = Math.min(target, 0.7);
  if (sharp > 1.2) target = Math.min(target, 0.35);

  if (w.terrain.zoneAt(tr.x, 'bridge') && gustAmp(w.t) > 0.6) target = Math.min(target, 0.25);
  if (hz.crumbles.some((c) => tr.x + 12 > c.x0 && tr.x - 12 < c.x1)) target = Math.max(target, 1.2);
  if (target < 0.3 && hz.weak.some((k) => !k.broken && [tr.x - 12, tr.x + 12].some((wx) => wx >= k.x - 2 && wx <= k.x + k.w + 2))) target = 0.45;

  for (const r of hz.rocks) {
    if (r.state !== 'warn' && r.state !== 'fall') continue;
    if (Math.abs(r.x - tr.x) <= 26) target = 2.2;            // under it: get out
    else if (r.x > tr.x && r.x - tr.x < 90) target = 0;       // ahead: wait
  }
  // Mortar ambush: never sit still (the crew behind opens up), and dodge by changing speed, not stopping.
  // Roll the truck forward on paper at a few candidate speeds and take the first that is clear of every round.
  const shells = hz.shells || [];
  if (w.terrain.zoneAt(tr.x, 'ambush')) target = Math.max(target, 0.5);
  if (shells.length) {
    const { ACCEL, DRAG } = tr.spec;
    const safe = (vt, margin = 52) => {
      let x = tr.x, v = tr.vx, ok = true;
      const last = Math.max(...shells.map((s) => s.T - s.t));
      for (let f = 1; f <= last && ok; f++) {
        if (v < vt) v += ACCEL * 0.9;
        v -= v * DRAG * (v < vt ? 1 : tr.spec.COAST); x += v;
        for (const s of shells) if (s.T - s.t === f && Math.abs(s.tx - x) < margin) ok = false;
      }
      return ok;
    };
    // Commit to a choice: re-deciding every frame dithers between braking and sprinting and gets hit.
    // Prefer gentle changes of pace; settle for a near miss (margin 34) before resorting to a flat-out sprint.
    const speeds = [target, 0.6, 1.5, 0.5, 0.9, 1.8];
    let dodge = dodges.get(w);
    if (dodge == null || !safe(dodge, 34)) dodges.set(w, (dodge = speeds.find((v) => safe(v)) ?? speeds.find((v) => safe(v, 34)) ?? 2.2));
    target = dodge;
  } else dodges.delete(w);
  return {
    throttle: tr.vx < target,
    brake: false,                                   // reverse at speed throws the load: slow by easing off instead
    handbrake: target === 0 && tr.vx <= 0.45,       // hold once nearly stopped
  };
}

export const reckless = () => ({ throttle: true, brake: false, handbrake: false });

export function run(stageIndex, driver, route = 'low', truckId = 'ox', maxSteps = 60 * 600) {
  const w = createWorld(stageIndex, route, truckId);
  let steps = 0;
  while (w.status === 'run' && steps++ < maxSteps) stepWorld(w, driver(w));
  return { status: w.status, steps, seconds: +(steps / 60).toFixed(1), peak: +w.cargo.peak.toFixed(1), x: Math.round(w.truck.x), length: w.terrain.length };
}
