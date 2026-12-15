// The town of Porvenir, where the run begins: tin and plank shacks, a cantina, a chapel, a market stall,
// washing on a line, and the people who came out to watch the trucks leave. Painted once, like all the art.
import { PAL as C } from './config.js';
import { GLYPHS } from './sprites.js';
import { mk, dither, line, oval, hash } from './art.js';

const B = (g, x, y, w, h, c) => {
  w = Math.round(w); h = Math.round(h);
  if (w > 0 && h > 0) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }
};
const P = (g, x, y, c) => B(g, x, y, 1, 1, c);
const box = (g, x, y, w, h, c) => { B(g, x - 1, y - 1, w + 2, h + 2, C.black); B(g, x, y, w, h, c); };

function label(g, str, x, y, c) {
  for (const ch of str) {
    const gl = GLYPHS[ch];
    if (gl) for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) if (gl[r][k] === '1') P(g, x + k, y + r, c);
    x += 6;
  }
}

// Upright boards of uneven colour, some darker with age, nailed up with gaps showing.
function boards(g, x, y, w, h, cols, seed, bw = 4) {
  for (let i = 0; i < w; i++) {
    const k = Math.floor(i / bw), v = hash(seed + k * 7.7);
    B(g, x + i, y, 1, h, i % bw === bw - 1 ? C.b2 : cols[Math.floor(v * cols.length)]);
    if (i % bw === 0 && v > 0.55) B(g, x + i, y + h - 2 - Math.floor(v * 5), bw - 1, 2 + Math.floor(v * 5), C.b3); // rot at the foot
  }
  for (let k = 0; k < w / bw; k++) if (hash(seed + k * 3.1) > 0.7) P(g, x + k * bw + 1, y + 2 + Math.floor(hash(seed + k) * (h - 4)), C.b2); // knots
}

// A sheet-tin roof falling `drop` pixels across its width: bright ribs, shadowed troughs, rust blooms.
function tinRoof(g, x, y, w, drop, seed, thick = 4) {
  for (let i = 0; i < w; i++) {
    const yy = Math.round(y + (drop * i) / w), sheet = Math.floor(i / 14), rust = hash(seed + sheet * 5.3 + (i >> 2) * 0.37);
    const base = rust > 0.8 ? C.r3 : rust > 0.68 ? C.r2 : i % 3 === 0 ? C.g6 : i % 3 === 1 ? C.g5 : C.g4;
    B(g, x + i, yy, 1, thick, base);
    P(g, x + i, yy - 1, C.black); P(g, x + i, yy + thick, C.black);
    if (i % 14 === 13) B(g, x + i, yy, 1, thick, C.g2); // where one sheet laps the next
  }
  B(g, x - 1, y - 1, 1, thick + 2, C.black); B(g, x + w, Math.round(y + drop) - 1, 1, thick + 2, C.black);
}

const grime = (g, x, y, w, h, c = C.b3) => { dither(g, x, y + h - 5, w, 5, c, 0.45); dither(g, x, y + h - 9, w, 4, c, 0.15); };

function drum(g, x, y, col, hi) { // y = ground
  B(g, x - 1, y - 13, 8, 13, C.black); B(g, x, y - 12, 6, 12, col); B(g, x, y - 12, 1, 12, hi); B(g, x, y - 9, 6, 1, C.black); B(g, x, y - 4, 6, 1, C.black);
}

function tyre(g, cx, cy) { oval(g, cx, cy, 5, 5, C.black); oval(g, cx, cy, 4, 4, C.g2); oval(g, cx, cy, 2, 2, C.black); }

