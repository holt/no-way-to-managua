// Escape quits to the title screen, but only after a confirmation dialog.
import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from './dom-stub.js';

const dom = install();
const { game } = await import('../src/main.js');

function startRun() {
  dom.tap('Enter');
  dom.frames(12);
  dom.tap('Enter'); // title -> truck select -> stage intro
  dom.frames(200);
  assert.equal(game.state, 'play');
}

test('escape during play asks first, and escape again resumes exactly where you were', () => {
  dom.frames(5);
  startRun();
  dom.key('keydown', 'ArrowRight');
  dom.frames(60);
  dom.key('keyup', 'ArrowRight');
  dom.tap('Escape');
  assert.equal(game.state, 'confirm');
  const x = game.world.truck.x,
    timer = game.world.timer;
  dom.frames(120);
  assert.equal(game.world.truck.x, x, 'the world is frozen behind the dialog');
  assert.equal(game.world.timer, timer);
  dom.tap('Escape');
  assert.equal(game.state, 'play');
  assert.equal(game.stage, 0);
});

test('confirming with enter abandons the run and returns to the title', () => {
  dom.tap('Escape');
  assert.equal(game.state, 'confirm');
  dom.frames(12);
  dom.tap('Enter');
  assert.equal(game.state, 'title');
});

test('the pause screen offers quit, with the same warning, and declining returns to pause', () => {
  startRun();
  dom.tap('Enter');
  assert.equal(game.state, 'paused');
  dom.tap('Escape');
  assert.equal(game.state, 'confirm');
  dom.tap('Escape');
  assert.equal(game.state, 'paused');
  dom.tap('Escape');
  dom.frames(12);
  dom.tap('Enter');
  assert.equal(game.state, 'title');
});

test('escape backs out of truck selection, and a fresh run starts clean afterwards', () => {
  dom.tap('Enter');
  assert.equal(game.state, 'select');
  dom.tap('Escape');
  assert.equal(game.state, 'title');
  startRun();
  assert.equal(game.lives, 3);
  assert.equal(game.score, 0);
  assert.equal(game.world.truck.x < 80, true);
});

test('dust and smoke hang still while paused or while the quit dialog is up, and move again after', () => {
  startRun();
  dom.key('keydown', 'ArrowRight');
  dom.frames(90);
  dom.key('keyup', 'ArrowRight');
  assert.ok(game.particles.length > 0, 'driving has thrown up some particles');
  const snapshot = () => JSON.stringify(game.particles.map((p) => [p.x, p.y, p.life]));
  dom.tap('Enter');
  assert.equal(game.state, 'paused');
  const paused = snapshot();
  dom.frames(60);
  assert.equal(snapshot(), paused, 'nothing moved or faded while paused');
  dom.tap('Escape');
  assert.equal(game.state, 'confirm');
  dom.frames(60);
  assert.equal(snapshot(), paused, 'nor behind the quit dialog');
  dom.tap('Escape');
  dom.tap('Enter');
  assert.equal(game.state, 'play');
  dom.frames(10);
  assert.notEqual(snapshot(), paused, 'they move again once play resumes');
});
