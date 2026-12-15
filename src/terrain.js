// Pure terrain generation: stage segments -> per-pixel heightmap + zones, hazards, decorations.
// Screen convention: y grows downward, so "higher ground" is a smaller y.
export const BASE_Y = 190;

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash2 = (n) => {
  const v = Math.sin(n * 91.7 + 13.3) * 24634.6345;
  return v - Math.floor(v);
}; // fixed scatter, independent of any seed
const env = (i, len, e = 24) => Math.max(0, Math.min(1, i / e, (len - 1 - i) / e));

function noiseLine(rng, len, amp, step = 16) {
  const n = Math.ceil(len / step) + 2;
  const pts = Array.from({ length: n }, () => (rng() * 2 - 1) * amp);
  const out = new Array(len);
  for (let i = 0; i < len; i++) {
    const k = Math.floor(i / step),
      f = (i % step) / step,
      s = (1 - Math.cos(Math.PI * f)) / 2;
    out[i] = (pts[k] * (1 - s) + pts[k + 1] * s) * env(i, len);
  }
  return out;
}

function slots(rng, len, count, margin = 20) {
  const span = (len - margin * 2) / count;
  return Array.from({ length: count }, (_, k) => Math.round(margin + span * (k + 0.3 + 0.4 * rng())));
}

