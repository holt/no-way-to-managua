// A ?stage= value that is not a whole stage number is ignored, not a crash.
import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from './dom-stub.js';

const dom = install({ search: '?stage=2.5' });
const { game } = await import('../src/main.js');

test('?stage=2.5 leaves the game on the title screen', () => {
  dom.frames(5);
  assert.equal(game.state, 'title');
  assert.equal(game.practice, false);
});
