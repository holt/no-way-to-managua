// Scripted drivers for headless simulation: used by tests and for tuning stages.
import { createWorld, stepWorld } from '../src/world.js';
import { gustAmp } from '../src/hazards.js';

const dodges = new WeakMap(); // the dodge each world's driver has committed to, kept out of the sim object

export function careful(w) {
  const tr = w.truck,
    hz = w.hazards;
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

  // sit a gust out: parked, it barely touches the load
  if (w.terrain.zoneAt(tr.x, 'bridge') && gustAmp(w.t) > 0.6) target = 0;
  if (hz.crumbles.some((c) => tr.x + 12 > c.x0 && tr.x - 12 < c.x1)) target = Math.max(target, 1.2);
  // Weak planks give way under a slow wheel, and a gust punishes speed. So cross each plank briskly in calm
  // air, and when a gust is blowing hold short of the next plank until it passes.
  // (a gust that is about to start counts: a crossing begun now would be caught half way)
  const gusting = w.terrain.zoneAt(tr.x, 'bridge') && (gustAmp(w.t) > 0.3 || gustAmp(w.t + 50) > 0.3);
  for (const k of hz.weak) {
    if (k.broken) continue;
    for (const wx of [tr.x - 12, tr.x + 12]) {
      if (wx >= k.x - 1 && wx <= k.x + k.w + 2)
        target = Math.max(target, 0.95); // on it: keep moving
      else if (wx > k.x - 20 && wx < k.x - 1 && (!gusting || tr.vx > 0.45))
        target = Math.max(target, 0.95); // run-up
      // hold short, leaving a run-up
      else if (gusting && wx > k.x - 34 && wx < k.x - 1) target = wx > k.x - 24 ? 0 : Math.min(target, 0.25);
    }
  }

  for (const r of hz.rocks) {
    if (r.state !== 'warn' && r.state !== 'fall') continue;
    if (Math.abs(r.x - tr.x) <= 26)
      target = 2.2; // under it: get out
    else if (r.x > tr.x && r.x - tr.x < 90) target = 0; // ahead: wait
  }
  // Mortar ambush: never sit still (the crew behind opens up), and dodge by changing speed, not stopping.
  // Roll the truck forward on paper at a few candidate speeds and take the first that is clear of every round.
  // Falling wreckage is dodged the same way: it too lands where it was heading when it was thrown.
  const shells = [...(hz.shells || []), ...(hz.debris || [])];
  if (w.terrain.zoneAt(tr.x, 'ambush')) target = Math.max(target, 0.5);
  if (shells.length) {
    const { ACCEL, DRAG } = tr.spec;
    // Roll forward on paper: hold still for `hold` frames, then make for speed vt. Clear of every piece by `margin`?
    const safe = (vt, margin = 52, hold = 0) => {
      let x = tr.x,
        v = tr.vx,
        ok = true;
      const last = Math.max(...shells.map((s) => s.T - s.t));
      for (let f = 1; f <= last && ok; f++) {
        const aim = f <= hold ? 0 : vt;
        if (v < aim) v += ACCEL * 0.9;
        v -= v * DRAG * (v < aim ? 1 : tr.spec.COAST);
        if (aim === 0 && v <= 0.38) v = Math.max(0, v - tr.spec.HBRAKE); // it will pull the handbrake once slow
        x += v;
        for (const s of shells) if (s.T - s.t === f && Math.abs(s.tx - x) < margin) ok = false;
      }
      return ok;
    };
    let dodge = dodges.get(w);
    if (hz.shells.length) {
      // Under mortars the road is easy and stopping is fatal, so commit to a change of pace: re-deciding every
      // frame dithers between braking and sprinting and gets hit. Prefer gentle changes; settle for a near miss
      // (margin 34) before resorting to a flat-out sprint.
      const speeds = [target, 0.6, 1.5, 0.5, 0.9, 1.8];
      if (dodge == null || !safe(dodge, 34))
        dodges.set(w, (dodge = speeds.find((v) => safe(v)) ?? speeds.find((v) => safe(v, 34)) ?? 2.2));
    } else {
      // Under falling wreckage the road is rough, so never go faster than the ground allows if anything slower
      // is clear: ease off, stop, or wait for the piece ahead to land and then move out from under the next.
      // Try for a wide berth, then a narrow one, then a scorching; a sprint over the pipes is the last resort.
      const plans = [
        [target, 0],
        [target * 0.6, 0],
        [target * 0.3, 0],
        [0, 0],
      ];
      for (const hold of [20, 40, 60, 80]) plans.push([target, hold], [Math.max(target, 0.7), hold]);
      plans.push([0.7, 0], [1, 0]);
      const pick = [45, 36, 26].map((m) => plans.find(([v, h]) => safe(v, m, h))).find((q) => q) ?? [1.5, 0];
      dodges.set(w, (dodge = pick[1] > 0 ? 0 : pick[0]));
    }
    target = dodge;
  } else dodges.delete(w);
  return {
    throttle: tr.vx < target,
    brake: false, // reverse at speed throws the load: slow by easing off instead
    handbrake: target === 0 && tr.vx <= 0.38, // hold once nearly stopped
  };
}

export const reckless = () => ({ throttle: true, brake: false, handbrake: false });

export function run(stageIndex, driver, route = 'low', truckId = 'revenant', maxSteps = 60 * 600) {
  const w = createWorld(stageIndex, route, truckId);
  let steps = 0;
  while (w.status === 'run' && steps++ < maxSteps) stepWorld(w, driver(w));
  return {
    status: w.status,
    steps,
    seconds: +(steps / 60).toFixed(1),
    peak: +w.cargo.peak.toFixed(1),
    x: Math.round(w.truck.x),
    length: w.terrain.length,
  };
}