function tinShack() {
  const { c, g } = mk(62, 48);
  box(g, 5, 20, 50, 28, C.b5); boards(g, 5, 20, 50, 28, [C.b4, C.b5, C.b5, C.b6], 3);
  B(g, 31, 23, 13, 10, C.black); B(g, 32, 24, 11, 8, C.u4); dither(g, 32, 24, 11, 8, C.u5, 0.4); B(g, 32, 27, 11, 1, C.u3); // a patch cut from a blue sign
  B(g, 10, 27, 12, 21, C.black); B(g, 11, 28, 10, 20, C.b1);                                                              // doorway
  for (let y = 28; y < 44; y++) B(g, 11 + (y & 1), y, 6 - ((y - 28) >> 3), 1, y % 5 === 0 ? C.dred : C.r2);               // a curtain pulled half across
  B(g, 44, 33, 9, 8, C.black); B(g, 45, 34, 7, 6, C.g1); line(g, 44, 41, 40, 45, C.b3); B(g, 39, 44, 6, 2, C.b3);         // window, its shutter hanging off
  grime(g, 5, 20, 50, 28);
  tinRoof(g, 1, 12, 60, 6, 11);
  tyre(g, 44, 12); B(g, 14, 9, 7, 4, C.black); B(g, 15, 10, 5, 3, C.g4); // tyre and a rock to hold the roof down
  B(g, 52, 16, 2, 6, C.black);
  return c;
}

function stiltHouse() {
  const { c, g } = mk(70, 66);
  for (const x of [9, 26, 43, 58]) { B(g, x - 1, 46, 5, 20, C.black); B(g, x, 46, 3, 20, C.b3); B(g, x, 46, 1, 20, C.b5); } // stilts
  line(g, 10, 64, 26, 48, C.b2); line(g, 44, 48, 59, 64, C.b2);                                                           // bracing
  B(g, 4, 43, 62, 4, C.black); B(g, 5, 44, 60, 2, C.b4); B(g, 5, 44, 60, 1, C.b6);                                         // floor beam
  box(g, 7, 20, 54, 23, C.b6);
  for (let y = 20; y < 43; y++) B(g, 7, y, 54, 1, y % 4 === 3 ? C.b3 : hash(y * 1.7) > 0.6 ? C.b5 : C.b6);                 // clapboard
  for (let k = 0; k < 9; k++) B(g, 9 + Math.floor(hash(k * 2.3) * 48), 21 + (k % 5) * 4, 4 + (k % 3) * 2, 3, C.b4);        // odd planks
  B(g, 13, 26, 10, 17, C.black); B(g, 14, 27, 8, 16, C.b1); P(g, 20, 35, C.b6);
  B(g, 34, 27, 16, 10, C.black); B(g, 35, 28, 14, 8, C.g1); B(g, 42, 28, 1, 8, C.b3); B(g, 35, 28, 6, 8, C.pale); dither(g, 35, 28, 6, 8, C.b7, 0.5); // a sheet for a curtain
  for (let k = 0; k < 6; k++) { B(g, 12 - k, 46 + k * 3, 12, 1, C.black); B(g, 12 - k, 47 + k * 3, 12, 1, C.b5); }         // steps
  line(g, 24, 46, 18, 64, C.black);
  for (let y = 0; y <= 18; y++) { // tin gable
    const hw = 5 + y * 1.75;
    for (let x = Math.round(35 - hw); x < 35 + hw; x++) {
      const rust = hash(x * 0.31 + (y >> 2) * 4.1);
      P(g, x, y + 2, rust > 0.82 ? C.r3 : rust > 0.72 ? C.r2 : x % 3 === 0 ? C.g6 : x % 3 === 1 ? C.g5 : C.g4);
    }
    P(g, Math.round(35 - hw) - 1, y + 2, C.black); P(g, Math.round(35 + hw), y + 2, C.black);
  }
  B(g, 0, 21, 70, 1, C.black); B(g, 30, 1, 10, 1, C.black);
  return c;
}

