// Pure dynamic hazards: falling rocks, crumbling road, weak planks, swaying bridges, wind gusts.
import { bumpCargo } from './cargo.js';
import { TUNE } from './config.js';

export const GUST_PERIOD = 420;
export function gustAmp(t) {
  const p = t % GUST_PERIOD;
  return p >= 270 && p < 400 ? 3.5 * Math.sin((Math.PI * (p - 270)) / 130) : 0;
}
export const gustWarning = (t) => {
  const p = t % GUST_PERIOD;
  return p >= 200 && p < 400;
};

export function initHazards(terrain) {
  const of = (type) => terrain.hazards.filter((h) => h.type === type);
  return {
    rocks: of('rock').map((h) => ({ x: h.x, state: 'idle', timer: 0, y: 0, vy: 0 })),
    crumbles: of('crumble').map((h) => ({ x0: h.x0, x1: h.x1, t0: -1, drop: 0 })),
    weak: of('weak').map((h) => ({ x: h.x, w: h.w, stress: 0, broken: false, drop: 0 })),
    bridges: terrain.zones.filter((z) => z.type === 'bridge'),
    ambushes: terrain.zones
      .filter((z) => z.type === 'ambush')
      .map((z) => ({ x0: z.x0, x1: z.x1, period: z.period, cool: 50, shots: 0, idle: 0, rearCool: 0 })),
    shooters: of('shooter').map((h) => ({ x: h.x, flash: 0 })),
    shells: [],
    craters: [], // { x, r, depth }: holes blown in the ground
    debris: [],
    debrisCool: 90, // burning wreckage in the air: { tx, x0, t, T, seed }
    fires: [], // { x, t0 }: where a piece came down and is still burning (scenery)
  };
}

// Extra ground offset (positive = lower) from moving/broken things at world x.
export function hazardOffset(hz, x, t) {
  let off = 0;
  for (const b of hz.bridges) {
    if (x > b.x0 && x < b.x1) {
      const e = Math.sin((Math.PI * (x - b.x0)) / (b.x1 - b.x0));
      off += e * (5 + gustAmp(t) * Math.sin(x * 0.14 - t * 0.12));
    }
  }
  for (const k of hz.craters) {
    // a bowl with a slightly raised lip
    const u = Math.abs(x - k.x) / k.r;
    if (u < 1) off += k.depth * (1 - u * u);
    else if (u < 1.3) off -= k.depth * 0.14 * Math.sin(((u - 1) / 0.3) * Math.PI);
  }
  for (const c of hz.crumbles) {
    if (c.drop > 0 && x > c.x0 && x < c.x1) off += c.drop * Math.min(1, (x - c.x0) / 8, (c.x1 - x) / 8);
  }
  for (const k of hz.weak) {
    if (k.drop > 0 && x >= k.x && x <= k.x + k.w)
      off += k.drop * Math.min(1, (x - k.x + 1) / 2, (k.x + k.w - x + 1) / 2);
  }
  return off;
}

export const SHELL_TIME = 100; // frames a mortar round is in the air
export const SHELL_ARC = 70; // peak height of its arc, world units
export const REAR_IDLE = 30; // frames of crawling before a crew you have passed opens up on you
export const REAR_PERIOD = 75; // ...and how often it keeps firing while you sit there
export const SHELL_SCATTER = 10; // each round lands up to this far long or short of its aim point
export function shellPos(s, groundY, t = s.t) {
  const u = Math.max(0, Math.min(1, t / s.T));
  return { x: s.x0 + (s.tx - s.x0) * u, y: s.y0 + (groundY(s.tx) - s.y0) * u - 4 * SHELL_ARC * u * (1 - u) };
}

