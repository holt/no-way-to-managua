// Pure simulation of one stage attempt. No DOM, no audio: main.js reacts to world.events.
import { TUNE, TRUCKS } from './config.js';
import { STAGES } from './stages.js';
import { buildTerrain, mulberry32 } from './terrain.js';
import { createTruck, stepTruck } from './truck.js';
import { createCargo, stepCargo, bumpCargo } from './cargo.js';
import { initHazards, hazardOffset, stepHazards, gustAmp } from './hazards.js';

const stageRng = (stage) => mulberry32(stage.seed * 7919 + 1);

export function createWorld(stageIndex, route = 'low', truckId = 'revenant') {
  const stage = STAGES[stageIndex];
  const w = {
    stageIndex,
    stage,
    route,
    truckId,
    t: 0,
    timer: stage.time * 60,
    status: 'run',
    events: [],
    terrain: buildTerrain(stage, route),
    cargo: createCargo(),
    rng: stageRng(stage), // seeded, so a stage plays out the same way every attempt
  };
  w.hazards = initHazards(w.terrain);
  w.groundY = (x) => w.terrain.h(x) + hazardOffset(w.hazards, x, w.t);
  w.truck = createTruck(60, w.groundY, TRUCKS[truckId]);
  return w;
}

// Pick the fork branch. Only allowed before the truck reaches the sign.
export function setRoute(w, route) {
  const fx = w.terrain.forkX;
  if (fx == null || route === w.route || w.truck.x > fx - 40) return false;
  w.route = route;
  w.terrain = buildTerrain(w.stage, route);
  w.hazards = initHazards(w.terrain);
  w.rng = stageRng(w.stage); // so the road taken plays out the same however it was chosen
  return true;
}

export function stepWorld(w, input) {
  w.events.length = 0;
  if (w.status !== 'run') return;
  w.t++;
  stepHazards(w);

  const tr = w.truck,
    ter = w.terrain;
  const mud = ter.zoneAt(tr.x, 'mud'),
    bridge = ter.zoneAt(tr.x, 'bridge');
  const surf = {
    drag: mud ? 0.035 : TUNE.DRAG,
    traction: mud ? 0.7 : 1,
    wind: bridge ? -0.004 * gustAmp(w.t) : 0,
  };
  const jolt = stepTruck(tr, input, w.groundY, surf);
  stepCargo(w.cargo, jolt);
  if (bridge) {
    // A gust sends a ripple down the deck. The load feels it in proportion to the ripple under the truck
    // and to how fast the truck is riding over it, so the only safe way through a gust is at a crawl.
    const amp = gustAmp(w.t) * Math.sin((Math.PI * (tr.x - bridge.x0)) / (bridge.x1 - bridge.x0));
    if (amp > 0) bumpCargo(w.cargo, amp * (TUNE.GUST_SWAY + TUNE.GUST_SWAY_V * Math.abs(tr.vx)) * tr.spec.JOLT);
  }
  if (jolt > 0.3) w.events.push({ type: 'thud', power: jolt });

  w.timer--;
  if (w.cargo.exploded) {
    w.status = 'exploded';
    w.hazards.craters.push({ x: tr.x, r: 30, depth: 11 }); // the load takes a chunk of the road with it
  } else if (tr.x >= ter.finishX) w.status = 'clear';
  else if (w.timer <= 0) w.status = 'timeout';
}