function cantina() {
  const { c, g } = mk(84, 54);
  box(g, 3, 16, 78, 38, C.b7);
  dither(g, 3, 16, 78, 10, C.b8, 0.5); dither(g, 3, 30, 78, 24, C.b6, 0.2); grime(g, 3, 16, 78, 38, C.b5);
  for (const [x, y, w, h] of [[60, 38, 12, 9], [8, 44, 9, 6]]) { // plaster fallen away from the brick
    B(g, x, y, w, h, C.r2);
    for (let j = 0; j < h; j += 3) { B(g, x, y + j, w, 1, C.b3); for (let i = (j % 2) * 3; i < w; i += 6) P(g, x + i, y + j + 1, C.b3); }
    P(g, x - 1, y + 2, C.b5); P(g, x + w, y + h - 3, C.b5);
  }
  line(g, 24, 17, 28, 27, C.b5); line(g, 28, 27, 26, 33, C.b5); line(g, 70, 18, 67, 26, C.b5);                             // cracks
  B(g, 34, 28, 16, 26, C.black); B(g, 35, 29, 14, 25, C.b1);                                                              // the door, dark inside
  B(g, 35, 38, 6, 12, C.b4); B(g, 43, 38, 6, 12, C.b4); B(g, 35, 38, 6, 1, C.b6); B(g, 43, 38, 6, 1, C.b6);                 // swing doors
  for (let k = 0; k < 4; k++) { B(g, 36, 40 + k * 2, 4, 1, C.b2); B(g, 44, 40 + k * 2, 4, 1, C.b2); }
  for (const x of [9, 58]) { // barred windows
    B(g, x, 27, 16, 12, C.black); B(g, x + 1, 28, 14, 10, C.u2);
    for (let i = 3; i < 14; i += 4) B(g, x + i, 28, 1, 10, C.g3);
    B(g, x - 1, 39, 18, 2, C.b5); B(g, x - 1, 39, 18, 1, C.b8);
  }
  for (let i = 0; i < 20; i++) { const d = i >> 2; B(g, 7 + i, 22 + (d > 3 ? 3 : d), 1, 4, C.black); B(g, 7 + i, 22 + (d > 3 ? 3 : d), 1, 3, (i >> 1) & 1 ? C.dred : C.b8); } // a faded awning
  box(g, 19, 3, 46, 11, C.dred); B(g, 19, 3, 46, 1, C.r3); dither(g, 19, 9, 46, 5, C.b1, 0.3);
  label(g, 'CANTINA', 21, 5, C.b8);
  B(g, 24, 14, 1, 2, C.black); B(g, 59, 14, 1, 2, C.black);
  B(g, 1, 15, 82, 2, C.black); B(g, 2, 15, 80, 1, C.b5);                                                                  // parapet
  B(g, 66, 46, 14, 2, C.black); B(g, 67, 46, 12, 1, C.b5); B(g, 67, 48, 1, 6, C.b3); B(g, 78, 48, 1, 6, C.b3);              // bench
  B(g, 70, 42, 2, 4, C.n4); P(g, 70, 41, C.n4); B(g, 74, 43, 2, 3, C.b4);                                                   // a bottle and a cup left on it
  return c;
}

function chapel() {
  const { c, g } = mk(58, 88);
  const wall = C.g6;
  box(g, 7, 44, 44, 44, wall);
  for (let y = 0; y < 18; y++) { const hw = 4 + y * 1.1; B(g, 29 - hw - 1, 27 + y, hw * 2 + 2, 1, C.black); B(g, 29 - hw, 27 + y, hw * 2, 1, wall); } // gable
  box(g, 22, 8, 14, 22, wall);                                                                                           // bell gable
  B(g, 25, 12, 8, 10, C.black); oval(g, 29, 13, 4, 3, C.black); B(g, 27, 15, 4, 4, C.yellow); B(g, 27, 15, 1, 4, C.pale); P(g, 29, 19, C.b3); P(g, 28, 14, C.b3); // the bell
  B(g, 28, 0, 3, 9, C.black); B(g, 25, 2, 9, 3, C.black); B(g, 29, 1, 1, 7, C.b5); B(g, 26, 3, 7, 1, C.b5);                 // cross
  dither(g, 7, 44, 44, 12, C.white, 0.5); dither(g, 22, 8, 14, 8, C.white, 0.5);
  dither(g, 7, 70, 44, 18, C.g5, 0.25); grime(g, 7, 44, 44, 44, C.b5);
  for (const [x, y, h] of [[12, 44, 16], [44, 46, 22], [34, 30, 12]]) for (let j = 0; j < h; j++) if (hash(x + j * 1.3) > 0.35) P(g, x + (hash(j * 2.1 + x) > 0.7 ? 1 : 0), y + j, C.g4); // rain streaks
  line(g, 16, 60, 19, 68, C.g4); line(g, 19, 68, 17, 74, C.g4);
  B(g, 22, 66, 14, 22, C.black); oval(g, 29, 67, 7, 5, C.black); B(g, 23, 67, 12, 21, C.b3); oval(g, 29, 68, 6, 4, C.b3); // arched door
  B(g, 28, 65, 1, 23, C.black); for (let y = 70; y < 88; y += 5) B(g, 23, y, 12, 1, C.b2); P(g, 26, 78, C.yellow); P(g, 31, 78, C.yellow);
  oval(g, 29, 53, 4, 4, C.black); oval(g, 29, 53, 3, 3, C.u3); P(g, 28, 52, C.u6);                                         // round window
  B(g, 5, 86, 48, 2, C.black); B(g, 6, 86, 46, 1, C.g4);                                                                  // step
  return c;
}

