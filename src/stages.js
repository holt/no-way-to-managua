// Declarative stage data. Segment types are implemented in terrain.js.
import { THEMES } from './themes.js';

// A segment that involves chance (where the potholes fall, the shape of rough ground) draws on a random
// sequence of its own, started from its `seed`: the trailing hex number. Because no segment shares another's
// sequence, changing, adding or removing one leaves every other stretch of road exactly as it was.
// Change a segment's seed to reshuffle that segment alone. A new segment may leave the seed off: one is then
// worked out from its settings, so give it a seed of its own once you want its shape to hold still while you tune it.
const flat = (len) => ({ type: 'flat', len });
const bumps = (len, amp, wave) => ({ type: 'bumps', len, amp, wave });
const rough = (len, amp, seed) => ({ type: 'rough', len, amp, seed });
const potholes = (len, count, depth, width, seed) => ({ type: 'potholes', len, count, depth, width, seed });
const hill = (len, rise, amp = 0, seed) => ({ type: 'hill', len, rise, amp, seed });
const logs = (len, count, h, seed) => ({ type: 'logs', len, count, h, seed });
const pipes = (len, count, h, seed) => ({ type: 'pipes', len, count, h, seed });
const rockfall = (len, count, seed) => ({ type: 'rockfall', len, count, seed });
const crumble = (len) => ({ type: 'crumble', len });
const mud = (len, seed) => ({ type: 'mud', len, seed });
const bridge = (len, gaps, weak, seed) => ({ type: 'bridge', len, gaps, weak, seed });
const flare = (len) => ({ type: 'flare', len });
const ambush = (len, count, period, seed) => ({ type: 'ambush', len, count, period, seed });
// `next` is the board on the way out of town: where the road leads and how far it is
const town = (len, name, next = null) => ({ type: 'town', len, name, next });

