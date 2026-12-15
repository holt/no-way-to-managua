// The high score is stored under the game's current name; one saved under its earlier name is still honoured.
import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from './dom-stub.js';

const dom = install();
const store = new Map([['nitro-haul-hi', '5']]); // a score saved before the rename
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
const { game } = await import('../src/main.js');

test('a high score saved under the old name is picked up', () => {
  assert.equal(game.hi, 5);
});

test('a new high score is saved under the new name', () => {
  dom.frames(5);
  dom.tap('Enter');
  dom.frames(12);
  dom.tap('Enter'); // title -> truck select -> stage intro
  dom.frames(200);
  assert.equal(game.state, 'play');
  game.world.truck.x = game.world.terrain.finishX + 5;
  dom.frames(5);
  assert.equal(game.state, 'clear');
  assert.ok(game.hi > 5);
  assert.equal(store.get('no-way-to-managua-hi'), String(game.hi));
  assert.equal(store.get('nitro-haul-hi'), '5', 'the old entry is left as it was');
});