// Mortar crews range each round on where the truck will be if it holds its speed.
// Every third volley is a pair, bracketing that spot on one side.
function stepAmbush(w) {
  const hz = w.hazards,
    tr = w.truck;
  for (const s of hz.shooters) if (s.flash > 0) s.flash--;
  const fire = (from, aims) => {
    aims.forEach((aim, i) =>
      hz.shells.push({
        x0: from.x,
        y0: w.groundY(from.x) - 30,
        tx: aim + (w.rng() * 2 - 1) * SHELL_SCATTER,
        t: -i * 8,
        T: SHELL_TIME,
      }),
    );
    from.flash = 10;
    w.events.push({ type: 'shot', x: from.x, y: w.groundY(from.x) - 30 });
  };
  for (const z of hz.ambushes) {
    if (tr.x < z.x0 || tr.x > z.x1) {
      z.idle = 0;
      continue;
    }
    // Stopping to let a round land ahead is no refuge: the last crew you passed has you ranged too.
    z.idle = Math.abs(tr.vx) < 0.4 ? z.idle + 1 : 0;
    if (z.rearCool > 0) z.rearCool--;
    if (z.idle > REAR_IDLE && z.rearCool <= 0) {
      const passed = hz.shooters.filter((s) => s.x < tr.x - 20);
      if (passed.length) {
        fire(
          passed.reduce((a, b) => (b.x > a.x ? b : a)),
          [tr.x + tr.vx * SHELL_TIME],
        );
        z.rearCool = REAR_PERIOD;
      }
    }
    // No new volley in the last stretch of a zone. The count-down to the next one only runs short of that
    // stretch (the || stops before the --), so it waits there instead of running out unseen.
    if (tr.x > z.x1 - 70 || --z.cool > 0) continue;
    z.cool = z.period;
    const n = z.shots++,
      lead = Math.max(z.x0, Math.min(z.x1 + 30, tr.x + tr.vx * SHELL_TIME));
    const ahead = hz.shooters.filter((s) => s.x > tr.x - 20 && s.x < tr.x + 260);
    const from = (ahead.length ? ahead : hz.shooters).reduce((a, b) =>
      Math.abs(b.x - tr.x - 90) < Math.abs(a.x - tr.x - 90) ? b : a,
    );
    const targets = n % 3 === 2 ? [lead, lead + (z.shots % 2 ? 46 : -46)] : [lead];
    fire(from, targets);
  }
  for (const s of hz.shells) {
    if (++s.t < s.T) continue;
    s.done = true;
    const d = Math.abs(s.tx - tr.x),
      y = w.groundY(s.tx);
    if (d < 24) {
      tr.vx *= 0.6;
      bumpCargo(w.cargo, 45);
      w.events.push({ type: 'shellhit', x: s.tx, y });
    } else if (d < 46) {
      bumpCargo(w.cargo, 10);
      w.events.push({ type: 'shellnear', x: s.tx, y });
    } else w.events.push({ type: 'shellland', x: s.tx, y });
  }
  if (hz.shells.some((s) => s.done)) hz.shells = hz.shells.filter((s) => !s.done);
}

// Burning wreckage thrown up by the well and coming down on the road. Each piece is in plain sight all the
// way down and kills outright if it lands on the truck, so it has to be read and dodged by changing pace.
export const DEBRIS_TIME = 120,
  DEBRIS_H = 215,
  DEBRIS_DRIFT = 80,
  DEBRIS_HIT = 20,
  DEBRIS_NEAR = 30,
  DEBRIS_SCATTER = 12,
  DEBRIS_AIM_V = 0.8;
