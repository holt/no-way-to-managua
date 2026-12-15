// ?stage=N practice shortcut, touch buttons, mute, and when the high score is (and isn't) saved.
// Runs in its own process, so it gets its own stub DOM with a different URL.
import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from './dom-stub.js';

const dom = install({ search: '?stage=3', touchKeys: ['throttle', 'brake', 'handbrake', 'start', 'up', 'down', 'mute'] });
const { game } = await import('../src/main.js');
const { isMuted } = await import('../src/audio.js');
const { LIVES } = await import('../src/config.js');

const finish = () => { game.world.truck.x = game.world.terrain.finishX + 5; dom.frames(5); };

test('?stage=3 starts stage 3 as a practice run with a full set of trucks', () => {
  dom.frames(1);
  assert.equal(game.stage, 2);
  assert.equal(game.practice, true);
  assert.equal(game.lives, LIVES);
  assert.equal(game.score, 0);
  assert.equal(game.state, 'intro');
});

test('an early press cannot skip the stage hints, a later one can', () => {
  dom.frames(25);
  dom.tap('Enter');
  assert.equal(game.state, 'intro');
  dom.frames(40);
  dom.tap('Enter');
  assert.equal(game.state, 'play');
});

test('touch buttons drive the truck', () => {
  const x0 = game.world.truck.x;
  dom.touch('throttle', 'pointerdown');
  dom.frames(60);
  dom.touch('throttle', 'pointerup');
  assert.ok(game.world.truck.x > x0 + 5, `moved from ${x0} to ${game.world.truck.x}`);
  dom.touch('handbrake', 'pointerdown');
  dom.frames(60);
  dom.touch('handbrake', 'pointerup');
  assert.equal(game.world.truck.vx, 0);
});

test('mute survives pausing, clearing a stage and starting the next', () => {
  assert.equal(isMuted(), false);
  dom.tap('KeyM');
  assert.equal(isMuted(), true);
  dom.tap('Enter');
  assert.equal(game.state, 'paused');
  dom.tap('Enter');
  finish();
  assert.equal(game.state, 'clear');
  dom.frames(320);
  assert.equal(game.stage, 3);
  assert.equal(isMuted(), true);
  dom.tap('KeyM');
  assert.equal(isMuted(), false);
});

test('the MUTE touch button toggles mute, once per tap however long it is held', () => {
  assert.equal(isMuted(), false);
  dom.touch('mute', 'pointerdown'); dom.frames(30); dom.touch('mute', 'pointerup');
  assert.equal(isMuted(), true);
  assert.equal(dom.button('mute').attrs['aria-pressed'], 'true', 'the button shows it is on');
  assert.equal(dom.button('throttle').attrs['aria-pressed'], undefined, 'and only that button');
  dom.touch('mute', 'pointerdown'); dom.frames(2); dom.touch('mute', 'pointerup');
  assert.equal(isMuted(), false);
  assert.equal(dom.button('mute').attrs['aria-pressed'], 'false');
});

test('a practice run scores on screen but never saves a high score', () => {
  assert.ok(game.score > 0);
  assert.equal(game.hi, 0);
  assert.equal(dom.storage.writes, 0);
});

test('a real run saves the high score as soon as a stage is cleared', () => {
  dom.frames(200);                       // stage 4 intro -> play
  game.world.truck.x = 0; game.world.cargo.v = 100; game.world.cargo.exploded = true;
  for (let life = LIVES; life >= 1; life--) { // burn the practice trucks to get back to the title
    game.world.cargo.exploded = true;
    dom.frames(140);
    if (life > 1) dom.frames(200);
  }
  assert.equal(game.state, 'gameover');
  assert.equal(dom.storage.writes, 0);
  dom.frames(60); dom.tap('Enter');
  assert.equal(game.state, 'title');
  dom.tap('Enter');
  assert.equal(game.state, 'select');
  dom.frames(12); dom.tap('Enter');
  assert.equal(game.practice, false);
  dom.frames(200);
  assert.equal(game.state, 'play');
  finish();
  assert.equal(game.state, 'clear');
  assert.ok(game.hi > 0);
  assert.equal(Number(dom.storage.value), game.hi);
});

test('retrying a stage keeps the fork road you chose; a new stage starts on the default', async () => {
  const { startStage } = await import('../src/main.js');
  const { STAGES } = await import('../src/stages.js');
  const { setRoute } = await import('../src/world.js');
  const forked = STAGES.findIndex((s) => s.segments.some((g) => g.type === 'fork'));
  startStage(forked);
  assert.equal(game.world.route, 'low');
  assert.equal(setRoute(game.world, 'high'), true);
  startStage(forked);                      // what happens after losing a truck
  assert.equal(game.world.route, 'high');
  startStage(forked + 1);
  assert.equal(game.world.route, 'low');
  startStage(forked);                      // arriving fresh from another stage
  assert.equal(game.world.route, 'low');
});
