// How large the game is shown: crisp whole-number scales on ordinary screens, and filling the screen on phones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from './dom-stub.js';

install();
const { chooseScale } = await import('../src/main.js');

test('an ordinary screen gets the largest whole-number scale that fits', () => {
  assert.deepEqual(chooseScale(1000, 700, 1), [2, true]);
  assert.deepEqual(chooseScale(1920, 1080, 1), [4, true]);
  assert.deepEqual(chooseScale(959, 2000, 1), [1, true]);
});

test('a window smaller than the game shrinks it to fit', () => {
  const [s, crisp] = chooseScale(390, 844, 3);
  assert.equal(s, 390 / 480);
  assert.equal(crisp, false);
});

test('a dense screen may use in-between sizes that still land on whole screen pixels', () => {
  // 1200 wide at 2x: 2.5 game scale is exactly 5 screen pixels per game pixel
  assert.deepEqual(chooseScale(1200, 2000, 2), [2.5, true]);
  const [s] = chooseScale(1250, 2000, 2); // 2.604 would fill; 2.5 is crisp and within a few percent
  assert.equal(s, 2.5);
});

test('a phone held sideways fills the screen rather than sitting small in the middle of it', () => {
  for (const [w, h, dpr] of [
    [915, 412, 2.625],
    [844, 390, 3],
    [800, 360, 3],
    [732, 412, 3.5],
    [640, 360, 2],
  ]) {
    const [s] = chooseScale(w, h, dpr),
      fill = Math.min(w / 480, h / 270);
    assert.ok(s >= fill * 0.92, `${w}x${h} @${dpr}: shown at ${s.toFixed(2)} of a possible ${fill.toFixed(2)}`);
    assert.ok(s <= fill + 1e-9, 'and never larger than the screen');
  }
});
