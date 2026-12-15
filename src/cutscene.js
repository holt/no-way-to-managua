// The ending: four shots, drawn as flat hard-edged polygons in a handful of colours.
//   1. The well. The fire stands over the derrick; the blast snuffs it and leaves a column of smoke.
//   2. Close on the driver's hands, and what the run paid.
//   3. He stands with it at first light, lifts his face, and his knees give. He ends up sitting in the mud.
//   4. Close on the hand in the mud: some of the pay scattered, one note taken by the wind as the sun comes up.
//      As it rises the whole picture burns out to white, and then goes to black.
// Everything here is a pure function of the frame number, so the scene can be drawn at any moment.

import { W, H, PAL as C } from './config.js';
import { R, ctx } from './render/canvas.js';
import { hash } from './art.js';
import { BAR, INK, lens, poly, bar, disc, mix, ease, sky, mesas, derrick, flame, smoke } from './cutscene/shapes.js';
import { GROUND, figure, joints, poseAt, heldNotes, DOWN, SAT, LET_GO, NOTE, note } from './cutscene/figure.js';

export const BLAST = 150; // frame the charge goes off
export const SHOT2 = 330; // the hands
export const SHOT3 = 510; // the fall
export const SHOT4 = 1050; // the mud
export const WHITEOUT = SHOT4 + 345; // the sunrise has filled the frame with light
export const CUTSCENE_FRAMES = SHOT4 + 450; // 25 seconds

// Sounds, by frame: the blast, the knees hitting the mud, the body settling.
export const CUES = {
  [BLAST]: ['explode'],
  [SHOT3 + DOWN]: ['thud', 0.6],
  [SHOT3 + SAT - 12]: ['thud', 0.2],
};

// Draw a dark shape with a lit edge: first shifted a little toward the light in `rim`, then in black over it.
function lit(rim, dx, dy, draw) {
  draw(rim, dx, dy);
  draw(INK, 0, 0);
}

function truckShape(x, y, c) {
  poly(
    [
      x,
      y - 8,
      x,
      y - 22,
      x + 40,
      y - 22,
      x + 40,
      y - 34,
      x + 56,
      y - 34,
      x + 62,
      y - 22,
      x + 74,
      y - 20,
      x + 76,
      y - 8,
    ],
    c,
  );
  for (const k of [0, 13, 26]) poly([x + 2 + k, y - 22, x + 2 + k, y - 31, x + 12 + k, y - 31, x + 12 + k, y - 22], c);
  disc(x + 15, y - 6, 8, c);
  disc(x + 61, y - 6, 8, c);
}

