// The driver, as a jointed silhouette seen side on and facing left: standing over the money in his hands,
// the fall to his knees, and the banknotes that get away from him.

import { PAL as C } from '../config.js';
import { hash } from '../art.js';
import { poly, bar, disc, mix, ease } from './shapes.js';

export const GROUND = 214;
const LEG = 24, // thigh and shin are the same length
  SPINE = 31;

// Where the knee goes, given a hip and a foot: the bend that points forward (to the left).
function knee(hx, hy, fx, fy) {
  const dx = fx - hx,
    dy = fy - hy,
    full = Math.hypot(dx, dy) || 0.1,
    d = Math.min(LEG * 2 - 0.1, full),
    h = Math.sqrt(LEG * LEG - (d / 2) ** 2),
    mx = hx + (dx / full) * (d / 2),
    my = hy + (dy / full) * (d / 2),
    side = -dy / full < 0 ? 1 : -1;
  return [mx + (side * h * -dy) / full, my + (side * h * dx) / full];
}

// A pose is: hip [x, y], feet [[x, y], [x, y]] (far, near), lean (torso forward), nod (head forward),
// arms [[upper, fore], [upper, fore]] (far, near) as angles from hanging straight down, forward positive.
// From it, every joint: shoulders, head, elbows, hands, knees.
export function joints(p) {
  const at = ([x, y], len, a) => [x - len * Math.sin(a), y + len * Math.cos(a)];
  const sh = at(p.hip, -SPINE, -p.lean),
    head = at(sh, -11.5, -(p.lean + p.nod)),
    socket = [sh[0] + 1, sh[1] + 3],
    elbows = p.arms.map(([ua]) => at(socket, 16, ua)),
    hands = p.arms.map(([, fa], i) => at(elbows[i], 15, fa)),
    knees = p.feet.map(([fx, fy]) => knee(p.hip[0], p.hip[1], fx, fy));
  return { sh, head, socket, elbows, hands, knees };
}

// A shape given along and across an axis: [along, across, along, across, ...] from `o`, where `along` runs in
// direction `a` (an angle from straight up, forward positive) and `across` is toward the front of the body.
function along(o, a, shape, c) {
  const ux = -Math.sin(a),
    uy = -Math.cos(a);
  poly(
    shape.map((v, i) => (i & 1 ? o[1] + shape[i - 1] * uy - v * ux : o[0] + v * ux + shape[i + 1] * uy)),
    c,
  );
}

// The torso from hip to neck: a work jacket, round across the shoulders, hanging open a little below the belt.
const JACKET = [-6, -7, 0, -7.5, 11, -8, 22, -9, 29, -7, 33, -3, 33, 3, 28, 6.5, 16, 6, 4, 6.5, -2, 7.5, -7, 5];
// The head in profile, from the middle of the skull: the back of the head, the crown, brow, nose, mouth, jaw,
// and hair grown out over the collar.
const HEAD = [
  -2, -7.5, 4, -8, 8, -4.5, 8.5, 1, 6.5, 5.5, 3.5, 7, 1, 9.5, -1, 7.2, -3, 7.4, -6.5, 5.5, -7.5, 0, -7, -5, -4.5, -8.5,
];

// Draw the figure in one colour. `dx` slides it sideways, for the lit edge (see the shots).
export function figure(p, c, dx = 0) {
  const moved = { ...p, hip: [p.hip[0] + dx, p.hip[1]], feet: p.feet.map(([x, y]) => [x + dx, y]) },
    j = joints(moved),
    hip = moved.hip;
  const leg = (i) => {
    const [fx, fy] = moved.feet[i],
      [kx, ky] = j.knees[i];
    bar(hip[0], hip[1], kx, ky, 11, 8, c);
    bar(kx, ky, fx, fy - 2, 8, 6, c);
    disc(kx, ky, 4.2, c, 8);
    // a shin lying along the ground trails its boot behind, toe down; otherwise the boot points ahead
    if (Math.abs(fy - ky) < 6)
      poly([fx - 3, fy - 5, fx + 7, fy - 4, fx + 10, fy + 1, fx + 9, fy + 3, fx - 3, fy + 3], c);
    else poly([fx + 4, fy - 6, fx - 3, fy - 5, fx - 11, fy - 1, fx - 11, fy + 2.5, fx + 5, fy + 2.5], c);
  };
  const arm = (i) => {
    const el = j.elbows[i],
      hand = j.hands[i];
    bar(j.socket[0], j.socket[1], el[0], el[1], 8, 6.5, c);
    bar(el[0], el[1], hand[0], hand[1], 6.5, 5, c);
    disc(el[0], el[1], 3.4, c, 8);
    disc(hand[0], hand[1], 3.6, c, 8);
  };
  leg(0);
  arm(0);
  along(hip, p.lean, JACKET, c);
  disc(j.sh[0] + 0.5, j.sh[1] + 2, 7.5, c, 10); // the shoulder
  bar(j.sh[0], j.sh[1], j.head[0], j.head[1], 6.5, 6, c);
  along(j.head, p.lean + p.nod, HEAD, c);
  leg(1);
  arm(1);
}

// The moments of the shot, in frames from its start.
export const LOWER = 150, // the hands come down and the face comes up
  SAG = 215, //             the shoulders go
  DROP = 250, //            the knees give
  DOWN = 286, //            and hit the mud;
  SLUMP = 350, //           the body starts to sink back
  SAT = 425, //             and is sitting on its heels.
  LET_GO = 395; //          the first note slips from the hand
