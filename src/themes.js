// Per-stage art direction: colour ramps (dark -> light) and which scenery painters to use.
import { PAL as C } from './config.js';

export const THEMES = {
  jungle: {
    kind: 'jungle', sky: [C.u5, C.u6, C.u7, C.u8], sun: { x: 372, y: 62, r: 13, c: C.pale, glow: C.u8 },
    clouds: [C.white, C.u7], far: [C.t2, C.t3, C.t4], snow: C.u8, haze: C.u7,
    hill: [C.n3, C.n4, C.n5], trees: [C.n1, C.n2, C.n3], near: [C.n2, C.n4, C.n6], trunk: [C.b2, C.b4],
    dirt: [C.b2, C.b3, C.b4, C.b6], grass: [C.n3, C.n5, C.n6, C.n7], dust: [C.b6, C.b7], fg: [C.n1, C.n2],
    blades: true, ambient: 'birds',
  },
  cliff: {
    kind: 'cliff', sky: [C.p2, C.p3, C.mag, C.orange, C.yellow], sun: { x: 360, y: 150, r: 20, c: C.pale, glow: C.yellow },
    clouds: [C.p5, C.mag], far: [C.p1, C.p2, C.p3], haze: C.orange,
    hill: [C.r1, C.r2, C.r3], trees: [C.p1, C.r1, C.r2], near: [C.b1, C.r2, C.r4], trunk: [C.b1, C.b3],
    dirt: [C.g1, C.g2, C.g3, C.g5], grass: [C.b4, C.b6, C.b7, C.b8], dust: [C.b7, C.b8], fg: null,
    blades: false, ambient: 'dust',
  },
  storm: {
    kind: 'jungle', sky: [C.g1, C.g2, C.g3, C.g4], clouds: [C.g3, C.g1], stormClouds: true,
    far: [C.u2, C.u3, C.u4], haze: C.g4,
    hill: [C.t1, C.t2, C.t3], trees: [C.u1, C.n1, C.n2], near: [C.n1, C.n2, C.n4], trunk: [C.b1, C.b3],
    dirt: [C.b1, C.b2, C.b3, C.b5], grass: [C.o1, C.o2, C.o3, C.o4], dust: [C.u7, C.g5], fg: [C.u1, C.n1],
    blades: true, rain: true,
  },
  slide: {
    kind: 'slide', sky: [C.b6, C.b7, C.b8, C.white], sun: { x: 110, y: 58, r: 12, c: C.white, glow: C.b8 },
    clouds: [C.white, C.b8], far: [C.o1, C.o2, C.o3], haze: C.b8,
    hill: [C.o2, C.o3, C.o4], trees: [C.n2, C.n3, C.o3], near: [C.n2, C.n4, C.o4], trunk: [C.b2, C.b5],
    dirt: [C.b2, C.b3, C.b4, C.b6], grass: [C.b4, C.b5, C.b7, C.o4], dust: [C.b6, C.b7], fg: [C.b1, C.b2],
    blades: true, ambient: 'leaves',
  },
  canyon: {
    kind: 'canyon', sky: [C.u4, C.u5, C.u6, C.b8], sun: { x: 250, y: 46, r: 11, c: C.white, glow: C.pale },
    clouds: [C.white, C.u7], far: [C.p2, C.p3, C.p4], haze: C.b8,
    hill: [C.b3, C.b5, C.b6],                                   // sandstone mesas on the horizon
    trees: [C.o1, C.o2, C.o3], rockFar: [C.b2, C.b3, C.b4],     // tree line: scrub, with shadowed buttes
    near: [C.n2, C.o3, C.o4], rock: [C.b3, C.b5, C.b7], trunk: [C.b1, C.b3],
    dirt: [C.b2, C.b3, C.b5, C.b7], grass: [C.b5, C.b6, C.b7, C.b8], dust: [C.b7, C.b8], fg: null,
    blades: false, ambient: 'dust',
  },
  night: {
    kind: 'oil', sky: [C.u1, C.u1, C.u2, C.u3], moon: { x: 96, y: 60, r: 11 }, stars: true,
    far: [C.u1, C.u2, C.u3], haze: C.u2,
    hill: [C.u1, C.u2, C.u3], trees: [C.u1, C.g1, C.g2], near: [C.u1, C.g2, C.g3], trunk: [C.g1, C.g3],
    dirt: [C.b1, C.b2, C.b3, C.b4], grass: [C.o1, C.o2, C.o3, C.o4], dust: [C.b5, C.b6], fg: null,
    blades: true, dark: true, ambient: 'fireflies',
  },
};
