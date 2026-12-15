// Boot, fixed-timestep loop, and the game state machine.
import { W, H, S, VIEW_W, GROUND_SY, PAL, LIVES, TUNE, TRUCKS, TRUCK_IDS } from './config.js';
import { STAGES } from './stages.js';
import { createWorld, stepWorld, setRoute } from './world.js';
import { initRender, setScale, drawWorld, drawBoom, art } from './render.js';
import { drawHUD, drawPlayBanners, drawCard, drawTitle, drawSelect, drawMuted, setHudContext } from './hud.js';
import { initInput, held, pressed, endFrame } from './input.js';
import { initAudio, unlockAudio, sfx, setEngine, playMusic, preloadMusic, stopMusic, toggleMute, isMuted, suspendAudio, resumeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = initRender(canvas);
setHudContext(ctx);

const HI_KEY = 'no-way-to-managua-hi';
const OLD_HI_KEY = 'nitro-haul-hi'; // the game's earlier name: still read, so nobody's high score is lost
function loadHi() {
  try { return Number(localStorage.getItem(HI_KEY)) || Number(localStorage.getItem(OLD_HI_KEY)) || 0; } catch { return 0; }
}
function saveHi() {
  if (game.practice || game.score <= game.hi) return; // practice runs never bank a score
  game.hi = game.score;
  try { localStorage.setItem(HI_KEY, String(game.hi)); } catch { /* storage unavailable */ }
}

// States: title, select, intro, confirm (quit dialog), play, paused, boom, late, clear, gameover, ending
export const game = {
  state: 'title', stateT: 0, t: 0, stage: 0, lives: LIVES, score: 0, hi: loadHi(),
  world: createWorld(0), camX: 0, camY: 0, particles: [], shake: 0, flash: 0, tally: null, lastThud: 0, boomAt: null, braking: false, practice: false, quitFrom: null, truckId: 'revenant',
};

function setState(s) { game.state = s; game.stateT = 0; }

export function startStage(i) {
  const g = game;
  const route = i === g.stage && g.world?.stageIndex === i ? g.world.route : 'low'; // a retry keeps the road you picked at the fork
  g.stage = i; g.world = createWorld(i, route, g.truckId); g.particles = []; g.camY = 0; g.shake = 0; g.flash = 0;
  stopMusic(); setEngine(0, false);
  preloadMusic(`level${i + 1}`); // fetch and decode during the intro card
  setState('intro');
}

function newGame() { game.practice = false; game.lives = LIVES; game.score = 0; sfx.select(); startStage(0); }

function askQuit() { game.quitFrom = game.state; setEngine(0, false); setState('confirm'); }

function toTitle() {
  game.practice = false;
  game.world = createWorld(0); game.particles = [];
  stopMusic(); playMusic('title', ['title', 0]);
  setState('title');
}

// Particles live in world units; s is their size in screen pixels.
function puff(x, y, n, colors, speed = 1, grav = 0.05, life = 30, size = 2) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = Math.random() * speed;
    game.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, g: grav,
      life: life * (0.5 + Math.random()), c: colors[i % colors.length], s: 1 + Math.floor(Math.random() * size),
    });
  }
}