// The seed for a segment that was not given one: worked out from the stage, the segment's own settings, and how
// many identical segments came before it. Nothing about its neighbours goes in, so they cannot disturb it.
function derivedSeed(stage, s, nth) {
  const { seed: _unused, ...settings } = s;
  let h = 0x811c9dc5;
  for (const ch of `${stage.seed}|${JSON.stringify(settings)}|${nth}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
  return h >>> 0;
}

export function buildTerrain(stage, route = 'low') {
  const hs = [],
    zones = [],
    hazards = [],
    decos = [];
  let y = BASE_Y,
    forkX = null;

  const segs = [];
  for (const s of stage.segments) {
    if (s.type === 'fork') segs.push({ type: 'forkmark', len: 0 }, ...s[route]);
    else segs.push(s);
  }

  const seen = new Map(); // identical unseeded segments so far, so that twins do not come out the same
  for (const s of segs) {
    const x0 = hs.length,
      len = s.len || 0;
    // Each segment has a random sequence of its own, so no segment's chance depends on what comes before it.
    let rng;
    if (s.seed != null) rng = mulberry32(s.seed);
    else {
      const k = JSON.stringify(s),
        nth = seen.get(k) || 0;
      seen.set(k, nth + 1);
      rng = mulberry32(derivedSeed(stage, s, nth));
    }
    const d = new Array(len).fill(0); // offsets added to y (positive = lower)
    let dy = 0;
    const dig = (cx, w, depth) => {
      for (let i = 0; i < w; i++) {
        const k = Math.round(cx - w / 2) + i;
        if (k >= 0 && k < len) d[k] += (depth * (1 - Math.cos((2 * Math.PI * (i + 0.5)) / w))) / 2;
      }
    };
    const mound = (cx, hw, h) => {
      for (let i = -hw; i <= hw; i++) {
        const k = cx + i;
        if (k >= 0 && k < len) d[k] -= h * Math.sqrt(1 - (i / (hw + 0.5)) ** 2);
      }
    };
    const addNoise = (amp) => noiseLine(rng, len, amp).forEach((v, i) => (d[i] += v));

    switch (s.type) {
      case 'flat':
        break;
      case 'forkmark':
        forkX = x0;
        decos.push({ type: 'sign', x: x0 });
        break;
      case 'bumps':
        for (let i = 0; i < len; i++) d[i] = -s.amp * Math.sin((2 * Math.PI * i) / s.wave) * env(i, len);
        break;
      case 'rough':
        addNoise(s.amp);
        break;
      case 'potholes':
        slots(rng, len, s.count).forEach((c) => dig(c, s.width, s.depth));
        break;
      case 'hill':
        for (let i = 0; i < len; i++) d[i] = (-s.rise * (1 - Math.cos((Math.PI * i) / len))) / 2;
        if (s.amp) addNoise(s.amp);
        dy = -s.rise;
        break;
      case 'logs':
      case 'pipes': {
        const hw = Math.round(s.h * 1.5);
        slots(rng, len, s.count, 30).forEach((c) => {
          mound(c, hw, s.h);
          decos.push({ type: s.type === 'logs' ? 'log' : 'pipe', x: x0 + c, h: s.h, hw });
        });
        break;
      }
      case 'rockfall':
        addNoise(s.amp ?? 1.5);
        slots(rng, len, s.count, 40).forEach((c) => hazards.push({ type: 'rock', x: x0 + c }));
        break;
      case 'crumble':
        hazards.push({ type: 'crumble', x0: x0 + 4, x1: x0 + len - 4 });
        break;
      case 'mud':
        addNoise(1);
        zones.push({ type: 'mud', x0, x1: x0 + len });
        break;
      case 'bridge':
        zones.push({ type: 'bridge', x0, x1: x0 + len });
        {
          // Weak planks must be taken at a run and gaps slowly, so the deck is kept whole for a truck length
          // either side of each weak plank: room to get up to speed, cross with both axles, and slow again.
          // A gap that falls inside that stretch is pushed out to its edge, or left out if it would crowd another.
          const CLEAR = 44,
            APART = 30;
          const gaps = slots(rng, len, s.gaps, 60),
            weak = slots(rng, len, s.weak, 80);
          const free = (c) => c > 20 && c < len - 20 && weak.every((k) => Math.abs(c - k) >= CLEAR);
          const kept = [];
          for (const g of gaps) {
            const k = weak.find((q) => Math.abs(g - q) < CLEAR);
            const tries = k == null ? [g] : g < k ? [k - CLEAR, k + CLEAR] : [k + CLEAR, k - CLEAR];
            const c = tries.find((q) => free(q) && kept.every((o) => Math.abs(o - q) >= APART));
            if (c != null) kept.push(c);
          }
          kept.forEach((c) => dig(c, 8, 3));
          weak.forEach((c) => hazards.push({ type: 'weak', x: x0 + c - 4, w: 8 }));
          zones[zones.length - 1].gaps = kept.map((c) => x0 + c);
        }
        break;
      case 'ambush': // ranged stretch of road: mortar crews at the roadside
        addNoise(s.amp ?? 2);
        zones.push({ type: 'ambush', x0, x1: x0 + len, period: s.period });
        slots(rng, len, s.count, 50).forEach((c) => hazards.push({ type: 'shooter', x: x0 + c }));
        break;
      case 'flare':
        decos.push({ type: 'flare', x: x0 + (len >> 1) });
        break;
      case 'town': {
        // A street through a poor town: a level, packed-dirt road with only a couple of shallow ruts, so a new
        // driver can find the throttle and watch the meter before the road turns bad. Everything is laid out
        // by fixed rule, not from the stage's random sequence, so the country beyond is unchanged by it.
        zones.push({ type: 'town', x0, x1: x0 + len });
        dig(Math.round(len * 0.56), 18, 1.5);
        dig(Math.round(len * 0.83), 16, 2);
        const ROW = [
          'hovel',
          'shack',
          'sign',
          'stilt',
          'laundry',
          'cantina',
          'stall',
          'chapel',
          'shack',
          'laundry',
          'hovel',
          'stilt',
          'shack',
          'hovel',
        ];
        // half-widths, world units
        const HALF = { sign: 16, hovel: 13, shack: 16, stilt: 18, laundry: 16, cantina: 21, stall: 14, chapel: 15 };
        const FOLK = {
          cantina: [
            ['man', -3],
            ['man', 15],
          ],
          stall: [
            ['woman', 2],
            ['hen', -17],
          ],
          chapel: [
            ['woman', 12],
            ['child', 17],
          ],
          stilt: [['child', -8]],
          hovel: [['hen', 16]],
          shack: [['man', 19]],
        };
        const folk = [];
        const edge = s.next ? 46 : 20; // room at the end of the street for the board that says how far it is
        let cx = 6;
        for (let k = 0; cx < len - 50; k++) {
          const kind = ROW[k % ROW.length],
            hw = HALF[kind],
            thin = cx > len * 0.7 ? 26 : 0; // the town peters out
          cx += hw;
          if (cx + hw > len - edge) break;
          decos.push(
            kind === 'sign' ? { type: 'townsign', x: x0 + cx, label: s.name } : { type: 'building', kind, x: x0 + cx },
          );
          for (const [who, dx] of FOLK[kind] || [])
            if (hash2(k * 5.3 + dx) > 0.25) folk.push({ type: 'folk', kind: who, x: x0 + cx + dx });
          cx += hw + 3 + Math.round(hash2(k * 2.9) * 7) + thin;
        }
        for (let px = 44; px < len - 30; px += 104)
          decos.push({ type: 'pole', x: x0 + px, next: px + 104 < len - 30 ? x0 + px + 104 : null });
        decos.push(...folk);
        if (s.next) decos.push({ type: 'milesign', x: x0 + len - 22, label: s.next.name, miles: s.next.miles });
        break;
      }
      default:
        throw new Error(`unknown segment type: ${s.type}`);
    }
    for (let i = 0; i < len; i++) hs.push(y + d[i]);
    y += dy;
  }

  const length = hs.length;
  const heights = Float32Array.from(hs);
  const h = (x) => {
    if (x <= 0) return heights[0];
    if (x >= length - 1) return heights[length - 1];
    const i = Math.floor(x),
      f = x - i;
    return heights[i] * (1 - f) + heights[i + 1] * f;
  };
  decos.push({ type: stage.goal || 'flag', x: length - 60 });
  const zoneAt = (x, type) => zones.find((z) => z.type === type && x >= z.x0 && x < z.x1) || null;
  return { length, heights, h, zones, hazards, decos, forkX, finishX: length - 110, zoneAt };
}
