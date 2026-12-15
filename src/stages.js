// Declarative stage data. Segment types are implemented in terrain.js.
import { THEMES } from './themes.js';

const flat = (len) => ({ type: 'flat', len });
const bumps = (len, amp, wave) => ({ type: 'bumps', len, amp, wave });
const rough = (len, amp) => ({ type: 'rough', len, amp });
const potholes = (len, count, depth, width) => ({ type: 'potholes', len, count, depth, width });
const hill = (len, rise, amp = 0) => ({ type: 'hill', len, rise, amp });
const logs = (len, count, h) => ({ type: 'logs', len, count, h });
const pipes = (len, count, h) => ({ type: 'pipes', len, count, h });
const rockfall = (len, count) => ({ type: 'rockfall', len, count });
const crumble = (len) => ({ type: 'crumble', len });
const mud = (len) => ({ type: 'mud', len });
const bridge = (len, gaps, weak) => ({ type: 'bridge', len, gaps, weak });
const flare = (len) => ({ type: 'flare', len });
const ambush = (len, count, period) => ({ type: 'ambush', len, count, period });
const town = (len, name) => ({ type: 'town', len, name });

export const STAGES = [
  {
    name: 'MUD FLATS', seed: 11, time: 75, music: ['drive', 0],
    hint: ['YOU ARE LEAVING PORVENIR.', 'EASY ON THE THROTTLE.', 'EVERY JOLT WAKES THE NITRO.'],
    theme: THEMES.jungle,
    segments: [
      // The run starts in town: a quiet street to learn the truck on before the road turns to mud.
      town(540, 'PORVENIR'), flat(60), bumps(200, 2, 48), mud(160), potholes(260, 4, 3, 14), rough(240, 3.25), mud(140),
      bumps(220, 3, 40), potholes(240, 5, 4, 12), hill(160, 16), hill(160, -16),
      rough(200, 3), mud(120), potholes(140, 3, 4, 12), flat(220),
    ],
  },
  {
    name: 'CLIFF ROAD', seed: 23, time: 90, music: ['drive', 3],
    hint: ['WATCH FOR FALLING ROCK.', 'PALE ROAD CRUMBLES - KEEP MOVING.'],
    theme: THEMES.cliff,
    segments: [
      flat(140), hill(260, 40, 2), rockfall(320, 3), crumble(70), potholes(160, 3, 4, 12), hill(200, 30, 3),
      rockfall(260, 3), crumble(80), flat(40), crumble(60), hill(240, -35, 3), rough(200, 4),
      rockfall(300, 4), bumps(160, 3, 36), hill(260, -35, 2),
      crumble(70), rockfall(280, 3), rough(120, 3.5), flat(220),
    ],
  },
  {
    name: 'STORM CROSSING', seed: 37, time: 105, music: ['tense', 0],
    hint: ['STOP OR CREEP WHEN THE WIND GUSTS.', 'TAKE PALE PLANKS AT A RUN.'],
    theme: THEMES.storm,
    segments: [
      flat(140), rough(180, 2), mud(120), bridge(620, 7, 4), flat(80), potholes(200, 3, 3, 14),
      bridge(820, 11, 6), rough(160, 3), bridge(460, 5, 3), flat(220),
    ],
  },
  {
    name: 'SLIDE ZONE', seed: 41, time: 95, music: ['drive', -2],
    hint: ['CRAWL OVER THE DEBRIS.', 'AT THE FORK: UP = LONG, UNDER LOOSE ROCK,', 'DOWN = SHORT AND ROUGH.'],
    theme: THEMES.slide,
    segments: [
      flat(140), logs(240, 3, 4), rough(200, 4),
      {
        type: 'fork',
        // The ledge: an easier surface than the debris below, but a longer way round, under loose rock,
        // and with stretches of edge that fall away if you dawdle.
        high: [
          hill(240, 44, 1.5), bumps(320, 3, 40), rockfall(340, 3), crumble(70), rough(240, 3.25),
          rockfall(300, 3), crumble(60), potholes(180, 3, 4, 13), hill(240, -44, 1.5), flat(100),
        ],
        low: [logs(300, 5, 5), rough(260, 5), potholes(240, 5, 5, 12), logs(200, 3, 5)],
      },
      crumble(70), logs(260, 4, 4), mud(120), rough(160, 4), logs(180, 2, 4), flat(220),
    ],
  },
  {
    name: 'AMBUSH PASS', seed: 47, time: 85, music: ['tense', 2],
    hint: ['THEY HAVE THE ROAD RANGED.', 'EVERY ROUND IS AIMED WHERE YOU ARE HEADING.', 'CHANGE SPEED WHEN YOU HEAR ONE FIRED.', 'STOP, AND THE CREW BEHIND FINDS YOU.'],
    theme: THEMES.canyon,
    segments: [
      flat(140), rough(160, 2), ambush(520, 3, 150), potholes(200, 3, 3, 14), ambush(620, 4, 130),
      bumps(200, 2, 44), ambush(520, 4, 115), rough(200, 3), ambush(600, 4, 120),
      potholes(160, 2, 4, 13), ambush(540, 5, 105), flat(220),
    ],
  },
  {
    name: 'NIGHT FIELDS', seed: 53, time: 100, music: ['tense', -3], goal: 'well',
    hint: ['YOUR LAMPS ARE ALL YOU HAVE.', 'THE WELL IS THROWING BURNING WRECKAGE.', 'WATCH IT FALL. DO NOT BE UNDER IT.'],
    // burning wreckage starts past `from`; a piece every `slow` steps there, every `fast` by the well
    debris: { from: 260, slow: 130, fast: 65 },
    theme: THEMES.night,
    segments: [
      flat(140), flare(120), pipes(260, 4, 4), potholes(240, 5, 4, 12), flare(100), rough(260, 4),
      pipes(240, 4, 5), mud(120), flare(100), bumps(260, 3, 36), potholes(220, 5, 5, 12),
      pipes(200, 3, 5), flare(100), rough(140, 4), flare(100), flat(240),
    ],
  },
];
