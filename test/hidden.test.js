// Hiding the tab pauses a run in progress; coming back leaves it paused until the player resumes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from './dom-stub.js';

const dom = install();
const { game } = await import('../src/main.js');
const { isMuted } = await import('../src/audio.js');

test('hiding the tab on the title screen changes nothing', () => {
  dom.frames(5);
  dom.hide(true);
  dom.hide(false);
  dom.frames(5);
  assert.equal(game.state, 'title');
});

test('hiding the tab mid-run pauses it, and it stays paused on return until Enter', () => {
  dom.tap('Enter');
  dom.frames(12);
  dom.tap('Enter'); // title -> truck select -> stage intro
  dom.frames(200);
  assert.equal(game.state, 'play');
  dom.key('keydown', 'ArrowRight');
  dom.frames(60);
  dom.key('keyup', 'ArrowRight');

  dom.hide(true);
  assert.equal(game.state, 'paused');
  const x = game.world.truck.x,
    timer = game.world.timer;
  dom.hide(false);
  dom.frames(120);
  assert.equal(game.state, 'paused');
  assert.equal(game.world.truck.x, x, 'the world is frozen while paused');
  assert.equal(game.world.timer, timer);
  assert.equal(isMuted(), false, "the player's own mute setting is untouched");

  dom.tap('Enter');
  assert.equal(game.state, 'play');
});

test('hiding the tab while already paused or on a dialog leaves that screen alone', () => {
  dom.tap('Escape');
  assert.equal(game.state, 'confirm');
  dom.hide(true);
  dom.hide(false);
  dom.frames(5);
  assert.equal(game.state, 'confirm');
});