function handleEvents(w) {
  const g = game, tr = w.truck;
  for (const e of w.events) {
    switch (e.type) {
      case 'thud':
        if (g.t - g.lastThud > 8) {
          g.lastThud = g.t; sfx.thud(e.power);
          g.shake = Math.max(g.shake, Math.min(7, e.power * 9));
          puff(tr.x - 12, tr.rear.y + 4, 8, w.stage.theme.dust, 0.9); puff(tr.x + 12, tr.front.y + 4, 6, w.stage.theme.dust, 0.9);
        }
        break;
      case 'rockwarn': sfx.warn(); break;
      case 'rockland': sfx.rock(); puff(e.x, e.y, 22, [PAL.g3, PAL.g5, PAL.b6], 1.8, 0.08, 34, 3); g.shake = Math.max(g.shake, 4); break;
      case 'rockhit': sfx.rock(); puff(e.x, e.y, 30, [PAL.g3, PAL.g5, PAL.yellow, PAL.b6], 2.2, 0.08, 36, 3); g.shake = 11; break;
      case 'crumble': sfx.crumble(); break;
      case 'debris': sfx.debris(); break;
      case 'debrisland': case 'debrisnear': case 'debrishit': {
        const hit = e.type === 'debrishit', near = e.type === 'debrisnear';
        sfx.blast(hit ? 0.9 : near ? 0.6 : 0.35);
        puff(e.x, e.y - 2, hit ? 50 : 26, [PAL.yellow, PAL.orange, PAL.red, PAL.pale, PAL.g2], hit ? 3 : 2, 0.09, 40, 2);
        g.shake = Math.max(g.shake, hit ? 14 : near ? 8 : 3);
        break;
      }
      case 'shot': sfx.mortar(); puff(e.x + 3, e.y, 8, [PAL.g4, PAL.g5, PAL.white], 0.6, -0.02, 30, 3); break;
      case 'shellland': case 'shellnear': case 'shellhit': {
        const hit = e.type === 'shellhit', near = e.type === 'shellnear';
        sfx.blast(hit ? 0.9 : near ? 0.7 : 0.45);
        puff(e.x, e.y - 2, hit ? 60 : 36, [PAL.yellow, PAL.orange, PAL.red, PAL.g2, PAL.b6, PAL.b3], hit ? 3.2 : 2.4, 0.09, 44, 3);
        g.shake = Math.max(g.shake, hit ? 14 : near ? 9 : 4);
        if (hit) g.flash = 2;
        break;
      }
      case 'plank': sfx.plank(); puff(e.x + 4, w.groundY(e.x), 16, [PAL.b4, PAL.b6, PAL.b8], 1.3, 0.1, 40, 3); break;
    }
  }
}

function play() {
  const g = game, w = g.world;
  if (pressed('up') && setRoute(w, 'high')) sfx.select();
  if (pressed('down') && setRoute(w, 'low')) sfx.select();
  const input = { throttle: held('throttle'), brake: held('brake'), handbrake: held('handbrake') };
  stepWorld(w, input);
  handleEvents(w);

  const tr = w.truck, v = w.cargo.v;
  setEngine(Math.abs(tr.vx) + (input.throttle ? 0.4 : 0), true);
  g.braking = input.brake || input.handbrake;
  if (input.throttle && g.t % 5 === 0) puff(tr.x + 4, tr.rear.b - 17, 1, [PAL.g3, PAL.g4, PAL.g5], 0.25, -0.02, 34, 3); // exhaust
  const speed = Math.abs(tr.vx);
  if (tr.skid) { // sliding on locked wheels: screech, dust, and marks left on the road
    if (g.t % 10 === 0) sfx.skid();
    for (const wh of [tr.rear, tr.front]) if (wh.grounded) {
      const wx = tr.x + (wh === tr.rear ? -12 : 12);
      g.particles.push({ x: wx, y: wh.y + TUNE.R - 0.5, vx: 0, vy: 0, g: 0, life: 240, c: PAL.b1, s: 2 });
      puff(wx, wh.y + TUNE.R - 1, 2, w.stage.theme.dust, 1.1, 0.01, 26, 3);
    }
    g.shake = Math.max(g.shake, 2);
  }
  if (tr.rear.grounded && speed > 0.5 && g.t % 3 === 0) { // wheel spray
    const mud = w.terrain.zoneAt(tr.x, 'mud');
    puff(tr.x - 14, tr.rear.y + TUNE.R - 1, mud ? 2 : 1, mud ? [PAL.b2, PAL.b3, PAL.b4] : w.stage.theme.dust, 0.4 + speed * 0.3, mud ? 0.09 : 0.01, mud ? 26 : 20, mud ? 3 : 2);
  }
  if (v > 60 && g.t % Math.max(4, Math.round(30 - v / 4)) === 0) sfx.beep(v);
  if (w.stage.theme.rain && w.t % 331 === 120) g.flash = 5;

  if (w.status === 'exploded') {
    stopMusic(); setEngine(0, false); sfx.explode();
    g.boomAt = { x: tr.x, y: tr.rear.b - 6 }; g.shake = 18; g.flash = 4;
    puff(tr.x, tr.rear.b - 6, 140, [PAL.yellow, PAL.orange, PAL.red, PAL.g2, PAL.pale, PAL.b6, PAL.r3], 4.5, 0.08, 80, 4);
    puff(tr.x, tr.rear.y + 6, 50, w.stage.theme.dirt, 3.4, 0.12, 70, 4); // clods of earth
    for (const dir of [-1, 1]) g.particles.push({ x: tr.x + dir * 12, y: tr.rear.y, vx: dir * (1.2 + Math.random()), vy: -3.5 - Math.random(), g: 0.1, life: 110, img: art().wheels[0] });
    for (let i = 0; i < 3; i++) g.particles.push({ x: tr.x - 10 + i * 8, y: tr.rear.b - 10, vx: (Math.random() - 0.5) * 3, vy: -3 - Math.random() * 2, g: 0.1, life: 100, img: art().crate });
    setState('boom');
  } else if (w.status === 'timeout') {
    stopMusic(); setEngine(0, false); sfx.over();
    setState('late');
  } else if (w.status === 'clear') {
    stopMusic(); setEngine(0, false); sfx.clear();
    const time = Math.ceil(w.timer / 60) * 10, smooth = Math.round(100 - w.cargo.peak) * 5;
    g.tally = { time, smooth }; g.score += time + smooth;
    saveHi(); // bank it now, so closing the tab mid-run doesn't lose it
    setState('clear');
  }
}