function shotWell(f) {
  const lit = f < BLAST,
    since = f - BLAST,
    wx = 338,
    gy = 190,
    dawn = ease((f - 230) / 100);
  sky(
    lit
      ? [
          [BAR, C.u1],
          [84, C.p1],
          [128, C.p2],
          [172, C.r1],
        ]
      : [
          [BAR, C.u1],
          [70, C.u2],
          [124, C.u3],
          [mix(190, 166, dawn), C.p3],
        ],
    182,
  );
  for (let i = 0; i < 26; i++) R(hash(i * 3.7) * W, BAR + 4 + hash(i * 9.1) * 90, 1, 1, i % 5 ? C.u4 : C.u7);
  if (lit) {
    // the glow the fire throws on the air around it
    const g = 1 + 0.05 * hash(f >> 2);
    poly([wx, 22, wx + 118 * g, 116, wx + 74, 186, wx - 74, 186, wx - 118 * g, 116], C.p3);
    poly([wx, 34, wx + 82 * g, 120, wx + 50, 186, wx - 50, 186, wx - 82 * g, 120], C.mag);
  }
  mesas(lit ? C.p1 : C.u1, 186);
  poly([0, 182, W, 176, W, H, 0, H], lit ? C.b1 : C.u1);
  if (lit) {
    // firelight lying across the ground toward us
    poly([wx - 16, gy, wx + 16, gy, wx + 170, H - BAR, wx - 210, H - BAR], C.r1);
    poly([wx - 8, gy, wx + 8, gy, wx + 60, H - BAR, wx - 80, H - BAR], C.r2);
    const breathe = 1 + 0.06 * Math.sin(f * 0.11);
    flame(wx, gy, 54, 172 * breathe, f, 1, C.red);
    flame(wx - 2, gy, 40, 142 * breathe, f, 2, C.orange);
    flame(wx + 1, gy, 26, 108 * breathe, f, 3, C.yellow);
    flame(wx, gy, 13, 66 * breathe, f, 4, C.pale);
    for (const [dx, s] of [
      [-78, 5],
      [70, 6],
      [104, 7],
    ])
      flame(wx + dx, gy + 3, 7, 16 + 8 * hash(s + (f >> 3)), f, s, C.orange);
  } else {
    poly([0, 206, W, 196, W, H, 0, H], C.u2); // moonlight on the near ground
    smoke(wx - 2, gy - 8, Math.min(176, since * 1.6), -30, 13, f, C.g2);
    smoke(wx + 4, gy - 8, Math.min(150, since * 1.3), -30, 8, f + 40, C.g3);
    for (let i = 0; i < 12; i++) {
      // the last of it coming down as sparks
      const age = since - i * 3,
        ex = wx + (hash(i * 2.3) - 0.5) * 130 * Math.min(1, age / 30),
        ey = gy - 120 * hash(i * 5.1) + age * age * 0.03;
      if (age > 0 && ey < gy) R(ex, ey, 2, 2, age < 30 ? C.yellow : C.orange);
    }
  }
  derrick(wx, gy, 126, 27, INK);
  poly([wx - 44, gy - 4, wx + 44, gy - 4, wx + 50, gy + 4, wx - 50, gy + 4], INK);
  // the truck, pulled up short of the well, with the light of it down one side
  lens(-52, -116, 1.5);
  truckShape(86, 220, lit ? C.orange : C.u5);
  truckShape(84, 220, INK);
  lens(0, 0, 1);
  if (since >= 0 && since < 14)
    R(0, BAR, W, H - 2 * BAR, since < 4 ? C.white : since < 8 ? C.pale : 'rgba(255,242,160,0.4)');
}

// ---------- shot 2: the hands ----------

function shotHands(t) {
  // We look down, as he does, at his two hands and the mud beyond them.
  const lower = ease((t - 125) / 55) * 16, // at the end the hands begin to come down
    breath = Math.sin(t * 0.05) * 1.5,
    rub = Math.sin(t * 0.07) * 3,
    gust = Math.max(0, Math.sin(t * 0.05 - 1)) * (1 + 0.4 * Math.sin(t * 0.6));
  poly([0, BAR, W, BAR, W, H, 0, H], C.b2);
  poly([0, BAR, W, BAR, W, 70, 300, 84, 0, 62], C.b1); // the mud, in slabs, and water holding the dawn
  poly([0, 150, 130, 166, 90, H, 0, H], C.b1);
  poly([W, 120, 372, 150, 410, H, W, H], C.b1);
  poly([52, 52, 190, 44, 236, 60, 110, 70], C.mag);
  poly([78, 54, 176, 49, 204, 58, 118, 64], C.orange);
  poly([350, 92, 430, 86, 458, 98, 384, 104], C.p3);
  lens(-88, -62 + lower + breath, 1.35); // close: the hands fill the middle of the frame
  // Each hand comes up from its own bottom corner. `m` mirrors the right hand from the left.
  const hand = (m, c, dy) => {
    const X = (x) => 250 + m * (x - 250);
    bar(X(52), 276 + dy, X(170), 198 + dy, 66, 50, c); // forearm
    bar(X(112), 240 + dy, X(146), 216 + dy, 66, 62, c); // the cuff of the jacket
    poly(
      [176, 148, 204, 176, 248, 186, 250, 216, 204, 228, 158, 208, 148, 170].map((v, i) => (i & 1 ? v + dy : X(v))),
      c,
    );
    for (let k = 0; k < 4; k++) {
      // fingertips, showing past the far edge of the notes
      bar(X(205 + k * 12), 136 - k + dy, X(208 + k * 12), 113 - k * 2 + dy, 11, 10, c);
      disc(X(208 + k * 12), 113 - k * 2 + dy, 5, c, 8);
    }
  };
  const thumb = (m, c, dy) => {
    const X = (x) => 250 + m * (x - 250),
      tip = 218 + (m > 0 ? rub : -rub * 0.4);
    bar(X(166), 164 + dy, X(tip), 147 + dy, 18, 13, c);
    disc(X(tip), 147 + dy, 6.5, c, 8);
  };
  for (const m of [1, -1]) lit(C.orange, 0, -2, (c, _, dy) => hand(m, c, dy));
  // The pay: a few notes, not many. The top one lifts at a corner when the wind gets under it.
  const sheet = (k, lift) =>
    poly(
      [196 + k * 2, 128 + k * 3, 302 + k * 2, 121 + k * 3 - lift, 307 + k * 2, 166 + k * 3, 201 + k * 2, 173 + k * 3],
      NOTE[k & 1],
    );
  for (let k = 3; k >= 1; k--) sheet(k, 0);
  sheet(0, gust * 10);
  poly([214, 136, 288, 131 - gust * 6, 290, 141 - gust * 5, 216, 146], C.o3); // the print on the top note
  poly([214, 154, 288, 149 - gust * 3, 290, 157 - gust * 2, 216, 162], C.o3);
  disc(251, 147 - gust * 2, 9, C.o3, 10);
  for (const m of [1, -1]) lit(C.orange, 0, -2, (c, _, dy) => thumb(m, c, dy));
  lens(0, 0, 1);
}

