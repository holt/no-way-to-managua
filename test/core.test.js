import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNE } from '../src/config.js';
import { STAGES } from '../src/stages.js';
import { buildTerrain } from '../src/terrain.js';
import { createTruck, stepTruck } from '../src/truck.js';
import { createCargo, stepCargo } from '../src/cargo.js';
import { GLYPHS } from '../src/sprites.js';

const idle = { throttle: false, brake: false, handbrake: false };

test('terrain is deterministic and continuous for every stage and route', () => {
  for (const stage of STAGES) {
    for (const route of ['low', 'high']) {
      const a = buildTerrain(stage, route),
        b = buildTerrain(stage, route);
      assert.deepEqual(a.heights, b.heights);
      assert.ok(a.length > 1500, `${stage.name} is long enough`);
      for (let i = 1; i < a.length; i++) {
        assert.ok(Math.abs(a.heights[i] - a.heights[i - 1]) < 4, `${stage.name}/${route} step at ${i}`);
      }
    }
  }
});

test('fork routes share the road up to the fork and differ after it', () => {
  const stage = STAGES.find((s) => s.segments.some((g) => g.type === 'fork'));
  const low = buildTerrain(stage, 'low'),
    high = buildTerrain(stage, 'high');
  assert.equal(low.forkX, high.forkX);
  assert.deepEqual(low.heights.slice(0, low.forkX), high.heights.slice(0, high.forkX));
  assert.notEqual(low.length, high.length);
});

test('truck sits still on flat ground and feels no jolt', () => {
  const ground = () => 190,
    t = createTruck(100, ground);
  for (let i = 0; i < 120; i++) stepTruck(t, idle, ground);
  assert.ok(Math.abs(t.vx) < 1e-9);
  assert.ok(t.jolt < 0.01);
  assert.ok(Math.abs(t.rear.y - (190 - TUNE.R)) < 1e-6);
});

test('truck accelerates, tops out, and the handbrake stops it', () => {
  const ground = () => 190,
    t = createTruck(100, ground);
  for (let i = 0; i < 600; i++) stepTruck(t, { ...idle, throttle: true }, ground);
  assert.ok(t.vx > 2 && t.vx <= TUNE.MAXV);
  for (let i = 0; i < 60; i++) stepTruck(t, { ...idle, handbrake: true }, ground);
  assert.equal(t.vx, 0);
});

test('a drop jolts the truck far more than smooth road does', () => {
  const ledge = (x) => (x > 200 ? 200 : 190),
    t = createTruck(100, ledge);
  let peak = 0;
  for (let i = 0; i < 200; i++) {
    stepTruck(t, { ...idle, throttle: true }, ledge);
    peak = Math.max(peak, t.jolt);
  }
  assert.ok(peak > TUNE.SAFE * 3, `peak jolt ${peak}`);
});

test('cargo meter rises on jolts, bleeds off when calm, and detonates when full', () => {
  const c = createCargo();
  stepCargo(c, 0.5);
  const hit = c.v;
  assert.ok(hit > 0);
  for (let i = 0; i < 10; i++) stepCargo(c, 0);
  assert.ok(c.v < hit);
  assert.equal(c.exploded, false);
  for (let i = 0; i < 200 && !c.exploded; i++) stepCargo(c, 0.6);
  assert.equal(c.exploded, true);
  assert.equal(c.v, 100);
});

test('glyphs are 5x7', () => {
  for (const [ch, g] of Object.entries(GLYPHS)) {
    assert.equal(g.length, 7, ch);
    for (const row of g) assert.equal(row.length, 5, ch);
  }
});

