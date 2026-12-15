// Stage 1 opens in the town of Porvenir: an easy street to learn the truck on before the road turns bad.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../src/stages.js';
import { TRUCK_IDS } from '../src/config.js';
import { buildTerrain } from '../src/terrain.js';
import { createWorld, stepWorld } from '../src/world.js';
import { reckless } from './drivers.js';

const ter = buildTerrain(STAGES[0]);
const town = ter.zones.find((z) => z.type === 'town');

test('the first stage, and only the first, starts in town', () => {
  assert.ok(town && town.x0 === 0 && town.x1 > 400);
  STAGES.slice(1).forEach((s) =>
    assert.equal(
      buildTerrain(s).zones.some((z) => z.type === 'town'),
      false,
      s.name,
    ),
  );
});

test('the town has its name on a sign, buildings along the street and people out to watch', () => {
  const inTown = ter.decos.filter((d) => d.x < town.x1);
  assert.equal(inTown.find((d) => d.type === 'townsign').label, 'PORVENIR');
  const out = inTown.find((d) => d.type === 'milesign');
  assert.deepEqual([out.label, out.miles], ['POZA RICA', 218]);
  assert.ok(
    out.x > town.x1 - 40 && inTown.every((d) => d.type !== 'building' || d.x < out.x - 20),
    'last thing on the way out',
  );
  assert.ok(inTown.filter((d) => d.type === 'building').length >= 8);
  assert.ok(inTown.filter((d) => d.type === 'folk').length >= 5);
  assert.ok(
    ter.decos
      .filter((d) => ['building', 'folk', 'townsign', 'milesign', 'pole'].includes(d.type))
      .every((d) => d.x < town.x1),
    'nothing of the town spills past its edge',
  );
});

test('the street is clear: no mud, no hazards, and nothing steeper than a shallow rut', () => {
  assert.equal(
    ter.zones.some((z) => z.type !== 'town' && z.x0 < town.x1),
    false,
  );
  assert.equal(
    ter.hazards.some((h) => (h.x ?? h.x0) < town.x1),
    false,
  );
  let deepest = 0;
  for (let x = 0; x < town.x1; x++) deepest = Math.max(deepest, ter.h(x) - ter.h(0));
  assert.ok(deepest > 1 && deepest <= 2, `deepest rut ${deepest}`); // enough to feel, not enough to hurt
});

for (const truck of TRUCK_IDS) {
  test(`${truck}: flooring it the whole way through town moves the meter but is nowhere near blowing the load`, () => {
    const w = createWorld(0, 'low', truck);
    let peak = 0;
    while (w.status === 'run' && w.truck.x < town.x1) {
      stepWorld(w, reckless());
      peak = Math.max(peak, w.cargo.v);
    }
    assert.equal(w.status, 'run');
    assert.ok(peak > 2 && peak < 30, `peak ${peak}`);
  });
}

test("building the town uses none of the stage's random sequence, so the road beyond it is unaffected", () => {
  // Swap the town for a plain stretch of the same length: everything after it must come out identical.
  const plain = buildTerrain({
    ...STAGES[0],
    segments: [{ type: 'flat', len: town.x1 }, ...STAGES[0].segments.slice(1)],
  });
  assert.equal(plain.length, ter.length);
  assert.deepEqual(Array.from(plain.heights.slice(town.x1)), Array.from(ter.heights.slice(town.x1)));
  assert.deepEqual(plain.hazards, ter.hazards);
});
