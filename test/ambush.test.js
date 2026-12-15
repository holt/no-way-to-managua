// Mortar ambush: rounds are aimed at where the truck is heading, and changing speed is the dodge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../src/stages.js';
import { createWorld, stepWorld } from '../src/world.js';
import { SHELL_TIME, SHELL_SCATTER, REAR_IDLE } from '../src/hazards.js';

const stage = STAGES.findIndex((s) => s.segments.some((g) => g.type === 'ambush'));
const cruise = (v) => (w) => ({ throttle: w.truck.vx < v, brake: false, handbrake: false });

// Drive at a steady speed until the first volley is in the air, then hand over to `react`.
function firstVolley(react) {
  const w = createWorld(stage),
    seen = [];
  let driver = cruise(1.0);
  for (let i = 0; i < 4000 && w.status === 'run'; i++) {
    stepWorld(w, driver(w));
    for (const e of w.events) if (e.type.startsWith('shell')) seen.push(e.type);
    if (w.hazards.shells.length && driver !== react) driver = react;
    if (seen.length) break;
  }
  return { w, seen };
}

test('the stage has ambush zones and mortar crews', () => {
  const w = createWorld(stage);
  assert.ok(w.hazards.ambushes.length >= 2);
  assert.ok(w.hazards.shooters.length >= 6);
});

test('a round is ranged on where the truck will be if it holds its speed, give or take the scatter', () => {
  const w = createWorld(stage);
  for (let i = 0; i < 4000 && !w.hazards.shells.length; i++) stepWorld(w, cruise(1.0)(w));
  const s = w.hazards.shells[0];
  assert.ok(
    Math.abs(s.tx - (w.truck.x + w.truck.vx * SHELL_TIME)) <= SHELL_SCATTER + 3,
    `target ${s.tx}, truck ${w.truck.x}`,
  );
});

test('rounds scatter, but never by more than the limit, and identically on every attempt', () => {
  const offsets = (n) => {
    const w = createWorld(stage),
      out = [],
      seen = new Set();
    for (let i = 0; i < 6000 && w.status === 'run' && out.length < n; i++) {
      const before = w.truck.x + w.truck.vx * SHELL_TIME;
      stepWorld(w, cruise(1.0)(w));
      w.cargo.v = 0;
      w.cargo.exploded = false;
      for (const s of w.hazards.shells)
        if (!seen.has(s) && s.t <= 1) {
          seen.add(s);
          if (s.t === 1) out.push(s.tx - before);
        }
    }
    return out;
  };
  const a = offsets(6),
    b = offsets(6);
  assert.equal(a.length, 6);
  assert.deepEqual(a, b);
  assert.ok(
    a.every((d) => Math.abs(d) <= SHELL_SCATTER + 2),
    a.join(', '),
  );
  assert.ok(Math.max(...a) - Math.min(...a) > 2, `offsets vary: ${a.map((d) => d.toFixed(1)).join(', ')}`);
});

test('holding speed gets hit; braking or flooring it gets clear', () => {
  assert.deepEqual(firstVolley(cruise(1.0)).seen, ['shellhit']);
  const braked = firstVolley((w) => ({ throttle: false, brake: w.truck.vx > 0.3, handbrake: w.truck.vx <= 0.3 }));
  assert.deepEqual(braked.seen, ['shellland']);
  const floored = firstVolley(() => ({ throttle: true, brake: false, handbrake: false }));
  assert.notEqual(floored.seen[0], 'shellhit');
});

test('a direct hit rattles the load badly but does not detonate a calm truck', () => {
  const { w } = firstVolley(cruise(1.0));
  assert.ok(w.cargo.v >= 40 && w.cargo.v < 100, `meter at ${w.cargo.v}`);
  assert.equal(w.status, 'run');
});

// Park the truck at x inside the first ambush stretch and count who fires over the next few seconds.
function parkAt(pick) {
  const w = createWorld(stage),
    z = w.hazards.ambushes[0],
    crews = w.hazards.shooters.filter((s) => s.x > z.x0 && s.x < z.x1);
  const x = pick(z, crews);
  Object.assign(w.truck, { x, vx: 0 });
  for (const wh of [w.truck.rear, w.truck.front])
    Object.assign(wh, { y: w.groundY(x) - 5, vy: 0, b: w.groundY(x) - 7, bv: 0 });
  z.cool = 100000; // silence the regular cadence so only fire from behind is counted
  const shots = [];
  for (let i = 0; i < 260; i++) {
    stepWorld(w, { throttle: false, brake: false, handbrake: true });
    w.cargo.v = 0;
    w.cargo.exploded = false;
    for (const e of w.events) if (e.type === 'shot') shots.push({ frame: i, from: e.x });
  }
  return { shots, x, crews };
}

test('sitting still past a crew draws fire from the last one you passed', () => {
  const { shots, x, crews } = parkAt((z, c) => c[1].x + 40);
  assert.ok(shots.length >= 2, `shots: ${shots.length}`);
  assert.ok(shots[0].frame >= REAR_IDLE, 'a short pause is tolerated');
  for (const s of shots) {
    assert.ok(s.from < x, 'fired from behind');
    assert.equal(s.from, crews[1].x);
  }
});

test('there is no fire from behind before you have passed any crew', () => {
  assert.equal(
    parkAt((z, c) => (Math.min(c[0].x - 30, z.x0 + 20) > z.x0 ? Math.min(c[0].x - 30, z.x0 + 20) : z.x0 + 5)).shots
      .length,
    0,
  );
});

test('keeping moving never triggers the crew behind', () => {
  const w = createWorld(stage),
    z = w.hazards.ambushes[0];
  let rear = 0;
  for (let i = 0; i < 4000 && w.truck.x < z.x1; i++) {
    stepWorld(w, cruise(1.0)(w));
    w.cargo.v = 0;
    w.cargo.exploded = false;
    for (const e of w.events) if (e.type === 'shot' && e.x < w.truck.x - 20 && z.idle > REAR_IDLE) rear++;
    assert.ok(z.idle <= REAR_IDLE);
  }
  assert.equal(rear, 0);
});

test('rounds already in the air still fly and land after the truck leaves the ambush stretch', () => {
  const w = createWorld(stage),
    z = w.hazards.ambushes[0];
  for (let i = 0; i < 4000 && !w.hazards.shells.length; i++) stepWorld(w, cruise(1.0)(w));
  const shell = w.hazards.shells[0],
    t0 = shell.t;
  const x = z.x1 + 60; // jump well past the end of the stretch (and short of the next one)
  assert.ok(!w.hazards.ambushes.some((a) => x >= a.x0 && x <= a.x1));
  Object.assign(w.truck, { x, vx: 0 });
  for (const wh of [w.truck.rear, w.truck.front])
    Object.assign(wh, { y: w.groundY(x) - 5, vy: 0, b: w.groundY(x) - 7, bv: 0 });
  const landed = [];
  for (let i = 0; i < 20; i++) stepWorld(w, { throttle: false, brake: false, handbrake: true });
  assert.equal(shell.t, t0 + 20, 'the round keeps advancing');
  for (let i = 0; i < 120; i++) {
    stepWorld(w, { throttle: false, brake: false, handbrake: true });
    for (const e of w.events) if (e.type.startsWith('shell')) landed.push(e.type);
  }
  assert.deepEqual(landed, ['shellland']);
  assert.equal(w.hazards.shells.length, 0);
});