function update() {
  const g = game;
  g.t++; g.stateT++;
  if (pressed('mute')) {
    const muted = toggleMute();
    for (const el of document.querySelectorAll('[data-key="mute"]')) if (el.dataset.key === 'mute') el.setAttribute?.('aria-pressed', String(muted)); // the touch button lights up
  }
  g.shake *= 0.88;
  if (g.flash > 0) g.flash--;
  const go = pressed('start'), esc = pressed('quit');

  switch (g.state) {
    case 'title': if (go) { sfx.select(); setState('select'); } break;
    case 'select': { // pick a truck: left/right (or up/down) to switch, Enter to drive
      const step = (pressed('throttle') || pressed('down') ? 1 : 0) - (pressed('brake') || pressed('up') ? 1 : 0);
      if (step) { g.truckId = TRUCK_IDS[(TRUCK_IDS.indexOf(g.truckId) + step + TRUCK_IDS.length) % TRUCK_IDS.length]; sfx.select(); }
      else if (go && g.stateT > 10) newGame();
      else if (esc) toTitle();
      break;
    }
    case 'intro':
      if (esc) { askQuit(); break; }
      // One-second guard so a stray press can't skip the stage hints.
      if (g.stateT > 170 || (g.stateT > 60 && go)) { playMusic(`level${g.stage + 1}`, g.world.stage.music); setState('play'); }
      break;
    case 'play':
      if (esc) { askQuit(); break; }
      if (go || pressed('pause')) { setEngine(0, false); setState('paused'); } else play(); break;
    case 'paused': if (esc) askQuit(); else if (go || pressed('pause')) setState('play'); break;
    case 'confirm': // quit dialog: Enter abandons the run, Escape goes back to where you were
      if (go && g.stateT > 10) { saveHi(); toTitle(); }
      else if (esc) setState(g.quitFrom);
      break;
    case 'boom': case 'late':
      if (g.stateT > 130) {
        if (--g.lives <= 0) { saveHi(); sfx.over(); setState('gameover'); } else startStage(g.stage);
      }
      break;
    case 'clear':
      if (g.stateT > 300 || (g.stateT > 40 && go)) {
        if (g.stage + 1 < STAGES.length) startStage(g.stage + 1);
        else { g.score += g.lives * 1000; saveHi(); setState('ending'); }
      }
      break;
    case 'gameover': case 'ending': if (g.stateT > 40 && go) toTitle(); break;
  }

  for (const p of g.particles) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.life--; }
  g.particles = g.particles.filter((p) => p.life > 0);

  const w = g.world, tr = w.truck; // camera, in screen pixels
  g.camXf = Math.max(0, Math.min((w.terrain.length - VIEW_W) * S, tr.x * S - 168)); // exact, for smooth scenery
  g.camX = Math.round(g.camXf);                                                      // whole pixels, for the road and truck
  const targetY = ((tr.rear.y + tr.front.y) / 2 + TUNE.R) * S - GROUND_SY;
  g.camY = g.stateT < 2 && g.state !== 'play' ? targetY : g.camY + (targetY - g.camY) * 0.08;
}

function draw() {
  drawScreen();
  if (isMuted()) drawMuted(); // over everything, on every screen
}

