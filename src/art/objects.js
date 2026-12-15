// Things with hard edges: the trucks and their wheels, crates, rocks, the mortar crew, the finish hut.

import { PAL as C } from '../config.js';
import { hash, mk, B, P, line, oval, dither } from './paint.js';

// paint: five body colours, dark to light. stack: whether it has the tall exhaust.
export function bakeTruck(paint, stack = true) {
  const { c, g } = mk(80, 34);
  // exhaust stack behind the cab
  if (stack) {
    B(g, 46, 0, 5, 2, C.g2);
    B(g, 47, 2, 3, 12, C.g3);
    B(g, 47, 2, 1, 12, C.g5);
  }
  // outlines
  B(g, 51, 1, 20, 29, C.black);
  B(g, 69, 12, 11, 18, C.black);
  // bed floor
  B(g, 0, 24, 52, 6, C.black);
  B(g, 1, 25, 50, 4, C.b4);
  B(g, 1, 25, 50, 1, C.b6);
  B(g, 1, 28, 50, 1, C.b2);
  for (let x = 7; x < 50; x += 9) B(g, x, 26, 1, 2, C.b3);
  // chassis rail
  B(g, 3, 29, 74, 4, C.black);
  B(g, 4, 30, 72, 2, C.g2);
  B(g, 4, 30, 72, 1, C.g4);
  // stake sides
  for (const x of [0, 12, 24, 36, 48]) {
    B(g, x, 9, 3, 16, C.black);
    B(g, x + 1, 10, 1, 15, C.b5);
    B(g, x, 10, 1, 15, C.b3);
  }
  B(g, 0, 10, 51, 4, C.black);
  B(g, 1, 11, 49, 2, C.b5);
  B(g, 1, 11, 49, 1, C.b7);
  B(g, 1, 18, 49, 2, C.b4);
  B(g, 1, 18, 49, 1, C.b6);
  B(g, 1, 20, 49, 1, C.b2);
  B(g, 0, 26, 2, 2, C.dred); // tail lamp
  // cab
  B(g, 52, 2, 18, 27, paint[2]);
  B(g, 52, 2, 18, 1, paint[4]);
  B(g, 52, 3, 18, 1, paint[3]);
  B(g, 52, 4, 1, 25, paint[1]);
  B(g, 52, 24, 18, 5, paint[1]);
  dither(g, 52, 21, 18, 3, paint[1], 0.5);
  B(g, 55, 6, 13, 10, C.black);
  B(g, 56, 7, 11, 8, C.u4);
  B(g, 56, 7, 11, 2, C.u5);
  line(g, 57, 14, 62, 7, C.u6);
  line(g, 59, 14, 64, 7, C.u7);
  B(g, 60, 8, 5, 2, C.b2);
  B(g, 59, 10, 7, 1, C.b2); // hat
  B(g, 61, 11, 4, 3, C.b6);
  P(g, 64, 12, C.b3); // face
  B(g, 59, 14, 7, 1, C.g2); // shoulders
  B(g, 54, 5, 1, 24, paint[0]);
  B(g, 68, 5, 1, 24, paint[0]); // door seams
  B(g, 56, 18, 3, 1, C.g6);
  B(g, 56, 19, 3, 1, C.g2); // handle
  B(g, 55, 21, 13, 2, stack ? C.b8 : C.black);
  B(g, 55, 23, 13, 1, paint[0]); // painted stripe
  if (!stack) {
    B(g, 70, 15, 9, 1, C.black);
    B(g, 52, 1, 18, 1, C.g5);
  } // hood stripe, roof rack
  dither(g, 61, 25, 7, 4, paint[0], 0.45);
  dither(g, 55, 26, 4, 3, C.b3, 0.4);
  P(g, 66, 17, paint[0]);
  P(g, 57, 4, paint[1]);
  // hood
  B(g, 70, 13, 9, 16, paint[2]);
  B(g, 70, 13, 9, 1, paint[4]);
  B(g, 70, 14, 9, 1, paint[3]);
  B(g, 70, 25, 9, 4, paint[1]);
  for (const x of [72, 74, 76]) {
    B(g, x, 17, 1, 6, paint[0]);
    P(g, x + 1, 17, paint[4]);
  }
  dither(g, 70, 22, 6, 3, paint[0], 0.3);
  B(g, 79, 15, 1, 13, C.g4);
  for (let y = 16; y < 28; y += 2) P(g, 79, y, C.g2); // grille edge
  B(g, 75, 18, 4, 5, C.black);
  B(g, 76, 19, 3, 3, C.yellow);
  P(g, 78, 19, C.pale); // headlamp
  B(g, 75, 28, 5, 4, C.black);
  B(g, 76, 29, 4, 2, C.g4);
  B(g, 76, 29, 4, 1, C.g6); // bumper
  // wheel wells and fenders
  for (const [ax, front] of [
    [16, false],
    [64, true],
  ]) {
    for (let dx = -12; dx <= 12; dx++) {
      const y = Math.round(37 - Math.sqrt(144 - dx * dx));
      if (y > 33) continue;
      B(g, ax + dx, y, 1, 34 - y, C.black);
      if (front) {
        B(g, ax + dx, y, 1, 2, paint[1]);
        P(g, ax + dx, y, paint[3]);
      } else if (y < 30) P(g, ax + dx, y, C.g3);
    }
  }
  B(g, 2, 29, 2, 5, C.black); // mud flap
  return c;
}

