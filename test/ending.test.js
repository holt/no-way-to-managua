// The ending cut-scene: it follows the last stage, plays through to the final score, and can be skipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { install } from './dom-stub.js';

const dom = install({ search: '?ending' });
const { game } = await import('../src/main.js');
const { drawCutscene, CUTSCENE_FRAMES, CUES, BLAST, SHOT2, SHOT3, SHOT4, WHITEOUT } = await import(
  '../src/cutscene.js'
);
const { poseAt, joints, LOWER, DROP, DOWN, SAT, GROUND } = await import('../src/cutscene/figure.js');
const { sfx } = await import('../src/audio.js');

test('?ending starts the cut-scene directly, as a practice run', () => {
  dom.frames(1);
  assert.equal(game.state, 'cutscene');
  assert.equal(game.practice, true);
});

test('Enter cannot skip it in its first second, and can after that', () => {
  dom.frames(20);
  dom.tap('Enter');
  assert.equal(game.state, 'cutscene');
  dom.frames(60);
  dom.tap('Enter');
  assert.equal(game.state, 'ending');
  assert.equal(dom.storage.writes, 0, 'a practice run saves no score');
});

test('left alone, it plays for its full length and then shows the final score', () => {
  dom.frames(45);
  dom.tap('Enter'); // final score -> title
  assert.equal(game.state, 'title');
  game.state = 'cutscene';
  game.stateT = 0;
  dom.frames(CUTSCENE_FRAMES - 2);
  assert.equal(game.state, 'cutscene');
  dom.frames(4);
  assert.equal(game.state, 'ending');
  dom.frames(45);
  dom.tap('Enter');
  assert.equal(game.state, 'title');
});

test('the four shots come in order, and every sound cue falls inside the scene and names a real sound', () => {
  assert.ok(0 < BLAST && BLAST < SHOT2 && SHOT2 < SHOT3 && SHOT3 < SHOT4 && SHOT4 < CUTSCENE_FRAMES);
  assert.ok(
    SHOT4 + 200 < WHITEOUT && WHITEOUT + 60 < CUTSCENE_FRAMES,
    'the white-out comes late in the last shot, with time left to go dark',
  );
  assert.ok(CUES[BLAST], 'the blast is heard');
  for (const [frame, [name]] of Object.entries(CUES)) {
    assert.ok(Number(frame) > 0 && Number(frame) < CUTSCENE_FRAMES, `cue at ${frame}`);
    assert.equal(typeof sfx[name], 'function', name);
  }
});

test('every frame draws without error, including frames past the end', () => {
  for (let f = -5; f < CUTSCENE_FRAMES + 30; f++) drawCutscene(f);
});

test('he stands over the money, lifts his face, and ends up low on his knees with his head bowed', () => {
  const looking = poseAt(30),
    faceUp = poseAt(LOWER + 60),
    down = poseAt(DOWN + 50),
    sat = poseAt(SAT + 60);
  assert.ok(looking.nod > 0.4, 'head bowed over the money');
  assert.ok(joints(looking).hands[1][1] < looking.hip[1] - 10, 'the money is held up in front of him');
  assert.ok(faceUp.nod < 0, 'then the face comes up');
  assert.ok(joints(faceUp).hands[1][1] > faceUp.hip[1], 'and the hands come down');
  assert.deepEqual(poseAt(DROP - 1).feet, looking.feet, 'he never takes a step');
  assert.ok(down.hip[1] > looking.hip[1] + 15, 'kneeling is lower than standing');
  assert.ok(sat.hip[1] > down.hip[1] + 10, 'sitting back is lower still');
  assert.ok(
    sat.feet.every(([x]) => x > sat.hip[0]),
    'the feet are behind the hips',
  );
  assert.ok(sat.nod > 0.5, 'the head is bowed again');
  for (let t = 0; t < SHOT4 - SHOT3; t++) {
    const p = poseAt(t),
      j = joints(p);
    assert.ok(
      p.feet.every(([, y]) => y <= GROUND + 0.01),
      `no foot goes through the ground at ${t}`,
    );
    assert.ok(
      j.knees.every(([, y]) => y <= GROUND + 0.5),
      `no knee goes through the ground at ${t}`,
    );
    assert.ok(
      [...p.hip, p.lean, p.nod, ...p.arms.flat(), ...j.head, ...j.hands.flat()].every(Number.isFinite),
      `pose at ${t}`,
    );
  }
});
