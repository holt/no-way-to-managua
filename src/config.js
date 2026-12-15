// Global constants: title, screen size, palette, physics tuning.
export const TITLE = 'NO WAY TO MANAGUA';
export const TITLE_LINES = ['NO WAY TO', 'MANAGUA']; // how the logo is stacked on the title screen
// Screen is 480x270 pixels; the simulation works in world units drawn at S pixels each.
export const W = 480,
  H = 270,
  HUD_H = 26,
  S = 2;
export const VIEW_W = W / S;
export const GROUND_SY = 205; // screen row the camera keeps the road on
export const LIVES = 3;

// Fixed palette of shaded ramps. Everything on screen uses these colours.
export const PAL = {
  black: '#0a0a12',
  white: '#f4f4f0',
  g1: '#1c1c28',
  g2: '#34343f',
  g3: '#55555f',
  g4: '#7f7f88',
  g5: '#aeaeb6',
  g6: '#d8d8dc',
  b1: '#24120a',
  b2: '#3e2212',
  b3: '#5c341a',
  b4: '#7e4a24',
  b5: '#a36a36',
  b6: '#c8935a',
  b7: '#e6c08a',
  b8: '#f6e2b8',
  r1: '#5a1c10',
  r2: '#8a2e16',
  r3: '#b8481c',
  r4: '#dc6a2a',
  r5: '#f29a4e',
  dred: '#7c1410',
  red: '#d42c1c',
  mag: '#b04060',
  orange: '#f87c1c',
  yellow: '#fcd838',
  pale: '#fff2a0',
  n1: '#06200e',
  n2: '#0c3418',
  n3: '#145024',
  n4: '#1e7030',
  n5: '#3a9838',
  n6: '#6cc048',
  n7: '#a8e060',
  o1: '#2c3410',
  o2: '#4a5418',
  o3: '#6e7a22',
  o4: '#9aa63a',
  u1: '#080818',
  u2: '#101034',
  u3: '#1a2458',
  u4: '#28408c',
  u5: '#3c64c8',
  u6: '#6c9cf0',
  u7: '#a4d0fc',
  u8: '#d8f0ff',
  t1: '#0c2c30',
  t2: '#164a4c',
  t3: '#22706c',
  t4: '#48a090',
  p1: '#1c0c2c',
  p2: '#3a1848',
  p3: '#5c2c70',
  p4: '#8a4c98',
  p5: '#c080b8',
};

// Physics runs at a fixed 60 Hz; all values are per-step in pixels.
export const TUNE = {
  G: 0.25, // gravity on wheels
  K: 0.08, // suspension spring
  C: 0.3, // suspension damper
  REST: 2, // chassis rides this far above wheel centre
  WB: 24, // wheelbase
  R: 5, // wheel radius
  ACCEL: 0.03,
  DRAG: 0.0125,
  BRAKE: 0.04,
  HBRAKE: 0.12,
  STOP_V: 0.4, // handbrake above this speed throws the load forward...
  STOP_JOLT: 0.16, // ...by this much per step,
  STOP_JOLT_V: 0.11, // plus this much per unit of speed: the faster you were going, the worse it is
  REV_JOLT: 1.6, // slamming into reverse at speed is this much worse than the handbrake
  PLANK_FAST: 1.2, // at this speed or more a weak plank takes no strain at all
  PLANK_BREAK: 3, // strain a weak plank can take: a wheel must cross at about 0.85 or faster
  GUST_SWAY: 0.05, // a gusting bridge shakes the load by this much per step at full ripple, even parked,
  GUST_SWAY_V: 0.18, // plus this much per unit of speed: riding the ripple fast is what sets it off
  COAST: 2.5, // engine braking: drag is multiplied by this whenever the throttle is released
  SKID_V: 1.2, // handbrake above this speed locks the wheels and the truck slides
  SKID: 0.06, // deceleration while sliding (less than HBRAKE: locked tyres grip worse)
  SLOPE_G: 0.05,
  MAXV: 2.4,
  MAXREV: -0.8,
  // Cargo volatility
  SAFE: 0.1, // jolts below this are harmless
  GAIN: 5, // meter gain per unit of excess jolt
  GAIN2: 6, // extra, quadratic, for hard hits
  DECAY: 0.1, // meter bleed per calm step
};

// The two trucks. Each overrides part of TUNE; JOLT scales how much of every bump reaches the cargo.
// stats are 1-5 pips for the selection screen.
export const TRUCKS = {
  warlock: {
    id: 'warlock',
    name: 'WARLOCK',
    blurb: 'QUICK OFF THE LINE. RATTLES.',
    ACCEL: 0.036,
    MAXV: 2.7,
    BRAKE: 0.034,
    HBRAKE: 0.11,
    SKID: 0.05,
    JOLT: 1.2,
    stats: { SPEED: 5, PICKUP: 4, BRAKES: 2, SPRINGS: 2 },
  },
  revenant: {
    id: 'revenant',
    name: 'REVENANT',
    blurb: 'SLOWER. SOAKS UP THE ROAD.',
    ACCEL: 0.027,
    MAXV: 2.2,
    BRAKE: 0.05,
    HBRAKE: 0.14,
    SKID: 0.075,
    JOLT: 0.85,
    stats: { SPEED: 3, PICKUP: 3, BRAKES: 4, SPRINGS: 4 },
  },
};
export const TRUCK_IDS = ['warlock', 'revenant'];