function drawScreen() {
  const g = game, w = g.world;
  if (g.state === 'title') { drawTitle(g); return; }
  if (g.state === 'select') { drawSelect(g); return; }
  ctx.save();
  if (g.shake > 0.5) ctx.translate(Math.round((Math.random() - 0.5) * g.shake), Math.round((Math.random() - 0.5) * g.shake));
  const camY = Math.round(g.camY);
  drawWorld(w, {
    camX: g.camX, camY, camXf: g.camXf, camYf: g.camY, t: g.t, particles: g.particles,
    hideTruck: w.status === 'exploded', lightning: g.flash > 0, wellOut: g.state === 'ending', braking: g.state === 'play' && g.braking,
  });
  if (g.state === 'boom') drawBoom(g.boomAt.x * S - g.camX, g.boomAt.y * S - camY, g.stateT);
  ctx.restore();

  drawHUD(g);
  const st = w.stage;
  switch (g.state) {
    case 'play': drawPlayBanners(g); break;
    case 'intro':
      drawCard([[`STAGE ${g.stage + 1}`, PAL.yellow], [st.name], ...st.hint.map((h) => [h, PAL.g5]), [`${TRUCKS[g.truckId].name}  -  TRUCKS LEFT: ${g.lives}`, PAL.orange]], 78);
      break;
    case 'paused': drawCard([['PAUSED', PAL.yellow], ['ENTER   RESUME', PAL.g5], ['ESC     QUIT TO TITLE', PAL.g5]]); break;
    case 'confirm':
      drawCard([['QUIT TO THE TITLE SCREEN?', PAL.red], ['THIS RUN WILL BE LOST.', PAL.g5], ['ENTER   YES, QUIT', PAL.yellow], ['ESC     NO, KEEP DRIVING', PAL.yellow]]);
      break;
    case 'boom': if (g.stateT > 50) drawCard([['THE LOAD WENT UP', PAL.red]]); break;
    case 'late': drawCard([['TOO LATE', PAL.red], ['THE FIELD IS LOST', PAL.g5]]); break;
    case 'clear':
      drawCard([
        ['STAGE CLEAR', PAL.yellow], [`TIME BONUS    ${g.tally.time}`], [`SMOOTH BONUS  ${g.tally.smooth}`],
        [`SCORE  ${g.score}`, PAL.orange],
      ], 88);
      break;
    case 'gameover':
      drawCard([['GAME OVER', PAL.red], [`SCORE  ${g.score}`], ['PRESS ENTER', PAL.g5]]);
      break;
    case 'ending':
      drawCard([
        ['THE BLAST SNUFFED THE FIRE', PAL.yellow], ['THE WELL IS SAVED.'], [`TRUCKS BONUS  ${g.lives} = ${g.lives * 1000}`, PAL.g5],
        [`FINAL SCORE  ${g.score}`, PAL.orange], ['PRESS ENTER', PAL.g5],
      ], 40);
      break;
  }
}

function fit() {
  const fitS = Math.min(window.innerWidth / W, window.innerHeight / H);
  const s = fitS >= 1 ? Math.floor(fitS) : fitS; // whole-number scale whenever the window allows it
  canvas.style.width = `${W * s}px`; canvas.style.height = `${H * s}px`;
  setScale(Math.min(8, s * (window.devicePixelRatio || 1))); // back the canvas at real screen resolution
}
window.addEventListener('resize', fit);
fit();

initInput(unlockAudio);
// Switching to another tab (or minimising the window) silences the game and pauses a run in progress.
// Coming back restores the sound; the run waits on the pause card until the player resumes it.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (game.state === 'play') { setEngine(0, false); setState('paused'); }
    suspendAudio();
  } else resumeAudio();
});
initAudio();                      // created up front; it stays silent until the first key or click
playMusic('title', ['title', 0]); // loads and queues now, so it is ready the moment audio unlocks

// Practice shortcut: index.html?stage=3 jumps straight to that stage.
// Practice runs start with a fresh set of trucks and never touch the high score.
const jump = Number(new URLSearchParams(window.location?.search || '').get('stage'));
const pick = new URLSearchParams(window.location?.search || '').get('truck');
if (TRUCKS[pick]) game.truckId = pick; // optional: ?stage=3&truck=warlock
if (jump >= 1 && jump <= STAGES.length) { game.practice = true; game.lives = LIVES; game.score = 0; startStage(jump - 1); }

const STEP = 1000 / 60;
let last = null, acc = 0;
function frame(now) {
  if (last == null) last = now;
  acc += Math.min(100, now - last); last = now;
  while (acc >= STEP) { update(); endFrame(); acc -= STEP; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
