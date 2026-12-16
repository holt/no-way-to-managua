// Pure truck physics: two wheels tracking the ground, chassis sprung above each axle.
// The force the suspension passes into the chassis is the "jolt" the cargo feels.
import { TUNE } from './config.js';

// overrides: per-truck changes to TUNE (see TRUCKS in config.js). Everything the truck does, suspension
// included, reads the merged result, `spec`.
export function createTruck(x, groundY, overrides = {}) {
  const spec = { ...TUNE, JOLT: 1, ...overrides };
  const mk = (wx) => {
    const y = groundY(wx) - spec.R;
    return { y, vy: 0, b: y - spec.REST, bv: 0, grounded: true };
  };
  return { x, vx: 0, rear: mk(x - spec.WB / 2), front: mk(x + spec.WB / 2), jolt: 0, skid: false, spec };
}

function stepWheel(w, wx, groundY, spec) {
  const { G, K, C, REST, R } = spec;
  const g = groundY(wx) - R,
    oldY = w.y;
  w.vy += G;
  let y = oldY + w.vy;
  if (y >= g) {
    y = g;
    w.vy = y - oldY;
    w.grounded = true;
  } else {
    if (w.grounded) w.vy *= 0.6; // just left the ground: don't launch at full tracking speed
    w.grounded = false;
  }
  w.y = y;

  const a = -K * (w.b - (w.y - REST)) - C * (w.bv - w.vy);
  w.bv += a;
  w.b += w.bv;
  let jolt = Math.abs(a);
  if (w.b > w.y + 1) {
    jolt += Math.abs(w.bv - w.vy) * 0.5;
    w.b = w.y + 1;
    w.bv = w.vy;
  } // bottomed out
  if (w.b < w.y - 7) {
    w.b = w.y - 7;
    w.bv = w.vy;
  }
  return jolt;
}

// input: { throttle, brake, handbrake }   surf: { drag, traction, wind }
export function stepTruck(t, input, groundY, surf = { drag: TUNE.DRAG, traction: 1, wind: 0 }) {
  const {
    ACCEL,
    BRAKE,
    HBRAKE,
    SKID,
    SKID_V,
    STOP_V,
    STOP_JOLT,
    STOP_JOLT_V,
    REV_JOLT,
    COAST,
    SLOPE_G,
    MAXV,
    MAXREV,
    WB,
    JOLT,
  } = t.spec;
  let brakeJolt = 0;
  t.skid = false;
  if (t.rear.grounded || t.front.grounded) {
    // Reverse (the left key) while still rolling forward fights the drivetrain: it stops the truck
    // like the handbrake does, skid and all, but throws the load even harder.
    const slam = input.brake && !input.handbrake && t.vx > STOP_V;
    if (input.handbrake || slam) {
      const sp = Math.abs(t.vx);
      // harder the faster you were going
      if (sp > STOP_V) brakeJolt = (STOP_JOLT + STOP_JOLT_V * sp) * (slam ? REV_JOLT : 1);
      t.skid = sp > SKID_V; // wheels locked at speed: slide until slow enough to bite
      t.vx -= Math.sign(t.vx) * Math.min(sp, t.skid ? SKID : HBRAKE);
    } else {
      let ax = -SLOPE_G * ((t.rear.y - t.front.y) / WB); // uphill slows, downhill speeds up
      if (input.throttle) ax += ACCEL * surf.traction;
      if (input.brake) ax -= t.vx > 0.05 ? BRAKE : ACCEL * 0.6 * surf.traction; // gentle below a crawl, then backs up
      t.vx += ax;
      t.vx -= t.vx * surf.drag * (input.throttle ? 1 : COAST); // easing off the throttle is the gentle way to slow
    }
  }
  if (!input.handbrake) t.vx += surf.wind;
  t.vx = Math.max(MAXREV, Math.min(MAXV, t.vx));
  t.x += t.vx;
  if (t.x < 30) {
    t.x = 30;
    t.vx = 0;
  }

  const jr = stepWheel(t.rear, t.x - WB / 2, groundY, t.spec);
  const jf = stepWheel(t.front, t.x + WB / 2, groundY, t.spec);
  t.jolt = (Math.max(jr, jf) + brakeJolt) * JOLT;
  return t.jolt;
}
