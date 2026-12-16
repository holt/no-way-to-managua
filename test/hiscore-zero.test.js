// A high score of zero saved under the current name is a real value, not a reason to fall back to the old name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from './dom-stub.js';

install();
const store = new Map([
  ['no-way-to-managua-hi', '0'],
  ['nitro-haul-hi', '500'],
]);
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
const { game } = await import('../src/main.js');

test('the old key is ignored once anything is stored under the new one', () => {
  assert.equal(game.hi, 0);
});
