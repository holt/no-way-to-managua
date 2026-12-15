// Stage tuning is local: every segment has a random sequence of its own, so changing one stretch of road
// never reshuffles another.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../src/stages.js';
import { buildTerrain } from '../src/terrain.js';

const usesChance = (s) =>
  ['rough', 'potholes', 'logs', 'pipes', 'rockfall', 'mud', 'bridge', 'ambush'].includes(s.type) ||
  (s.type === 'hill' && s.amp > 0);
const flatten = (stage) => stage.segments.flatMap((s) => (s.type === 'fork' ? [...s.high, ...s.low] : [s]));
const heights = (t, from = 0, to = t.length) => Array.from(t.heights.slice(from, to));
const withSegments = (stage, segments) => ({ ...stage, segments });
const firstPlain = (stage, pred) => stage.segments.findIndex((s) => s.type !== 'fork' && pred(s));

test('every segment in the game that involves chance has a seed of its own', () => {
  STAGES.forEach((stage) =>
    flatten(stage)
      .filter(usesChance)
      .forEach((s) => {
        assert.ok(Number.isInteger(s.seed), `${stage.name}: ${s.type}(${s.len}) has no seed`);
      }),
  );
});

for (const stage of STAGES) {
  const base = buildTerrain(stage);

  test(`${stage.name}: adding a stretch early on moves the rest of the road along but does not change it`, () => {
    const extra = { type: 'rough', len: 100, amp: 3 };
    const t = buildTerrain(withSegments(stage, [stage.segments[0], extra, ...stage.segments.slice(1)]));
    const at = stage.segments[0].len;
    assert.equal(t.length, base.length + 100);
    assert.deepEqual(heights(t, at + 100), heights(base, at));
    assert.deepEqual(
      t.hazards,
      base.hazards.map((h) => (h.x != null ? { ...h, x: h.x + 100 } : { ...h, x0: h.x0 + 100, x1: h.x1 + 100 })),
    );
  });

  test(`${stage.name}: taking a stretch out leaves the road after it as it was`, () => {
    const i = firstPlain(stage, (s) => usesChance(s) && s.type !== 'hill');
    const gone = stage.segments[i],
      before = stage.segments.slice(0, i).reduce((n, s) => n + s.len, 0);
    const t = buildTerrain(
      withSegments(
        stage,
        stage.segments.filter((s) => s !== gone),
      ),
    );
    assert.deepEqual(heights(t, before), heights(base, before + gone.len));
  });

  test(`${stage.name}: reseeding or retuning one stretch changes that stretch and nothing else`, () => {
    const i = firstPlain(stage, (s) => usesChance(s) && s.type !== 'hill');
    const seg = stage.segments[i],
      x0 = stage.segments.slice(0, i).reduce((n, s) => n + s.len, 0),
      x1 = x0 + seg.len;
    for (const changed of [
      { ...seg, seed: seg.seed + 1 },
      { ...seg, ...(seg.amp ? { amp: seg.amp * 2 } : seg.depth ? { depth: seg.depth * 2 } : { seed: 7 }) },
    ]) {
      const t = buildTerrain(
        withSegments(
          stage,
          stage.segments.map((s) => (s === seg ? changed : s)),
        ),
      );
      assert.deepEqual(heights(t, 0, x0), heights(base, 0, x0));
      assert.deepEqual(heights(t, x1), heights(base, x1));
    }
    const reseeded = buildTerrain(
      withSegments(
        stage,
        stage.segments.map((s) => (s === seg ? { ...seg, seed: seg.seed + 1 } : s)),
      ),
    );
    assert.ok(
      JSON.stringify([heights(reseeded, x0, x1), reseeded.hazards, reseeded.decos]) !==
        JSON.stringify([heights(base, x0, x1), base.hazards, base.decos]),
      'a new seed does reshuffle its own stretch',
    );
  });
}

test('after the fork, both routes come back to exactly the same road', () => {
  const stage = STAGES.find((s) => s.segments.some((g) => g.type === 'fork'));
  const fork = stage.segments.findIndex((g) => g.type === 'fork');
  const tail = stage.segments.slice(fork + 1).reduce((n, s) => n + s.len, 0);
  const low = buildTerrain(stage, 'low'),
    high = buildTerrain(stage, 'high');
  assert.ok(tail > 500);
  assert.deepEqual(heights(high, high.length - tail), heights(low, low.length - tail));
});

test('a segment with no seed gets one from its own settings: repeatable, and different for identical twins', () => {
  const twin = () => ({ type: 'rough', len: 120, amp: 3 });
  const stage = { seed: 5, segments: [{ type: 'flat', len: 40 }, twin(), twin()] };
  const a = buildTerrain(stage),
    b = buildTerrain(stage);
  assert.deepEqual(heights(a), heights(b));
  assert.notDeepEqual(heights(a, 40, 160), heights(a, 160, 280));
  const moved = buildTerrain({
    seed: 5,
    segments: [{ type: 'flat', len: 40 }, { type: 'flat', len: 60 }, twin(), twin()],
  }); // a neighbour changes; they do not
  assert.deepEqual(heights(moved, 100), heights(a, 40));
});
