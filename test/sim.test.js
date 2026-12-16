// Headless playthroughs: every stage must be beatable by a careful driver inside the time limit,
// and flooring it must blow the truck up, so the volatility meter always matters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../src/stages.js';
import { TRUCKS, TRUCK_IDS } from '../src/config.js';
import { createWorld, setRoute, stepWorld } from '../src/world.js';
import { run, careful, reckless } from './drivers.js';

for (const truck of TRUCK_IDS) {
  STAGES.forEach((stage, i) => {
    const routes = stage.segments.some((s) => s.type === 'fork') ? ['low', 'high'] : ['low'];
    for (const route of routes) {
      test(`${truck}: stage ${i + 1} ${stage.name} (${route}): careful driver clears with time to spare`, () => {
        const r = run(i, careful, route, truck);
        assert.equal(r.status, 'clear', JSON.stringify(r));
        assert.ok(r.seconds < stage.time * 0.9, `took ${r.seconds}s of ${stage.time}s`);
        assert.ok(r.peak < 70, `peak volatility ${r.peak}`);
      });
    }
    test(`${truck}: stage ${i + 1} ${stage.name}: flooring it explodes`, () => {
      assert.equal(run(i, reckless, 'low', truck).status, 'exploded');
    });
  });
}

test('the two trucks trade speed for a gentler ride', () => {
  const { warlock, revenant } = TRUCKS;
  assert.ok(
    warlock.MAXV > revenant.MAXV && warlock.ACCEL > revenant.ACCEL,
    'warlock is faster and quicker off the line',
  );
  assert.ok(revenant.BRAKE > warlock.BRAKE && revenant.HBRAKE > warlock.HBRAKE, 'revenant stops shorter');
  assert.ok(revenant.JOLT < warlock.JOLT, 'revenant passes less of each bump to the cargo');
  STAGES.forEach((stage, i) => {
    // same careful drive: the revenant always ends with the calmer load
    // ...except under mortar fire, where the meter is driven by how near the rounds land, not by the suspension
    if (stage.segments.some((g) => g.type === 'ambush')) return;
    assert.ok(run(i, careful, 'low', 'revenant').peak < run(i, careful, 'low', 'warlock').peak, `stage ${i + 1}`);
  });
});

test('sitting still runs out the clock', () => {
  const r = run(0, () => ({ throttle: false, brake: false, handbrake: true }));
  assert.equal(r.status, 'timeout');
});

test('route can be switched before the fork but not after', () => {
  const i = STAGES.findIndex((s) => s.segments.some((g) => g.type === 'fork'));
  const w = createWorld(i);
  assert.equal(setRoute(w, 'high'), true);
  assert.equal(w.route, 'high');
  w.truck.x = w.terrain.forkX + 10;
  assert.equal(setRoute(w, 'low'), false);
  assert.equal(w.route, 'high');
});

test('an explosion blows a crater in the road where the truck was', () => {
  const w = createWorld(0),
    before = (x) => w.terrain.h(x);
  for (let i = 0; i < 3000 && w.status === 'run'; i++) stepWorld(w, reckless());
  assert.equal(w.status, 'exploded');
  const x = w.truck.x,
    [k] = w.hazards.craters;
  assert.equal(w.hazards.craters.length, 1);
  assert.equal(k.x, x);
  assert.ok(w.groundY(x) - before(x) > 8, 'deepest under the truck');
  assert.ok(w.groundY(x + k.r * 0.6) - before(x + k.r * 0.6) > 2, 'bowl-shaped');
  assert.ok(w.groundY(x + k.r * 0.6) < w.groundY(x));
  assert.ok(w.groundY(x + k.r * 1.15) < before(x + k.r * 1.15), 'raised lip');
  assert.equal(w.groundY(x + k.r * 2), before(x + k.r * 2), 'untouched beyond it');
  for (let i = 0; i < 50; i++) stepWorld(w, reckless());
  assert.equal(w.hazards.craters.length, 1, 'only one crater per explosion');
});

test('a gust on the bridge punishes speed and spares a crawl', () => {
  const ride = (truckId, v) => {
    const w = createWorld(2, 'low', truckId);
    const b = w.terrain.zones.filter((z) => z.type === 'bridge')[1];
    w.hazards.weak.length = 0; // this test is about the wind alone
    w.truck.x = (b.x0 + b.x1) / 2 - 100;
    w.t = 200; // near mid-span, a second before a gust
    // settle onto the sagging deck
    for (let i = 0; i < 60; i++) stepWorld(w, { throttle: false, brake: false, handbrake: true });
    w.cargo.v = w.cargo.peak = 0;
    for (let i = 0; i < 150 && w.status === 'run'; i++) {
      w.truck.vx = v;
      stepWorld(w, { throttle: false, brake: false, handbrake: false });
    }
    return w.cargo.peak;
  };
  for (const id of ['revenant', 'warlock']) {
    assert.ok(ride(id, 0.25) < 20, `${id} crawling stays calm`);
    assert.ok(ride(id, 1) > 50, `${id} at a normal pace takes a heavy hit`);
    assert.equal(ride(id, 2.2), 100, `${id} flat out blows up`);
  }
  assert.ok(ride('warlock', 0.6) > ride('revenant', 0.6), 'the warlock feels it more');
});

test('a weak plank breaks under a slow wheel and holds under a brisk one', () => {
  const cross = (v) => {
    const w = createWorld(2, 'low', 'revenant');
    const k = w.hazards.weak[0];
    w.truck.x = k.x - 40;
    for (let i = 0; i < 600 && w.truck.x < k.x + 40; i++) {
      w.t = 0; // hold the wind off
      w.truck.vx = v;
      stepWorld(w, { throttle: false, brake: false, handbrake: false });
    }
    return k.broken;
  };
  for (const v of [0.1, 0.4, 0.7]) assert.equal(cross(v), true, `breaks at ${v}`);
  for (const v of [0.95, 1.2, 2]) assert.equal(cross(v), false, `holds at ${v}`);
});

test('no bridge gap sits where an axle would hit it while the other is on a weak plank', () => {
  const w = createWorld(2);
  const bridges = w.terrain.zones.filter((z) => z.type === 'bridge');
  const planks = w.hazards.weak.map((k) => k.x + k.w / 2);
  assert.ok(planks.length >= 8, 'the bridges still have their weak planks');
  for (const b of bridges) {
    assert.ok(b.gaps.length >= 3, `bridge at ${b.x0} keeps its gaps (${b.gaps.length})`);
    for (const g of b.gaps) for (const p of planks) assert.ok(Math.abs(g - p) >= 44, `gap ${g} crowds plank ${p}`);
  }
});

test('a route chosen at the fork plays out exactly as if the stage had started on it', () => {
  const i = STAGES.findIndex((s) => s.segments.some((g) => g.type === 'fork'));
  const switched = createWorld(i, 'low'),
    direct = createWorld(i, 'high');
  for (let k = 0; k < 7; k++) switched.rng(); // chance already drawn on before the choice is made
  assert.equal(setRoute(switched, 'high'), true);
  assert.deepEqual(
    Array.from({ length: 5 }, () => switched.rng()),
    Array.from({ length: 5 }, () => direct.rng()),
  );
  assert.deepEqual(switched.terrain.heights, direct.terrain.heights);
});