function stall() {
  const { c, g } = mk(56, 40);
  for (const x of [4, 50]) { B(g, x - 1, 8, 4, 32, C.black); B(g, x, 8, 2, 32, C.b4); B(g, x, 8, 1, 32, C.b6); }
  for (let i = 0; i < 54; i++) { // sagging striped cloth
    const sag = Math.round(5 * Math.sin((Math.PI * i) / 53));
    B(g, 1 + i, 3 + sag, 1, 7, C.black); B(g, 1 + i, 4 + sag, 1, 5, (i >> 2) & 1 ? C.r3 : C.b8); P(g, 1 + i, 4 + sag, (i >> 2) & 1 ? C.r4 : C.white);
    if (i % 8 === 3) P(g, 1 + i, 9 + sag, C.black);
  }
  box(g, 9, 24, 38, 4, C.b5); B(g, 9, 24, 38, 1, C.b7); B(g, 11, 29, 2, 11, C.b3); B(g, 43, 29, 2, 11, C.b3);
  for (const [x, col, hi] of [[11, C.yellow, C.pale], [22, C.orange, C.yellow], [33, C.n5, C.n7]]) { // heaps of fruit in shallow boxes
    B(g, x - 1, 20, 11, 5, C.black); B(g, x, 21, 9, 3, C.b4);
    for (let k = 0; k < 4; k++) { B(g, x + k * 2 + (k & 1), 19 - (k % 2), 2, 2, col); P(g, x + k * 2 + (k & 1), 19 - (k % 2), hi); }
  }
  B(g, 17, 31, 11, 9, C.black); B(g, 18, 32, 9, 8, C.b6); B(g, 18, 35, 9, 1, C.b4); B(g, 18, 32, 9, 1, C.b7);              // a crate underneath
  for (let k = 0; k < 5; k++) line(g, 30 + k * 2, 30, 32 + k, 39, k & 1 ? C.n5 : C.n6);                                    // a hand of green bananas
  return c;
}

function hovel() {
  const { c, g } = mk(50, 34);
  B(g, 4, 11, 40, 23, C.black);
  for (let i = 0; i < 38; i++) { // walls of flattened tin
    const rust = hash(i * 0.23 + Math.floor(i / 12) * 9.1);
    B(g, 5 + i, 12, 1, 22, i % 12 === 11 ? C.black : rust > 0.7 ? C.r2 : rust > 0.5 ? C.r3 : i % 3 === 0 ? C.g4 : C.g3);
  }
  dither(g, 5, 12, 38, 22, C.b3, 0.2); grime(g, 5, 12, 38, 22, C.b2);
  B(g, 18, 17, 11, 17, C.black); for (let y = 18; y < 34; y++) B(g, 19, y, 9, 1, y % 6 === 0 ? C.u3 : (y >> 1) & 1 ? C.u4 : C.u5); // a blanket for a door
  B(g, 34, 18, 6, 5, C.black); B(g, 35, 19, 4, 3, C.g1);
  tinRoof(g, 0, 6, 50, 5, 29, 3);
  B(g, 30, 4, 6, 3, C.black); B(g, 31, 5, 4, 2, C.g4);
  tyre(g, 9, 29);
  return c;
}