const X0 = 262,
  FEET = [
    [X0 + 5, GROUND],
    [X0 - 4, GROUND],
  ],
  HEELS = [
    [X0 + 12.5, GROUND - 3.5],
    [X0 + 11.5, GROUND - 3.5],
  ];
// The poses the figure passes through.
const LOOKING = {
  hip: [X0, GROUND - 46.5],
  feet: FEET,
  lean: 0.11,
  nod: 0.6,
  arms: [
    [0.5, 1.95],
    [0.4, 1.8],
  ],
};
const FACE_UP = {
  hip: [X0, GROUND - 46.5],
  feet: FEET,
  lean: 0,
  nod: -0.3,
  arms: [
    [0.02, 0.2],
    [0.07, 0.3],
  ],
};
const GONE = {
  hip: [X0 + 1, GROUND - 44],
  feet: FEET,
  lean: 0.14,
  nod: 0.25,
  arms: [
    [0, 0.12],
    [0.03, 0.18],
  ],
};
const IMPACT = {
  hip: [X0 - 12, GROUND - 27],
  feet: HEELS,
  lean: 0.36,
  nod: 0.35,
  arms: [
    [0.3, 0.55],
    [0.34, 0.6],
  ],
};
const KNEELING = {
  hip: [X0 - 12, GROUND - 28],
  feet: HEELS,
  lean: 0.05,
  nod: -0.22,
  arms: [
    [-0.06, 0.1],
    [0, 0.16],
  ],
};
const SITTING = {
  hip: [X0 + 10, GROUND - 14],
  feet: HEELS,
  lean: 0.48,
  nod: 0.85,
  arms: [
    [-0.5, -0.15],
    [-0.34, 0.2],
  ],
};

const pair = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
const between = (a, b, k) => ({
  hip: pair(a.hip, b.hip, k),
  feet: a.feet.map((p, i) => pair(p, b.feet[i], k)),
  lean: mix(a.lean, b.lean, k),
  nod: mix(a.nod, b.nod, k),
  arms: a.arms.map((p, i) => pair(p, b.arms[i], k)),
});

// The pose at frame t of the shot. He stands over the money, breathing; lowers it and lifts his face to the
// light; sags; his knees go and the ground stops him, pitching him forward; he rights himself, kneeling; and
// then sinks back onto his heels with his head down.
export function poseAt(t) {
  const breath = Math.sin(t * 0.045);
  let p;
  if (t < LOWER) p = between(LOOKING, LOOKING, 0);
  else if (t < SAG) p = between(LOOKING, FACE_UP, ease((t - LOWER) / (SAG - LOWER - 15)));
  else if (t < DROP) p = between(FACE_UP, GONE, ease((t - SAG) / (DROP - SAG)));
  else if (t < DOWN)
    p = between(GONE, IMPACT, ((t - DROP) / (DOWN - DROP)) ** 2); // falling: faster and faster
  else if (t < SLUMP) p = between(IMPACT, KNEELING, ease((t - DOWN) / 34));
  else {
    // sinking back: the hips swing down and back about the knees, which stay where they landed
    const k = ease((t - SLUMP) / (SAT - SLUMP)),
      swing = 1.147 * k;
    p = between(KNEELING, SITTING, k);
    p.hip = [X0 - 12 + LEG * Math.sin(swing), GROUND - 4 - LEG * Math.cos(swing)];
  }
  p.lean += 0.012 * breath;
  p.nod += 0.02 * breath;
  return p;
}

export const NOTE = [C.pale, C.o4];
// The notes still held: a small fan from the near hand, opening the way the forearm points.
export function heldNotes(p, howMany) {
  const j = joints(p),
    [hx, hy] = j.hands[1],
    aim = Math.atan2(hx - j.elbows[1][0], -(hy - j.elbows[1][1]));
  for (let i = 0; i < howMany; i++) {
    const a = aim - 0.55 + i * 0.26;
    bar(hx, hy, hx + 10 * Math.sin(a), hy - 10 * Math.cos(a), 3.5, 5.5, NOTE[i & 1]);
  }
}

// A banknote in the air, tumbling: wide, then edge-on, then wide again. `land` is where it comes to rest.
export function note(i, age, from, land, scale = 1) {
  const u = Math.min(1, age / (70 + 12 * (i % 4))),
    x = mix(from[0], land[0], u) + Math.sin(u * 9 + i) * 9 * (1 - u),
    y = mix(from[1], land[1], u * u * 0.6 + u * 0.4) - Math.sin(u * 3.14) * 6,
    turn = u < 1 ? Math.cos(age * 0.21 + i * 1.3) : 1,
    tilt = u < 1 ? Math.sin(age * 0.13 + i) * 0.9 : (hash(i) - 0.5) * 0.5,
    w2 = 5.5 * scale * Math.max(0.15, Math.abs(turn)),
    h2 = (u < 1 ? 3 : 1.4) * scale,
    c = Math.cos(tilt),
    s = Math.sin(tilt);
  const cx = (a, b) => x + a * w2 * c - b * h2 * s,
    cy = (a, b) => y + a * w2 * s + b * h2 * c;
  poly(
    [cx(-1, -1), cy(-1, -1), cx(1, -1), cy(1, -1), cx(1, 1), cy(1, 1), cx(-1, 1), cy(-1, 1)],
    NOTE[turn < 0 ? 1 : 0],
  );
}
