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
  const { wasp, ox } = TRUCKS;
  assert.ok(wasp.MAXV > ox.MAXV && wasp.ACCEL > ox.ACCEL, 'wasp is faster and quicker off the line');
  assert.ok(ox.BRAKE > wasp.BRAKE && ox.HBRAKE > wasp.HBRAKE, 'ox stops shorter');
  assert.ok(ox.JOLT < wasp.JOLT, 'ox passes less of each bump to the cargo');
  STAGES.forEach((_, i) => { // same careful drive: the ox always ends with the calmer load
    assert.ok(run(i, careful, 'low', 'ox').peak < run(i, careful, 'low', 'wasp').peak, `stage ${i + 1}`);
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
  const w = createWorld(0), before = (x) => w.terrain.h(x);
  for (let i = 0; i < 3000 && w.status === 'run'; i++) stepWorld(w, reckless());
  assert.equal(w.status, 'exploded');
  const x = w.truck.x, [k] = w.hazards.craters;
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