export function debrisPos(s, groundY, t = s.t) {
  const p = Math.max(0, Math.min(1, t / s.T));
  return { x: s.x0 + (s.tx - s.x0) * p, y: groundY(s.tx) - DEBRIS_H * (1 - p) };
}
function stepDebris(w) {
  const hz = w.hazards,
    tr = w.truck,
    cfg = w.stage.debris,
    end = w.terrain.finishX;
  for (const f of hz.fires) if (w.t - f.t0 > 300) f.done = true;
  if (hz.fires.some((f) => f.done)) hz.fires = hz.fires.filter((f) => !f.done);

  // Wreckage falls only between `from` and just short of the well, and the count-down to the next piece only
  // runs while the truck is in that stretch (the && chain stops before the -- otherwise).
  if (tr.x > cfg.from && tr.x < end - 60 && --hz.debrisCool <= 0) {
    const prog = Math.min(1, (tr.x - cfg.from) / (end - cfg.from)); // it comes down thicker nearer the well
    hz.debrisCool = Math.round((cfg.slow + (cfg.fast - cfg.slow) * prog) * (0.7 + 0.6 * w.rng()));
    // A truck making good speed has a piece coming down on where it will be; a crawling one is not singled out
    // (it could not get clear in time). Either way more falls at random on the road around and ahead.
    const fast = Math.abs(tr.vx) > DEBRIS_AIM_V;
    const stray = () => tr.x - 50 + w.rng() * 300;
    const aims = [fast ? tr.x + tr.vx * DEBRIS_TIME + (w.rng() * 2 - 1) * DEBRIS_SCATTER : stray()];
    if (w.rng() < 0.5) aims.push(stray());
    aims.forEach((tx, i) =>
      hz.debris.push({ tx, x0: tx + DEBRIS_DRIFT, t: -i * 14, T: DEBRIS_TIME, seed: Math.floor(w.rng() * 97) }),
    );
    w.events.push({ type: 'debris' });
  }
  for (const s of hz.debris) {
    if (++s.t < s.T) continue;
    s.done = true;
    const d = Math.abs(s.tx - tr.x),
      y = w.groundY(s.tx);
    hz.fires.push({ x: s.tx, t0: w.t });
    if (d < DEBRIS_HIT) {
      bumpCargo(w.cargo, 100);
      w.events.push({ type: 'debrishit', x: s.tx, y });
    } else if (d < DEBRIS_NEAR) {
      bumpCargo(w.cargo, 12);
      w.events.push({ type: 'debrisnear', x: s.tx, y });
    } else w.events.push({ type: 'debrisland', x: s.tx, y });
  }
  if (hz.debris.some((s) => s.done)) hz.debris = hz.debris.filter((s) => !s.done);
}

// How deep inside a crater world x is: 0 outside, 1 at the centre.
export function craterAt(hz, x) {
  let v = 0;
  for (const k of hz.craters) v = Math.max(v, 1 - Math.abs(x - k.x) / (k.r * 1.15));
  return v;
}

export function stepHazards(w) {
  const hz = w.hazards,
    tr = w.truck,
    half = TUNE.WB / 2;
  const wheels = [tr.x - half, tr.x + half];
  if (hz.ambushes.length) stepAmbush(w);
  if (w.stage.debris) stepDebris(w);

  for (const r of hz.rocks) {
    if (r.state === 'idle') {
      // Trigger for rocks the truck is approaching or under, never ones it has already passed.
      if (tr.x + 20 > r.x - 70 && r.x > tr.x - 30) {
        r.state = 'warn';
        r.timer = 50;
        w.events.push({ type: 'rockwarn' });
      }
    } else if (r.state === 'warn') {
      if (--r.timer <= 0) {
        r.state = 'fall';
        r.y = w.groundY(r.x) - 190;
        r.vy = 0;
      }
    } else if (r.state === 'fall') {
      r.vy += 0.15;
      r.y += r.vy;
      const top = Math.min(tr.rear.b, tr.front.b) - 13;
      if (Math.abs(r.x - tr.x) < 22 && r.y >= top) {
        r.state = 'done';
        tr.vx *= 0.5;
        bumpCargo(w.cargo, 50);
        w.events.push({ type: 'rockhit', x: r.x, y: r.y });
      } else if (r.y >= w.groundY(r.x) - 3) {
        r.state = 'done';
        w.events.push({ type: 'rockland', x: r.x, y: r.y });
      }
    }
  }

  for (const c of hz.crumbles) {
    if (c.t0 < 0) {
      if (wheels[1] > c.x0) {
        c.t0 = w.t;
        w.events.push({ type: 'crumble' });
      }
    } else {
      c.drop = Math.max(0, Math.min(7, (w.t - c.t0 - 30) * 0.08));
    }
  }

  for (const k of hz.weak) {
    if (k.broken) {
      if (k.drop < 5) k.drop++;
      continue;
    }
    const on = wheels.some((wx) => wx >= k.x && wx <= k.x + k.w);
    // A weak plank only holds if the wheel is across it quickly: the slower the wheel, the faster it gives.
    const load = on ? 1 - Math.abs(tr.vx) / TUNE.PLANK_FAST : 0;
    if (load > 0) {
      k.stress += load;
      if (k.stress > TUNE.PLANK_BREAK) {
        k.broken = true;
        w.events.push({ type: 'plank', x: k.x });
      }
    } else if (k.stress > 0) k.stress = Math.max(0, k.stress - 1);
  }
}