// ---------- shot 3: the fall ----------

function shotFall(t) {
  const dawn = ease(t / 540),
    lift = dawn * 12;
  sky(
    [
      [BAR, C.u1],
      [62 - lift, C.u2],
      [100 - lift, C.p2],
      [132 - lift, C.p3],
      [154 - lift, C.mag],
      [170 - lift * 0.8, C.orange],
      [mix(188, 178, dawn), C.yellow],
    ],
    184,
  );
  mesas(C.p1, 186, -30, 0.8);
  // behind him, what is left of the well: a dead derrick and a thread of smoke
  derrick(410, 182, 44, 10, INK);
  smoke(410, 142, 100, -22, 2.5, t, C.p1);
  poly([0, 182, W, 177, W, H, 0, H], INK);
  poly([0, 198, W, 190, W, H, 0, H], C.b1); // the mud, in slabs
  poly([0, 232, 210, 220, W, 228, W, H, 0, H], C.b2);
  poly([20, 204, 120, 200, 160, 205, 70, 209], C.p3); // standing water, holding the sky
  poly([330, 236, 420, 231, 462, 237, 370, 243], C.mag);
  // The figure is worked out at one size and shown larger, feet on the near mud, facing the light.
  lens(-226, -136, 1.7);
  const p = poseAt(t),
    out = Math.max(0, Math.min(5, Math.floor((t - LET_GO) / 12) + 1));
  figure(p, t > DOWN ? C.orange : C.mag, -1.3);
  figure(p, INK);
  heldNotes(p, 5 - out);
  // the ones that have slipped away, each from where the hand was when it went
  for (let i = 0; i < out; i++) {
    const from = joints(poseAt(LET_GO + i * 12)).hands[1],
      land = [from[0] - 16 - i * 12 - (i % 2) * 7, GROUND + 3 + (i % 3) * 4];
    note(i, t - LET_GO - i * 12, from, land);
  }
  lens(0, 0, 1);
}

// ---------- shot 4: the hand in the mud ----------