test('handbrake at speed skids before it bites, and the revenant stops shorter than the warlock', async () => {
  const { TRUCKS } = await import('../src/config.js');
  const stop = (spec) => {
    const ground = () => 190,
      t = createTruck(100, ground, spec);
    t.vx = 2.0;
    const x0 = t.x;
    let skidFrames = 0,
      firstDrop = null;
    for (let i = 0; i < 200 && t.vx > 0; i++) {
      const before = t.vx;
      stepTruck(t, { ...idle, handbrake: true }, ground);
      if (firstDrop == null) firstDrop = before - t.vx;
      if (t.skid) skidFrames++;
    }
    assert.equal(t.skid, false, 'not skidding once stopped');
    return { dist: t.x - x0, skidFrames, firstDrop };
  };
  const revenant = stop(TRUCKS.revenant),
    warlock = stop(TRUCKS.warlock);
  assert.ok(
    revenant.skidFrames > 3 && warlock.skidFrames > revenant.skidFrames,
    `skid frames revenant ${revenant.skidFrames}, warlock ${warlock.skidFrames}`,
  );
  assert.ok(revenant.firstDrop < TRUCKS.revenant.HBRAKE, 'sliding slows the truck less than a gripping brake');
  assert.ok(
    revenant.dist < warlock.dist - 5,
    `stopping distance revenant ${revenant.dist.toFixed(1)}, warlock ${warlock.dist.toFixed(1)}`,
  );

  const slow = createTruck(100, () => 190, TRUCKS.revenant); // below the threshold there is no skid at all
  slow.vx = 1.0;
  stepTruck(slow, { ...idle, handbrake: true }, () => 190);
  assert.equal(slow.skid, false);
});

test('a sudden stop raises the nitro meter, more from higher speed, and not at all from a crawl', async () => {
  const { TRUCKS } = await import('../src/config.js');
  const cost = (spec, v0) => {
    const ground = () => 190,
      t = createTruck(100, ground, spec),
      c = createCargo();
    t.vx = v0;
    for (let i = 0; i < 200 && t.vx > 0; i++) stepCargo(c, stepTruck(t, { ...idle, handbrake: true }, ground));
    return c.peak;
  };
  const base = {};
  assert.equal(cost(base, 0.35), 0, 'a crawl stops for free');
  const slow = cost(base, 0.8),
    mid = cost(base, 1.4),
    fast = cost(base, 2.2);
  assert.ok(
    slow > 0 && mid > slow * 2 && fast > mid * 1.5,
    `meter cost: ${slow.toFixed(1)} / ${mid.toFixed(1)} / ${fast.toFixed(1)}`,
  );
  assert.ok(fast < 100, 'one emergency stop on its own never detonates the load');
  assert.ok(cost(TRUCKS.warlock, 2.0) > cost(TRUCKS.revenant, 2.0) * 1.5, 'the warlock pays more for the same stop');
});

test('reverse at speed costs more nitro than the handbrake; easing off costs nothing', async () => {
  const { TRUCKS } = await import('../src/config.js');
  const ground = () => 190;
  const cost = (spec, v0, input, frames = 400) => {
    const t = createTruck(100, ground, spec),
      c = createCargo();
    t.vx = v0;
    for (let i = 0; i < frames && t.vx > 0.05; i++) stepCargo(c, stepTruck(t, { ...idle, ...input }, ground));
    return { peak: c.peak, vx: t.vx };
  };
  for (const spec of [TRUCKS.warlock, TRUCKS.revenant]) {
    const hand = cost(spec, 1.8, { handbrake: true }).peak,
      rev = cost(spec, 1.8, { brake: true }).peak;
    assert.ok(hand > 0 && rev > hand * 1.2, `${spec.name}: handbrake ${hand.toFixed(1)}, reverse ${rev.toFixed(1)}`);
  }
  assert.equal(cost({}, 0.35, { brake: true }).peak, 0, 'reverse from a crawl is free');
  const coast = cost({}, 1.8, {}, 90);
  assert.equal(coast.peak, 0, 'lifting off never jolts the load');
  assert.ok(coast.vx < 0.5, `engine braking slows the truck: ${coast.vx.toFixed(2)} after 1.5s`);
});

test('holding reverse from a standstill still backs the truck up', () => {
  const ground = () => 190,
    t = createTruck(200, ground);
  for (let i = 0; i < 120; i++) stepTruck(t, { ...idle, brake: true }, ground);
  assert.ok(t.vx < -0.3 && t.x < 200);
});
