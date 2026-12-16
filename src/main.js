// Boot, fixed-timestep loop, and the game state machine.
import { W, H, S, VIEW_W, GROUND_SY, LIVES, TUNE, TRUCKS, TRUCK_IDS } from './config.js';
import { STAGES } from './stages.js';
import { createWorld, stepWorld, setRoute } from './world.js';
import { initRender, setScale, drawWorld, drawBoom } from './render.js';
import { drawHUD, drawStateOverlay, drawTitle, drawSelect, drawMuted, setHudContext } from './hud.js';
import { reactToEvents, drivingEffects, explosion } from './feedback.js';
import { drawCutscene, CUTSCENE_FRAMES, CUES } from './cutscene.js';
import { initInput, held, pressed, endFrame } from './input.js';
import {
  initAudio,
  unlockAudio,
  sfx,
  setEngine,
  playMusic,
  preloadMusic,
  stopMusic,
  toggleMute,
  isMuted,
  suspendAudio,
  resumeAudio,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = initRender(canvas);
setHudContext(ctx);

const HI_KEY = 'no-way-to-managua-hi';
const OLD_HI_KEY = 'nitro-haul-hi'; // the game's earlier name: still read, so nobody's high score is lost
function loadHi() {
  try {
    // the old key is read only when there is nothing at all under the new one
    const saved = localStorage.getItem(HI_KEY) ?? localStorage.getItem(OLD_HI_KEY);
    return Number(saved) || 0;
  } catch {
    return 0;
  }
}
function saveHi() {
  if (game.practice || game.score <= game.hi) return; // practice runs never bank a score
  game.hi = game.score;
  try {
    localStorage.setItem(HI_KEY, String(game.hi));
  } catch {
    /* storage unavailable */
  }
}

// States: title, select, intro, confirm (quit dialog), play, paused, boom, late, clear, gameover, ending
export const game = {
  state: 'title',
  stateT: 0,
  t: 0,
  stage: 0,
  lives: LIVES,
  score: 0,
  hi: loadHi(),
  world: createWorld(0),
  camX: 0,
  camY: 0,
  particles: [],
  shake: 0,
  flash: 0,
  tally: null,
  lastThud: 0,
  boomAt: null,
  braking: false,
  practice: false,
  quitFrom: null,
  truckId: 'revenant',
};

function setState(s) {
  game.state = s;
  game.stateT = 0;
}

export function startStage(i) {
  const g = game;
  // a retry keeps the road you picked at the fork
  const route = i === g.stage && g.world?.stageIndex === i ? g.world.route : 'low';
  g.stage = i;
  g.world = createWorld(i, route, g.truckId);
  g.particles = [];
  g.camY = 0;
  g.shake = 0;
  g.flash = 0;
  stopMusic();
  setEngine(0, false);
  preloadMusic(`level${i + 1}`); // fetch and decode during the intro card
  setState('intro');
}

function newGame() {
  game.practice = false;
  game.lives = LIVES;
  game.score = 0;
  sfx.select();
  startStage(0);
}

function askQuit() {
  game.quitFrom = game.state;
  setEngine(0, false);
  setState('confirm');
}

function toTitle() {
  game.practice = false;
  game.world = createWorld(0);
  game.particles = [];
  stopMusic();
  playMusic('title', ['title', 0]);
  setState('title');
}

function play() {
  const g = game,
    w = g.world;
  if (pressed('up') && setRoute(w, 'high')) sfx.select();
  if (pressed('down') && setRoute(w, 'low')) sfx.select();
  const input = { throttle: held('throttle'), brake: held('brake'), handbrake: held('handbrake') };
  stepWorld(w, input);
  reactToEvents(g, w);
  drivingEffects(g, w, input);

  if (w.status === 'exploded') {
    stopMusic();
    setEngine(0, false);
    sfx.explode();
    explosion(g, w);
    setState('boom');
  } else if (w.status === 'timeout') {
    stopMusic();
    setEngine(0, false);
    sfx.over();
    setState('late');
  } else if (w.status === 'clear') {
    stopMusic();
    setEngine(0, false);
    sfx.clear();
    const time = Math.ceil(w.timer / 60) * 10,
      smooth = Math.round(100 - w.cargo.peak) * 5;
    g.tally = { time, smooth };
    g.score += time + smooth;
    saveHi(); // bank it now, so closing the tab mid-run doesn't lose it
    setState('clear');
  }
}

function update() {
  const g = game;
  g.t++;
  g.stateT++;
  if (pressed('mute')) {
    const muted = toggleMute();
    // the touch button lights up
    for (const el of document.querySelectorAll('[data-key="mute"]')) el.setAttribute('aria-pressed', String(muted));
  }
  g.shake *= 0.88;
  if (g.flash > 0) g.flash--;
  const go = pressed('start'),
    esc = pressed('quit');

  switch (g.state) {
    case 'title':
      if (go) {
        sfx.select();
        setState('select');
      }
      break;
    case 'select': {
      // pick a truck: left/right (or up/down) to switch, Enter to drive
      const step = (pressed('throttle') || pressed('down') ? 1 : 0) - (pressed('brake') || pressed('up') ? 1 : 0);
      if (step) {
        g.truckId = TRUCK_IDS[(TRUCK_IDS.indexOf(g.truckId) + step + TRUCK_IDS.length) % TRUCK_IDS.length];
        sfx.select();
      } else if (go && g.stateT > 10) newGame();
      else if (esc) toTitle();
      break;
    }
    case 'intro':
      if (esc) {
        askQuit();
        break;
      }
      // One-second guard so a stray press can't skip the stage hints.
      if (g.stateT > 170 || (g.stateT > 60 && go)) {
        playMusic(`level${g.stage + 1}`, g.world.stage.music);
        setState('play');
      }
      break;
    case 'play':
      if (esc) {
        askQuit();
        break;
      }
      if (go || pressed('pause')) {
        setEngine(0, false);
        setState('paused');
      } else play();
      break;
    case 'paused':
      if (esc) askQuit();
      else if (go || pressed('pause')) setState('play');
      break;
    case 'confirm': // quit dialog: Enter abandons the run, Escape goes back to where you were
      if (go && g.stateT > 10) {
        saveHi();
        toTitle();
      } else if (esc) setState(g.quitFrom);
      break;
    case 'boom':
    case 'late':
      if (g.stateT > 130) {
        if (--g.lives <= 0) {
          saveHi();
          sfx.over();
          setState('gameover');
        } else startStage(g.stage);
      }
      break;
    case 'clear':
      if (g.stateT > 300 || (g.stateT > 40 && go)) {
        if (g.stage + 1 < STAGES.length) startStage(g.stage + 1);
        else {
          g.score += g.lives * 1000;
          saveHi();
          setState('cutscene');
        }
      }
      break;
    case 'cutscene': {
      // The ending plays through on its own, with its few sounds on cue. Enter skips it, once it has had
      // a second to start; either way the final score follows.
      const cue = CUES[g.stateT];
      if (cue) sfx[cue[0]](...cue.slice(1));
      if (g.stateT >= CUTSCENE_FRAMES || (g.stateT > 60 && go)) {
        playMusic('title', ['title', 0]);
        setState('ending');
      }
      break;
    }
    case 'gameover':
    case 'ending':
      if (g.stateT > 40 && go) toTitle();
      break;
  }

  // Dust, smoke and skid marks stand still with the world while it is paused or the quit dialog is up.
  if (g.state !== 'paused' && g.state !== 'confirm') {
    for (const p of g.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.g;
      p.life--;
    }
    g.particles = g.particles.filter((p) => p.life > 0);
  }

  const w = g.world,
    tr = w.truck; // camera, in screen pixels
  g.camXf = Math.max(0, Math.min((w.terrain.length - VIEW_W) * S, tr.x * S - 168)); // exact, for smooth scenery
  g.camX = Math.round(g.camXf); // whole pixels, for the road and truck
  const targetY = ((tr.rear.y + tr.front.y) / 2 + TUNE.R) * S - GROUND_SY;
  g.camY = g.stateT < 2 && g.state !== 'play' ? targetY : g.camY + (targetY - g.camY) * 0.08;
}

function draw() {
  drawScreen();
  if (isMuted()) drawMuted(); // over everything, on every screen
}

function drawScreen() {
  const g = game,
    w = g.world;
  if (g.state === 'title') {
    drawTitle(g);
    return;
  }
  if (g.state === 'select') {
    drawSelect(g);
    return;
  }
  if (g.state === 'cutscene' || g.state === 'ending') {
    // the score card, when it comes, sits over the last frame of the ending
    drawCutscene(g.state === 'cutscene' ? g.stateT : CUTSCENE_FRAMES);
    if (g.state === 'ending') drawStateOverlay(g);
    return;
  }
  ctx.save();
  if (g.shake > 0.5)
    ctx.translate(Math.round((Math.random() - 0.5) * g.shake), Math.round((Math.random() - 0.5) * g.shake));
  const camY = Math.round(g.camY);
  drawWorld(w, {
    camX: g.camX,
    camY,
    camXf: g.camXf,
    camYf: g.camY,
    t: g.t,
    particles: g.particles,
    hideTruck: w.status === 'exploded',
    lightning: g.flash > 0,
    braking: g.state === 'play' && g.braking,
  });
  if (g.state === 'boom') drawBoom(g.boomAt.x * S - g.camX, g.boomAt.y * S - camY, g.stateT);
  ctx.restore();

  drawHUD(g);
  drawStateOverlay(g);
}

// How big to show the game, as a multiple of its 480x270. Returns [scale in CSS pixels, whether that lands
// each game pixel on a whole number of screen pixels].
//   On an ordinary screen: the largest whole number that fits, so every pixel is a crisp square.
//   On a dense screen (a phone, a retina display): whole *screen* pixels are enough for that, which allows
//   in-between sizes. If even the best of those would leave the game well short of filling the window, as on
//   a phone held sideways, fill the window exactly instead: at that density the unevenness cannot be seen.
export function chooseScale(width, height, dpr = 1) {
  const fill = Math.min(width / W, height / H);
  if (fill < 1) return [fill, false];
  if (dpr <= 1) return [Math.floor(fill), true];
  const snapped = Math.floor(fill * dpr + 1e-6) / dpr;
  return snapped >= fill * 0.92 ? [snapped, true] : [fill, false];
}

function fit() {
  const dpr = window.devicePixelRatio || 1,
    [s, crisp] = chooseScale(window.innerWidth, window.innerHeight, dpr);
  canvas.style.width = `${W * s}px`;
  canvas.style.height = `${H * s}px`;
  canvas.style.imageRendering = crisp ? '' : 'auto'; // an in-between size is smoothed, not left ragged
  setScale(Math.min(8, Math.ceil(s * dpr - 1e-6))); // back the canvas at real screen resolution, or just over
}
window.addEventListener('resize', fit);
fit();

initInput(unlockAudio);
// Switching to another tab (or minimising the window) silences the game and pauses a run in progress.
// Coming back restores the sound; the run waits on the pause card until the player resumes it.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (game.state === 'play') {
      setEngine(0, false);
      setState('paused');
    }
    suspendAudio();
  } else resumeAudio();
});
initAudio(); // created up front; it stays silent until the first key or click
playMusic('title', ['title', 0]); // loads and queues now, so it is ready the moment audio unlocks

// Practice shortcut: index.html?stage=3 jumps straight to that stage.
// Practice runs start with a fresh set of trucks and never touch the high score.
const jump = Number(new URLSearchParams(window.location?.search || '').get('stage'));
const pick = new URLSearchParams(window.location?.search || '').get('truck');
if (TRUCKS[pick]) game.truckId = pick; // optional: ?stage=3&truck=warlock
if (Number.isInteger(jump) && jump >= 1 && jump <= STAGES.length) {
  game.practice = true;
  game.lives = LIVES;
  game.score = 0;
  startStage(jump - 1);
}
// index.html?ending plays the ending cut-scene straight away (as a practice run: nothing is scored).
if (new URLSearchParams(window.location?.search || '').has('ending')) {
  game.practice = true;
  stopMusic();
  setState('cutscene');
}

const STEP = 1000 / 60;
let last = null,
  acc = 0;
function frame(now) {
  if (last == null) last = now;
  acc += Math.min(100, now - last);
  last = now;
  while (acc >= STEP) {
    update();
    endFrame();
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
