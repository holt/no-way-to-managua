// What the player sees and hears in answer to the simulation: particles, screen shake and sound effects.
// Nothing here changes the world; it only reads it and decorates the game's view of it (`g`).
import { PAL, TUNE } from './config.js';
import { art } from './render.js';
import { sfx, setEngine } from './audio.js';

// Particles live in world units; s is their size in screen pixels.
export function puff(g, x, y, n, colors, speed = 1, grav = 0.05, life = 30, size = 2) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2,
      v = Math.random() * speed;
    g.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - speed * 0.4,
      g: grav,
      life: life * (0.5 + Math.random()),
      c: colors[i % colors.length],
      s: 1 + Math.floor(Math.random() * size),
    });
  }
}

// One sound, puff of dust or shake of the screen for each thing the world reported this step.
export function reactToEvents(g, w) {
  const tr = w.truck;
  for (const e of w.events) {
    switch (e.type) {
      case 'thud':
        if (g.t - g.lastThud > 8) {
          g.lastThud = g.t;
          sfx.thud(e.power);
          g.shake = Math.max(g.shake, Math.min(7, e.power * 9));
          puff(g, tr.x - 12, tr.rear.y + 4, 8, w.stage.theme.dust, 0.9);
          puff(g, tr.x + 12, tr.front.y + 4, 6, w.stage.theme.dust, 0.9);
        }
        break;
      case 'rockwarn':
        sfx.warn();
        break;
      case 'rockland':
        sfx.rock();
        puff(g, e.x, e.y, 22, [PAL.g3, PAL.g5, PAL.b6], 1.8, 0.08, 34, 3);
        g.shake = Math.max(g.shake, 4);
        break;
      case 'rockhit':
        sfx.rock();
        puff(g, e.x, e.y, 30, [PAL.g3, PAL.g5, PAL.yellow, PAL.b6], 2.2, 0.08, 36, 3);
        g.shake = 11;
        break;
      case 'crumble':
        sfx.crumble();
        break;
      case 'debris':
        sfx.debris();
        break;
      case 'debrisland':
      case 'debrisnear':
      case 'debrishit': {
        const hit = e.type === 'debrishit',
          near = e.type === 'debrisnear';
        sfx.blast(hit ? 0.9 : near ? 0.6 : 0.35);
        puff(
          g,
          e.x,
          e.y - 2,
          hit ? 50 : 26,
          [PAL.yellow, PAL.orange, PAL.red, PAL.pale, PAL.g2],
          hit ? 3 : 2,
          0.09,
          40,
          2,
        );
        g.shake = Math.max(g.shake, hit ? 14 : near ? 8 : 3);
        break;
      }
      case 'shot':
        sfx.mortar();
        puff(g, e.x + 3, e.y, 8, [PAL.g4, PAL.g5, PAL.white], 0.6, -0.02, 30, 3);
        break;
      case 'shellland':
      case 'shellnear':
      case 'shellhit': {
        const hit = e.type === 'shellhit',
          near = e.type === 'shellnear';
        sfx.blast(hit ? 0.9 : near ? 0.7 : 0.45);
        puff(
          g,
          e.x,
          e.y - 2,
          hit ? 60 : 36,
          [PAL.yellow, PAL.orange, PAL.red, PAL.g2, PAL.b6, PAL.b3],
          hit ? 3.2 : 2.4,
          0.09,
          44,
          3,
        );
        g.shake = Math.max(g.shake, hit ? 14 : near ? 9 : 4);
        if (hit) g.flash = 2;
        break;
      }
      case 'plank':
        sfx.plank();
        puff(g, e.x + 4, w.groundY(e.x), 16, [PAL.b4, PAL.b6, PAL.b8], 1.3, 0.1, 40, 3);
        break;
    }
  }
}

// The truck's own noise and mess while it is being driven: engine note, exhaust, skid marks, wheel spray,
// the warning beep as the load gets lively, and lightning on the storm stage.
export function drivingEffects(g, w, input) {
  const tr = w.truck,
    v = w.cargo.v;
  setEngine(Math.abs(tr.vx) + (input.throttle ? 0.4 : 0), true);
  g.braking = input.brake || input.handbrake;
  if (input.throttle && g.t % 5 === 0)
    puff(g, tr.x + 4, tr.rear.b - 17, 1, [PAL.g3, PAL.g4, PAL.g5], 0.25, -0.02, 34, 3); // exhaust
  const speed = Math.abs(tr.vx);
  if (tr.skid) {
    // sliding on locked wheels: screech, dust, and marks left on the road
    if (g.t % 10 === 0) sfx.skid();
    for (const wh of [tr.rear, tr.front])
      if (wh.grounded) {
        const wx = tr.x + (wh === tr.rear ? -12 : 12);
        g.particles.push({ x: wx, y: wh.y + TUNE.R - 0.5, vx: 0, vy: 0, g: 0, life: 240, c: PAL.b1, s: 2 });
        puff(g, wx, wh.y + TUNE.R - 1, 2, w.stage.theme.dust, 1.1, 0.01, 26, 3);
      }
    g.shake = Math.max(g.shake, 2);
  }
  if (tr.rear.grounded && speed > 0.5 && g.t % 3 === 0) {
    // wheel spray
    const mud = w.terrain.zoneAt(tr.x, 'mud');
    puff(
      g,
      tr.x - 14,
      tr.rear.y + TUNE.R - 1,
      mud ? 2 : 1,
      mud ? [PAL.b2, PAL.b3, PAL.b4] : w.stage.theme.dust,
      0.4 + speed * 0.3,
      mud ? 0.09 : 0.01,
      mud ? 26 : 20,
      mud ? 3 : 2,
    );
  }
  if (v > 60 && g.t % Math.max(4, Math.round(30 - v / 4)) === 0) sfx.beep(v);
  if (w.stage.theme.rain && w.t % 331 === 120) g.flash = 5;
}

// The load going up: a fireball of sparks and earth, and the wheels and crates thrown clear.
export function explosion(g, w) {
  const tr = w.truck;
  g.boomAt = { x: tr.x, y: tr.rear.b - 6 };
  g.shake = 18;
  g.flash = 4;
  puff(
    g,
    tr.x,
    tr.rear.b - 6,
    140,
    [PAL.yellow, PAL.orange, PAL.red, PAL.g2, PAL.pale, PAL.b6, PAL.r3],
    4.5,
    0.08,
    80,
    4,
  );
  puff(g, tr.x, tr.rear.y + 6, 50, w.stage.theme.dirt, 3.4, 0.12, 70, 4); // clods of earth
  for (const dir of [-1, 1])
    g.particles.push({
      x: tr.x + dir * 12,
      y: tr.rear.y,
      vx: dir * (1.2 + Math.random()),
      vy: -3.5 - Math.random(),
      g: 0.1,
      life: 110,
      img: art().wheels[0],
    });
  for (let i = 0; i < 3; i++)
    g.particles.push({
      x: tr.x - 10 + i * 8,
      y: tr.rear.b - 10,
      vx: (Math.random() - 0.5) * 3,
      vy: -3 - Math.random() * 2,
      g: 0.1,
      life: 100,
      img: art().crate,
    });
}