export function bakeWheels() {
  // 6 frames covering 60 degrees (the lug pattern repeats)
  const out = [];
  for (let f = 0; f < 6; f++) {
    const { c, g } = mk(20, 20),
      a0 = (f / 6) * (Math.PI / 3);
    oval(g, 10, 10, 10, 10, C.black);
    oval(g, 10, 10, 9, 9, C.g1);
    for (let k = 0; k < 12; k++) {
      const a = a0 + (k * Math.PI) / 6;
      P(g, 9.5 + Math.cos(a) * 8.6, 9.5 + Math.sin(a) * 8.6, C.g3);
    }
    oval(g, 10, 10, 6, 6, C.black);
    oval(g, 10, 10, 5, 5, C.g4);
    oval(g, 9.4, 9.4, 3.6, 3.6, C.g5);
    oval(g, 10, 10, 2, 2, C.g3);
    oval(g, 10, 10, 1, 1, C.g6);
    for (let k = 0; k < 6; k++) {
      const a = a0 + (k * Math.PI) / 3;
      P(g, 9.5 + Math.cos(a) * 3.6, 9.5 + Math.sin(a) * 3.6, C.g1);
    }
    P(g, 4, 5, C.g2);
    P(g, 5, 4, C.g2);
    P(g, 6, 3, C.g2);
    out.push(c);
  }
  return out;
}

export function bakeRock() {
  const { c, g } = mk(18, 16);
  oval(g, 9, 8, 9, 8, C.black);
  oval(g, 9, 8, 8, 7, C.g2);
  oval(g, 8, 7, 6.5, 5.5, C.g3);
  oval(g, 7, 6, 4.5, 3.6, C.g4);
  oval(g, 6, 5, 2.6, 2, C.g5, 0.6);
  line(g, 10, 4, 12, 9, C.g2);
  line(g, 12, 9, 10, 12, C.g2);
  P(g, 5, 10, C.g2);
  return c;
}

export function bakeCrate() {
  const { c, g } = mk(13, 10);
  B(g, 0, 0, 13, 10, C.black);
  B(g, 1, 1, 11, 8, C.b6);
  B(g, 1, 1, 11, 1, C.b7);
  B(g, 1, 4, 11, 1, C.b5);
  B(g, 1, 7, 11, 1, C.b5);
  B(g, 1, 1, 2, 8, C.b4);
  B(g, 10, 1, 2, 8, C.b4);
  B(g, 5, 3, 3, 4, C.red);
  B(g, 4, 4, 5, 2, C.red);
  P(g, 6, 2, C.red);
  P(g, 6, 7, C.red);
  P(g, 6, 4, C.pale);
  return c;
}

