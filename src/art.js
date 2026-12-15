// Procedural pixel art. Every image in the game is painted once, onto offscreen canvases, by the modules in art/.
// This module hands out the finished sets: the art shared by every stage, and the art for one theme.

import { PAL as C } from './config.js';
import { mulberry32 } from './terrain.js';
import { bakeTruck, bakeWheels, bakeRock, bakeCrate, bakeNest, bakeWarn, bakeIcon, bakeHut } from './art/objects.js';
import {
  bakeCloud,
  bakeFar,
  bakeHill,
  bakeTrees,
  bakeDirt,
  bakeSky,
  bakeForeground,
  bakeProps,
} from './art/scenery.js';

export { hash, bayer, mk, B, P, line, oval, clump, dither } from './art/paint.js';
export { palm } from './art/plants.js';

let shared = null;

export function sharedArt() {
  if (!shared) {
    const rnd = mulberry32(7);
    shared = {
      trucks: {
        revenant: bakeTruck([C.r1, C.r2, C.r3, C.r4, C.r5]),
        warlock: bakeTruck(['#4a3406', '#7a5a0c', '#b88a14', '#dcb02c', '#f6d868'], false),
      },
      wheels: bakeWheels(),
      rock: bakeRock(),
      crate: bakeCrate(),
      warn: bakeWarn(),
      nest: bakeNest(),
      icon: bakeIcon(),
      hut: bakeHut(),
    };
    shared.rnd = rnd;
  }
  return shared;
}

const themeCache = new Map();

export function themeArt(th) {
  let a = themeCache.get(th);
  if (!a) {
    const rnd = mulberry32(th.sky.length * 97 + th.kind.length * 13 + (th.rain ? 5 : 0));
    a = {
      sky: bakeSky(th),
      far: bakeFar(th, rnd),
      hill: bakeHill(th, rnd),
      trees: bakeTrees(th, rnd, 120, 34, 44, 92, th.trees, [th.trees[0], th.trees[0]], th.rockFar),
      near: bakeTrees(th, rnd, 170, th.kind === 'canyon' ? 22 : 15, 84, 150, th.near, th.trunk, th.rock),
      dirt: bakeDirt(th, rnd),
      props: bakeProps(th),
      fg: th.fg ? bakeForeground(th, rnd) : null,
      clouds: th.clouds
        ? [bakeCloud(rnd, th.clouds, 70), bakeCloud(rnd, th.clouds, 104), bakeCloud(rnd, th.clouds, 48)]
        : [],
    };
    themeCache.set(th, a);
  }
  return a;
}
