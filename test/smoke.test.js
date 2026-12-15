// Runs the real main.js against a stub DOM to catch runtime errors in the state machine,
// renderer and HUD across every stage and screen. It checks nothing about how things look.
import test from 'node:test';
import assert from 'node:assert/strict';

import { install } from './dom-stub.js';

const { frames, key, tap } = install();
const { game, startStage } = await import('../src/main.js');
const { STAGES } = await import('../src/stages.js');

test('title -> play -> pause -> explode -> game over -> title', () => {
  frames(120);
  assert.equal(game.state, 'title');
  assert.equal(game.practice, false);
  tap('Enter');
  assert.equal(game.state, 'select');
  assert.equal(game.truckId, 'revenant');
  tap('ArrowLeft');
  assert.equal(game.truckId, 'warlock');
  frames(12);
  tap('Enter');
  assert.equal(game.state, 'intro');
  assert.equal(game.world.truckId, 'warlock');
  assert.ok(game.world.truck.spec.MAXV > 2.4);
  frames(200);
  assert.equal(game.state, 'play');
  tap('Enter');
  assert.equal(game.state, 'paused');
  tap('Enter');
  assert.equal(game.state, 'play');
  key('keydown', 'ArrowRight');
  for (let life = 3; life >= 1; life--) {
    assert.equal(game.lives, life);
    for (let i = 0; i < 4000 && game.state !== 'boom'; i++) frames(1);
    assert.equal(game.state, 'boom');
    frames(140);
    if (life > 1) {
      frames(200);
      assert.equal(game.state, 'play');
    }
  }
  key('keyup', 'ArrowRight');
  assert.equal(game.state, 'gameover');
  assert.equal(
    game.world.status,
    'exploded',
    'the wreck stays gone on the game-over screen (the renderer hides the truck on this)',
  );
  frames(60);
  tap('Enter');
  assert.equal(game.state, 'title');
});

test('every stage renders, and the last one leads to the ending', () => {
  game.truckId = 'revenant'; // this test teleports the truck around; the gentler truck tolerates it
  for (let i = 0; i < STAGES.length; i++) {
    startStage(i);
    frames(200);
    assert.equal(game.state, 'play');
    tap('ArrowUp');
    tap('ArrowDown');
    tap('KeyM');
    tap('KeyM');
    key('keydown', 'ArrowRight');
    frames(90);
    key('keyup', 'ArrowRight');
    // Teleport along the road so every part of the stage gets drawn.
    for (let x = 100; x < game.world.terrain.finishX - 40; x += 120) {
      Object.assign(game.world.truck, { x, vx: 0 });
      for (const wh of [game.world.truck.rear, game.world.truck.front])
        Object.assign(wh, { y: game.world.groundY(x) - 5, vy: 0, b: game.world.groundY(x) - 7, bv: 0 });
      game.world.cargo.v = 0;
      frames(3);
      assert.equal(game.state, 'play', `stage ${i + 1} at x=${x}`);
    }
    game.world.truck.x = game.world.terrain.finishX + 5;
    frames(5);
    assert.equal(
      game.state,
      'clear',
      `stage ${i + 1}: ${game.world.status} x=${game.world.truck.x} ` +
        `finish=${game.world.terrain.finishX} vx=${game.world.truck.vx}`,
    );
  }
  frames(320);
  assert.equal(game.state, 'cutscene'); // the ending plays before the final score
  frames(70);
  tap('Enter');
  assert.equal(game.state, 'ending');
  assert.ok(game.score > 0);
  frames(60);
  tap('Enter');
  assert.equal(game.state, 'title');
});