function laundry() {
  const { c, g } = mk(64, 40);
  for (const x of [3, 60]) { B(g, x - 1, 4, 3, 36, C.black); P(g, x, 5, C.b6); B(g, x, 5, 1, 35, C.b4); }
  const sag = (i) => 7 + Math.round(4 * Math.sin((Math.PI * i) / 56));
  for (let i = 0; i <= 56; i++) P(g, 4 + i, sag(i), C.b2);
  const hang = (i, w, h, col, sh) => { const y = sag(i + (w >> 1)) + 1; B(g, 3 + i, y - 1, w + 2, h + 2, C.black); B(g, 4 + i, y, w, h, col); B(g, 4 + i + w - 2, y, 2, h, sh); P(g, 4 + i, y - 1, C.b6); P(g, 3 + i + w, y - 1, C.b6); };
  hang(5, 9, 11, C.white, C.g5); hang(18, 7, 14, C.r3, C.r2); hang(29, 10, 8, C.u5, C.u4); hang(43, 8, 12, C.b8, C.b6);
  B(g, 22, 27, 2, 3, C.r2); // a sleeve
  return c;
}

// People, a few pixels each. [hat, skin, top, bottom]
function person(kind) {
  const { c, g } = mk(9, 18);
  if (kind === 'man') {
    B(g, 1, 1, 7, 1, C.black); B(g, 2, 0, 5, 1, C.b7); B(g, 1, 1, 7, 1, C.b6); B(g, 3, 2, 3, 3, C.b4); P(g, 5, 3, C.b2);
    B(g, 2, 5, 5, 6, C.g6); B(g, 2, 5, 1, 6, C.white); B(g, 1, 6, 1, 5, C.b4); B(g, 7, 6, 1, 5, C.b4);
    B(g, 2, 11, 5, 5, C.u3); B(g, 4, 13, 1, 3, C.black); B(g, 2, 16, 2, 2, C.black); B(g, 5, 16, 2, 2, C.black);
  } else if (kind === 'woman') {
    B(g, 3, 0, 3, 2, C.b1); B(g, 3, 1, 3, 3, C.b4); B(g, 2, 2, 1, 4, C.b1); B(g, 6, 2, 1, 3, C.b1);
    B(g, 2, 4, 5, 4, C.b8); B(g, 1, 5, 1, 4, C.b4); B(g, 7, 5, 1, 4, C.b4);
    for (let y = 8; y < 16; y++) { const hw = 2 + ((y - 8) >> 1) * 0.5; B(g, 4.5 - hw, y, hw * 2, 1, y % 3 === 0 ? C.r2 : C.r3); }
    B(g, 3, 16, 1, 2, C.b4); B(g, 5, 16, 1, 2, C.b4);
  } else if (kind === 'child') {
    B(g, 3, 7, 3, 3, C.b4); B(g, 3, 6, 3, 1, C.b1); B(g, 2, 10, 5, 4, C.yellow); B(g, 2, 10, 1, 4, C.pale);
    B(g, 3, 14, 3, 2, C.b3); B(g, 3, 16, 1, 2, C.b4); B(g, 5, 16, 1, 2, C.b4);
  } else { // a hen
    B(g, 2, 12, 5, 4, C.white); B(g, 1, 11, 2, 3, C.white); P(g, 1, 10, C.red); P(g, 0, 12, C.orange); B(g, 6, 11, 2, 2, C.g5); P(g, 3, 16, C.orange); P(g, 5, 16, C.orange); P(g, 4, 13, C.g5);
  }
  return c;
}

let town = null;
export function townArt() {
  if (!town) town = {
    shack: tinShack(), stilt: stiltHouse(), cantina: cantina(), chapel: chapel(), stall: stall(), hovel: hovel(), laundry: laundry(),
    man: person('man'), woman: person('woman'), child: person('child'), hen: person('hen'),
  };
  return town;
}