export function bakeNest() {
  const { c, g } = mk(34, 26);
  B(g, 22, 8, 3, 12, C.black);
  B(g, 23, 6, 2, 13, C.g3);
  B(g, 23, 6, 1, 13, C.g5); // mortar tube
  line(g, 24, 16, 29, 22, C.g2);
  line(g, 23, 16, 19, 22, C.g2); // bipod
  B(g, 9, 6, 7, 2, C.o1);
  B(g, 10, 3, 5, 3, C.o2); // cap
  B(g, 10, 8, 5, 4, C.b5);
  B(g, 10, 10, 5, 2, C.dred); // face, scarf
  B(g, 8, 12, 9, 9, C.o2);
  B(g, 8, 12, 2, 9, C.o3);
  B(g, 15, 13, 5, 2, C.o2);
  B(g, 19, 12, 2, 3, C.b5); // body, arm
  line(g, 9, 12, 16, 20, C.b2); // bandolier
  for (const [x, y] of [
    [1, 19],
    [12, 19],
    [23, 19],
  ]) {
    // sandbags
    oval(g, x + 5, y + 3.5, 6, 3.5, C.black);
    oval(g, x + 5, y + 3.5, 5, 2.6, C.b6);
    oval(g, x + 4, y + 2.6, 3, 1.2, C.b7);
  }
  return c;
}

export function bakeWarn() {
  const { c, g } = mk(13, 12);
  for (let y = 0; y < 12; y++) {
    const hw = Math.round(y / 2) + 1;
    B(g, 6 - hw, y, hw * 2 + 1, 1, C.black);
    if (y > 0 && y < 11) B(g, 7 - hw, y, hw * 2 - 1, 1, C.yellow);
  }
  B(g, 6, 3, 1, 5, C.black);
  P(g, 6, 9, C.black);
  return c;
}

export function bakeIcon() {
  // tiny truck for the HUD
  const { c, g } = mk(14, 8);
  B(g, 0, 3, 8, 3, C.b5);
  B(g, 0, 2, 8, 1, C.b7);
  B(g, 8, 0, 4, 6, C.r3);
  B(g, 9, 1, 2, 2, C.u6);
  B(g, 12, 3, 2, 3, C.r4);
  B(g, 1, 5, 4, 3, C.black);
  B(g, 9, 5, 4, 3, C.black);
  P(g, 2, 6, C.g4);
  P(g, 10, 6, C.g4);
  return c;
}

export function bakeHut() {
  const { c, g } = mk(64, 48);
  B(g, 8, 20, 46, 28, C.black);
  B(g, 9, 21, 44, 27, C.b6);
  for (let x = 13; x < 52; x += 5) B(g, x, 21, 1, 27, C.b5);
  dither(g, 9, 40, 44, 8, C.b4, 0.4);
  B(g, 15, 30, 11, 18, C.black);
  B(g, 16, 31, 9, 17, C.b3);
  P(g, 23, 40, C.yellow);
  B(g, 33, 28, 14, 11, C.black);
  B(g, 34, 29, 12, 9, C.yellow);
  B(g, 34, 29, 12, 2, C.pale);
  B(g, 39, 29, 1, 9, C.b3);
  B(g, 34, 33, 12, 1, C.b3);
  for (let y = 0; y < 22; y++) {
    // thatch
    const hw = 10 + y * 1.1,
      col = y % 4 === 0 ? C.b3 : y % 4 === 1 ? C.b7 : C.b6;
    B(g, 31 - hw, y, hw * 2, 1, col);
    P(g, 31 - hw, y, C.black);
    P(g, 31 + hw - 1, y, C.black);
    for (let x = Math.round(31 - hw) + 2; x < 31 + hw - 2; x += 3) if (hash(x * 3.1 + y) > 0.6) P(g, x, y, C.b4);
  }
  B(g, 6, 22, 52, 1, C.black);
  // oil drums
  for (const [x, col, hi] of [
    [52, C.red, C.r5],
    [58, C.u4, C.u6],
  ]) {
    B(g, x - 1, 35, 7, 13, C.black);
    B(g, x, 36, 5, 12, col);
    B(g, x, 36, 1, 12, hi);
    B(g, x, 39, 5, 1, C.black);
    B(g, x, 44, 5, 1, C.black);
  }
  return c;
}
