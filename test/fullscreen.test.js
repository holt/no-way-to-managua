// F and the on-screen FULL button toggle fullscreen, without disturbing the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from './dom-stub.js';

const dom = install({ touchKeys: ['throttle', 'fullscreen'] });
const { game } = await import('../src/main.js');

test('F enters fullscreen and F again leaves it', () => {
  dom.frames(5);
  assert.equal(document.fullscreenElement, null);
  dom.tap('KeyF');
  assert.equal(document.fullscreenElement, document.documentElement);
  dom.tap('KeyF');
  assert.equal(document.fullscreenElement, null);
  assert.equal(game.state, 'title', 'the game itself is undisturbed');
});

test('holding F does not flicker in and out', () => {
  const hold = { code: 'KeyF', repeat: true, preventDefault() {} };
  dom.tap('KeyF');
  for (let i = 0; i < 5; i++) dom.event('keydown', hold);
  assert.equal(document.fullscreenElement, document.documentElement);
  dom.tap('KeyF');
});

test('the FULL touch button toggles on click, not on touch-down', () => {
  dom.touch('fullscreen', 'click');
  assert.equal(document.fullscreenElement, document.documentElement);
  dom.touch('fullscreen', 'click');
  assert.equal(document.fullscreenElement, null);
});