function shotMud(t) {
  const sun = ease((t - 110) / 150),
    warm = sun > 0.4;
  sky(
    [
      [BAR, C.p2],
      [50, C.p3],
      [72, C.mag],
      [88 - sun * 6, C.orange],
      [98 - sun * 8, C.yellow],
    ],
    104,
  );
  if (sun > 0) disc(132, 112 - sun * 22, 15, C.pale, 14);
  mesas(C.p1, 108, 60, 0.45);
  poly([0, 104, W, 100, W, H, 0, H], C.b1);
  poly([0, 150, 150, 132, 330, 140, W, 128, W, H, 0, H], C.b2);
  poly([0, 206, 120, 190, 260, 204, W, 186, W, H, 0, H], C.b1);
  poly([40, 150, 210, 139, 292, 148, 140, 160], warm ? C.orange : C.mag); // the puddle takes the sunrise
  poly([70, 152, 200, 144, 250, 149, 130, 156], warm ? C.yellow : C.orange);
  poly([300, 228, 404, 218, 452, 228, 350, 238], C.p3);
  // Notes already down, pressed into the mud: [x, y, how far turned].
  const DOWN_NOTES = [96, 196, 0.25, 172, 214, -0.3, 226, 178, 0.5, 150, 172, -0.1, 44, 224, 0.4];
  for (let i = 0; i < 5; i++) {
    const [x, y, a] = DOWN_NOTES.slice(i * 3, i * 3 + 3),
      c = Math.cos(a) * 15,
      s = Math.sin(a) * 6;
    poly([x - c, y - s - 3, x + c, y + s - 3, x + c + 3, y + s + 3, x - c + 3, y - s + 3], NOTE[i & 1]);
    poly([x - c + 3, y - s + 3, x + c + 3, y + s + 3, x + c + 4, y + s + 5, x - c + 4, y - s + 5], C.b3);
  }
  // one the wind has hold of, tumbling away across the frame
  const blown = Math.max(0, t - 70);
  if (blown > 0 && blown < 240) note(2, blown * 0.9, [262, 196], [-40, 150 + 20 * Math.sin(blown * 0.05)], 2.8);
  // what is still under the hand
  const sag = 3 * ease(t / 200);
  poly([288, 178 + sag, 244, 168 + sag, 236, 184 + sag, 282, 196], NOTE[0]);
  poly([290, 188 + sag, 248, 198 + sag, 256, 208, 296, 200], NOTE[1]);
  poly([282, 174 + sag, 258, 156 + sag, 272, 152 + sag, 294, 170 + sag], NOTE[0]);
  // The arm comes down out of the top of the frame to a hand gone slack on the ground, fingers curled over
  // what it still holds; behind it, his knee.
  lit(warm ? C.orange : C.mag, -2, -1, (c, dx, dy) => {
    poly([W, 150 + dy, 372 + dx, 158 + dy, 338 + dx, 186 + dy, 352 + dx, 214 + dy, W, 226 + dy], c);
    bar(396 + dx, BAR - 6, 326 + dx, 146 + sag + dy, 60, 38, c);
    bar(330 + dx, 136 + sag + dy, 322 + dx, 152 + sag + dy, 46, 44, c); // the cuff
    poly(
      [
        342 + dx,
        140 + sag + dy,
        302 + dx,
        152 + sag + dy,
        284 + dx,
        172 + sag + dy,
        290 + dx,
        196 + dy,
        322 + dx,
        202 + dy,
        350 + dx,
        188 + dy,
      ],
      c,
    );
    for (let k = 0; k < 4; k++) {
      // four fingers, knuckle to tip, the tips resting on the notes
      const kx = 300 - k * 5 + dx,
        ky = 158 + k * 11 + sag + dy;
      bar(kx, ky, kx - 22 + k * 2, ky + 12 - k, 12, 9, c);
      disc(kx - 22 + k * 2, ky + 12 - k, 4.5, c, 8);
    }
    bar(322 + dx, 150 + sag + dy, 296 + dx, 144 + sag + dy, 13, 10, c); // thumb
  });
  // As the sun climbs, the whole picture is overexposed: every colour is lifted toward white by the same
  // amount, so the sky burns out first, then the mud, and the black of the hand last. Then it goes dark.
  const lift = Math.round(255 * ease((t - 150) / 190) ** 1.3),
    dark = ease((t - 358) / 72);
  if (lift > 0) {
    ctx.globalCompositeOperation = 'lighter'; // adds, colour by colour
    R(0, BAR, W, H - 2 * BAR, `rgb(${lift},${lift},${lift})`);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (dark > 0) R(0, BAR, W, H - 2 * BAR, `rgba(10,10,18,${dark})`);
}

// Draw frame f of the ending (0 to CUTSCENE_FRAMES; anything later is the last frame).
export function drawCutscene(f) {
  f = Math.max(0, Math.min(CUTSCENE_FRAMES - 1, f));
  R(0, 0, W, H, INK);
  if (f < SHOT2) shotWell(f);
  else if (f < SHOT3) shotHands(f - SHOT2);
  else if (f < SHOT4) shotFall(f - SHOT3);
  else shotMud(f - SHOT4);
  R(0, 0, W, BAR, INK);
  R(0, H - BAR, W, BAR, INK);
  // in from black at the start, and each cut softened by a few dark frames either side
  const edge = Math.min(f, ...[SHOT2, SHOT3, SHOT4].map((cut) => Math.abs(f - cut)));
  if (edge < 8) R(0, 0, W, H, `rgba(10,10,18,${1 - edge / 8})`);
}