export const STAGES = [
  {
    name: 'MUD FLATS',
    seed: 11,
    time: 75,
    music: ['drive', 0],
    hint: ['YOU ARE LEAVING PORVENIR.', 'EASY ON THE THROTTLE.', 'EVERY JOLT WAKES THE NITRO.'],
    theme: THEMES.jungle,
    segments: [
      // The run starts in town: a quiet street to learn the truck on before the road turns to mud.
      town(540, 'PORVENIR', { name: 'POZA RICA', miles: 218 }),
      flat(60),
      bumps(200, 2, 48),
      mud(160, 0x0000000b),
      potholes(260, 4, 3, 14, 0x1e09b787),
      rough(240, 3.25, 0xd2b79f5b),
      mud(140, 0x129ab8a0),
      bumps(220, 3, 40),
      potholes(240, 5, 4, 12, 0xc378f627),
      hill(160, 16),
      hill(160, -16),
      rough(200, 3, 0xe55257f0),
      mud(120, 0x4ade7d4b),
      potholes(140, 3, 4, 12, 0x8e9140dd),
      flat(220),
    ],
  },
  {
    name: 'CLIFF ROAD',
    seed: 23,
    time: 90,
    music: ['drive', 3],
    hint: ['WATCH FOR FALLING ROCK.', 'PALE ROAD CRUMBLES - KEEP MOVING.'],
    theme: THEMES.cliff,
    segments: [
      flat(140),
      hill(260, 40, 2, 0x00000017),
      rockfall(320, 3, 0x1a3a0d46),
      crumble(70),
      potholes(160, 3, 4, 12, 0xc378f633),
      hill(200, 30, 3, 0x0afb6412),
      rockfall(260, 3, 0x7087896d),
      crumble(80),
      flat(40),
      crumble(60),
      hill(240, -35, 3, 0xd244047b),
      rough(200, 4, 0x12271dc0),
      rockfall(300, 4, 0x77b3431b),
      bumps(160, 3, 36),
      hill(260, -35, 2, 0x20f22c08),
      crumble(70),
      rockfall(280, 3, 0x3b2c3937),
      rough(120, 3.5, 0x0a142e3a),
      flat(220),
    ],
  },
  {
    name: 'STORM CROSSING',
    seed: 37,
    time: 105,
    music: ['tense', 0],
    hint: ['STOP OR CREEP WHEN THE WIND GUSTS.', 'TAKE PALE PLANKS AT A RUN.'],
    theme: THEMES.storm,
    segments: [
      flat(140),
      rough(180, 2, 0x00000025),
      mud(120, 0xf860ab8b),
      bridge(620, 7, 4, 0x3c136f1d),
      flat(80),
      potholes(200, 3, 3, 14, 0xecf1aca4),
      bridge(820, 11, 6, 0x34741a83),
      rough(160, 3, 0x745733c8),
      bridge(460, 5, 3, 0x9260eb44),
      flat(220),
    ],
  },
  {
    name: 'SLIDE ZONE',
    seed: 41,
    time: 95,
    music: ['drive', -2],
    hint: ['CRAWL OVER THE DEBRIS.', 'AT THE FORK: UP = LONG, UNDER LOOSE ROCK,', 'DOWN = SHORT AND ROUGH.'],
    theme: THEMES.slide,
    segments: [
      flat(140),
      logs(240, 3, 4, 0x00000029),
      rough(200, 4, 0x47826e08),
      {
        type: 'fork',
        // The ledge: an easier surface than the debris below, but a longer way round, under loose rock,
        // and with stretches of edge that fall away if you dawdle.
        high: [
          hill(240, 44, 1.5, 0xad0e9363),
          bumps(320, 3, 40),
          rockfall(340, 3, 0xecf1aca8),
          crumble(70),
          rough(240, 3.25, 0x7087897f),
          rockfall(300, 3, 0xb06aa2c4),
          crumble(60),
          potholes(180, 3, 4, 13, 0xec7e11bc),
          hill(240, -44, 1.5, 0x34007f9b),
          flat(100),
        ],
        low: [
          logs(300, 5, 5, 0xad0e9363),
          rough(260, 5, 0xcee7f52c),
          potholes(240, 5, 5, 12, 0xe922025b),
          logs(200, 3, 5, 0x0afb6424),
        ],
      },
      crumble(70),
      logs(260, 4, 4, 0x527dd203),
      mud(120, 0x072bb9d7),
      rough(160, 4, 0x4ade7d69),
      logs(180, 2, 4, 0x68e834e5),
      flat(220),
    ],
  },
  {
    name: 'AMBUSH PASS',
    seed: 47,
    time: 85,
    music: ['tense', 2],
    hint: [
      'THEY HAVE THE ROAD RANGED.',
      'EVERY ROUND IS AIMED WHERE YOU ARE HEADING.',
      'CHANGE SPEED WHEN YOU HEAR ONE FIRED.',
      'STOP, AND THE CREW BEHIND FINDS YOU.',
    ],
    theme: THEMES.canyon,
    segments: [
      flat(140),
      rough(160, 2, 0x0000002f),
      ambush(520, 3, 150, 0x1e09b7ab),
      potholes(200, 3, 3, 14, 0x527dd209),
      ambush(620, 4, 130, 0x9a003fe8),
      bumps(200, 2, 44),
      ambush(520, 4, 115, 0xcaa4aff9),
      rough(200, 3, 0x6c44444c),
      ambush(600, 4, 120, 0xd1d069a7),
      potholes(160, 2, 4, 13, 0x95495fc3),
      ambush(540, 5, 105, 0x6fa053ad),
      flat(220),
    ],
  },
  {
    name: 'NIGHT FIELDS',
    seed: 53,
    time: 100,
    music: ['tense', -3],
    goal: 'well',
    hint: [
      'YOUR LAMPS ARE ALL YOU HAVE.',
      'THE WELL IS THROWING BURNING WRECKAGE.',
      'WATCH IT FALL. DO NOT BE UNDER IT.',
    ],
    // burning wreckage starts past `from`; a piece every `slow` steps there, every `fast` by the well
    debris: { from: 260, slow: 130, fast: 65 },
    theme: THEMES.night,
    segments: [
      flat(140),
      flare(120),
      pipes(260, 4, 4, 0x00000035),
      potholes(240, 5, 4, 12, 0xb4ade809),
      flare(100),
      rough(260, 4, 0xd68749d2),
      pipes(240, 4, 5, 0xf0c15701),
      mud(120, 0xa56f3ed5),
      flare(100),
      bumps(260, 3, 36),
      potholes(220, 5, 5, 12, 0xe9220267),
      pipes(200, 3, 5, 0x0afb6430),
      flare(100),
      rough(140, 4, 0x527dd20f),
      flare(100),
      flat(240),
    ],
  },
];
