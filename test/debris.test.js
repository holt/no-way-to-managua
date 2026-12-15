// Night Fields: burning wreckage falls on the road and kills outright if it lands on the truck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../src/stages.js';
import { createWorld, stepWorld } from '../src/world.js';
import { DEBRIS_TIME, DEBRIS_HIT } from '../src/hazards.js';

const stage = STAGES.findIndex((s) => s.debris);
const idle = { throttle: false, brake: false, handbrake: true };
const drop = (w, tx) => w.hazards.debris.push({ tx, x0: tx + 80, t: 0, T: DEBRIS_TIME, seed: 1 });
const quiet = (w) => {
  w.hazards.debrisCool = 1e9;
  return w;
}; // only the pieces the test drops

test('the last stage, and only the last, rains wreckage', () => {
  assert.equal(stage, STAGES.length - 1);
  assert.equal(STAGES.filter((s) => s.debris).length, 1);
});

test('a piece that lands on the truck destroys it; one that lands well clear does nothing', () => {
  const hit = quiet(createWorld(stage));
  drop(hit, hit.truck.x + DEBRIS_HIT - 3);
  for (let i = 0; i < DEBRIS_TIME + 5; i++) stepWorld(hit, idle);
  assert.equal(hit.status, 'exploded');

  const miss = quiet(createWorld(stage));
  drop(miss, miss.truck.x + 80);
  const seen = [];
  for (let i = 0; i < DEBRIS_TIME + 5; i++) {
    stepWorld(miss, idle);
    seen.push(...miss.events.map((e) => e.type));
  }
  assert.equal(miss.status, 'run');
  assert.ok(seen.includes('debrisland'));
  assert.ok(miss.cargo.peak < 5, `meter ${miss.cargo.peak}`);
  assert.equal(miss.hazards.fires.length, 1, 'it burns where it fell');
});

test('every piece is in the air long enough to react to, and none falls before the truck sets off', () => {
  assert.ok(DEBRIS_TIME >= 100, 'at least 1.7 seconds of warning');
  const w = createWorld(stage);
  for (let i = 0; i < 600; i++) stepWorld(w, idle); // parked at the start line
  assert.equal(w.hazards.debris.length + w.hazards.fires.length, 0);
});

test('holding a steady brisk pace does not get through, and the rain is set to thicken toward the well', () => {
  const w = createWorld(stage);
  w.timer = 1e9;
  for (let i = 0; i < 20000 && w.status === 'run'; i++)
    stepWorld(w, { throttle: w.truck.vx < 1, brake: false, handbrake: false });
  assert.equal(w.status, 'exploded');
  const { slow, fast } = STAGES[stage].debris;
  assert.ok(fast < slow * 0.7, `a piece every ${slow} steps at first, every ${fast} by the well`);
});
