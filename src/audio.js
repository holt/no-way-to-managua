// WebAudio chip synth: square/triangle/noise voices, a step sequencer and SFX.
// Everything is a no-op until initAudio() succeeds (needs a user gesture; absent in tests).
let ac = null,
  master = null,
  noiseBuf = null,
  engine = null;
let muted = false,
  song = null,
  pending = null,
  step = 0,
  nextT = 0,
  timer = null;

const _ = null;
// Notes are semitone offsets from A. Short original loops.
const SONGS = {
  drive: {
    bpm: 126,
    hat: true,
    bass: [0, _, 0, 0, _, 0, 7, _, 0, _, 0, 0, _, 0, 10, _, 3, _, 3, 3, _, 3, 10, _, 5, _, 5, 5, _, 7, 8, 7],
    lead: [12, _, _, 15, _, 12, _, 10, _, _, 7, _, _, _, 10, _, 15, _, _, 17, _, 15, _, 12, _, 14, _, 12, _, 10, _, _],
  },
  tense: {
    bpm: 96,
    hat: false,
    bass: [0, _, _, 0, _, _, 1, _, 0, _, _, 0, _, _, 6, _, 0, _, _, 0, _, _, 1, _, 3, _, _, 1, _, _, 0, _],
    lead: [_, _, 12, _, _, _, 13, _, _, _, 12, _, _, 7, _, _, _, _, 12, _, _, _, 15, _, 13, _, _, _, 12, _, _, _],
  },
  title: {
    bpm: 108,
    hat: false,
    bass: [0, _, 0, 7, 0, _, 0, 7, 3, _, 3, 10, 3, _, 3, 10, 5, _, 5, 12, 5, _, 5, 12, 2, _, 2, 7, 3, _, 2, _],
    lead: [12, _, _, 15, _, 14, 12, _, 10, _, _, 7, _, _, _, _, 8, _, _, 12, _, 10, 8, _, 7, _, _, _, 5, _, 7, _],
  },
};

// Browsers start an audio context "suspended" until the player presses a key or clicks. We create
// it at load anyway, so music can be fetched, decoded and queued, and then begins the instant the
// first interaction resumes the context - instead of only starting to load at that point.
export function unlockAudio() {
  initAudio();
  if (ac && ac.state === 'suspended') ac.resume();
}
export const audioLocked = () => !ac || ac.state !== 'running';
export const musicState = () => ({
  context: ac ? ac.state : 'none',
  track: wanted,
  playing: !!source,
  synth: !!timer,
  decoded: [...tracks.keys()],
});

export function initAudio() {
  if (ac || typeof window === 'undefined') return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const osc = ac.createOscillator(),
    gain = ac.createGain();
  osc.type = 'square';
  osc.frequency.value = 40;
  gain.gain.value = 0;
  osc.connect(gain);
  gain.connect(master);
  osc.start();
  engine = { osc, gain };
  if (pending) {
    const p = pending;
    pending = null;
    playMusic(...p);
  }
}

function tone(type, freq, at, dur, vol, slideTo) {
  if (!ac) return;
  const t = ac.currentTime + at,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.setValueAtTime(vol, t + dur * 0.8);
  g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(at, dur, vol, cutoff, cutoffEnd) {
  if (!ac) return;
  const t = ac.currentTime + at,
    src = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  src.buffer = noiseBuf;
  src.loop = true;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(cutoff, t);
  if (cutoffEnd) f.frequency.exponentialRampToValueAtTime(cutoffEnd, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + dur + 0.02);
}

export const sfx = {
  thud: (p = 0.3) => noise(0, 0.08, Math.min(0.5, 0.15 + p * 0.4), 400),
  warn: () => {
    tone('square', 880, 0, 0.06, 0.12);
    tone('square', 660, 0.08, 0.06, 0.12);
  },
  beep: (v) => tone('square', 500 + v * 6, 0, 0.04, 0.1),
  rock: () => {
    noise(0, 0.25, 0.5, 900);
    tone('triangle', 90, 0, 0.2, 0.4, 40);
  },
  plank: () => {
    noise(0, 0.12, 0.4, 2000);
    tone('square', 220, 0, 0.1, 0.15, 80);
  },
  crumble: () => noise(0, 0.5, 0.25, 500),
  explode: () => {
    noise(0, 1.4, 0.9, 1200, 60);
    tone('triangle', 120, 0, 0.9, 0.6, 25);
  },
  clear: () => [0, 4, 7, 12, 16].forEach((n, i) => tone('square', 440 * 2 ** (n / 12), i * 0.09, 0.12, 0.15)),
  over: () => [7, 3, 0, -5].forEach((n, i) => tone('square', 220 * 2 ** (n / 12), i * 0.22, 0.25, 0.15)),
  mortar: () => {
    noise(0, 0.12, 0.45, 700);
    tone('triangle', 150, 0, 0.18, 0.4, 50);
    tone('square', 1500, 0.15, 1.4, 0.035, 320);
  }, // thump, then the whistle
  debris: () => {
    noise(0, 0.9, 0.12, 2400);
    tone('sawtooth', 900, 0, 1.3, 0.03, 180);
  }, // a falling, tearing hiss
  blast: (p = 0.6) => {
    noise(0, 0.5, p, 1000, 90);
    tone('triangle', 100, 0, 0.35, p * 0.7, 30);
  },
  skid: () => {
    noise(0, 0.2, 0.22, 3500);
    tone('square', 880, 0, 0.18, 0.05, 700);
  },
  select: () => tone('square', 990, 0, 0.05, 0.12),
};

export function setEngine(speed, on) {
  if (!ac) return;
  engine.osc.frequency.setTargetAtTime(38 + speed * 28, ac.currentTime, 0.05);
  engine.gain.gain.setTargetAtTime(on ? 0.05 : 0, ac.currentTime, 0.05);
}

function tick() {
  if (!song || !ac) return;
  const sl = 60 / song.bpm / 4;
  while (nextT < ac.currentTime + 0.15) {
    const at = Math.max(0, nextT - ac.currentTime);
    const b = song.bass[step % song.bass.length],
      l = song.lead[step % song.lead.length];
    if (b != null) tone('triangle', 110 * 2 ** ((b + song.tr) / 12), at, sl * 0.9, 0.3);
    if (l != null) tone('square', 220 * 2 ** ((l + song.tr) / 12), at, sl * 0.9, 0.06);
    if (song.hat && step % 4 === 2) noise(at, 0.03, 0.08, 6000);
    step++;
    nextT += sl;
  }
}

function startSynth(name, tr = 0) {
  song = { ...SONGS[name], tr };
  step = 0;
  nextT = ac.currentTime + 0.05;
  timer = setInterval(tick, 40);
}

// Recorded music. Drop a file at music/<track>.ogg or .mp3 (title, level1 ... level6) and it is used
// in place of the built-in chiptune for that screen; anything missing falls back to the synth.
const MUSIC_VOLUME = 0.7;
// Only the most recently requested track is kept decoded. A decoded track is raw audio, some 50 MB for a
// couple of minutes, so holding on to every one heard would cost hundreds of megabytes over a full run.
// Retrying a stage reuses its track; going anywhere else lets the old one go and decodes the new.
const tracks = new Map(); // track name -> Promise<AudioBuffer | null>
let musicGain = null,
  source = null,
  wanted = null;

function loadTrack(name) {
  for (const other of tracks.keys()) if (other !== name) tracks.delete(other);
  if (!tracks.has(name))
    tracks.set(
      name,
      (async () => {
        for (const ext of ['ogg', 'mp3']) {
          try {
            const res = await fetch(`music/${name}.${ext}`);
            if (res.ok) return await ac.decodeAudioData(await res.arrayBuffer());
          } catch {
            /* missing or undecodable: try the next format */
          }
        }
        return null;
      })(),
    );
  return tracks.get(name);
}

// Where the audible part of a track starts and ends, so playback and loops skip silent padding.
function audibleSpan(buf) {
  const data = buf.getChannelData(0);
  let a = 0,
    b = data.length - 1;
  while (a < b && Math.abs(data[a]) < 0.004) a++;
  while (b > a && Math.abs(data[b]) < 0.004) b--;
  return [Math.max(0, a / buf.sampleRate - 0.02), Math.min(buf.duration, b / buf.sampleRate + 0.05)];
}

export function preloadMusic(track) {
  if (ac) loadTrack(track);
}

let requests = 0; // counts calls to play or stop, so a load that finishes late can tell it has been overtaken

// track: file name to look for in music/. fallback: [songName, transpose] for the synth.
export function playMusic(track, fallback = null) {
  if (!ac) {
    pending = [track, fallback];
    return;
  }
  stopMusic();
  wanted = track;
  const request = ++requests;
  loadTrack(track).then((buf) => {
    // Only the latest request may start anything. Checking the track name alone is not enough: the same
    // track asked for twice while it loads would start twice, and the first copy could never be stopped.
    if (request !== requests) return;
    if (!buf) {
      if (fallback) startSynth(...fallback);
      return;
    }
    if (!musicGain) {
      musicGain = ac.createGain();
      musicGain.gain.value = MUSIC_VOLUME;
      musicGain.connect(master);
    }
    source = ac.createBufferSource();
    const [from, to] = audibleSpan(buf);
    source.buffer = buf;
    source.loop = true;
    source.loopStart = from;
    source.loopEnd = to;
    source.connect(musicGain);
    source.start(0, from);
  });
}

export function stopMusic() {
  requests++; // whatever is still loading no longer has anyone waiting for it
  pending = null;
  song = null;
  wanted = null;
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  if (source) {
    try {
      source.stop();
    } catch {
      /* already stopped */
    }
    source.disconnect();
    source = null;
  }
}

// A hidden tab goes silent: the whole context is suspended, so music holds its place and picks up where it
// left off. This is separate from the player's own mute, which is untouched.
let heldForHidden = false;
export function suspendAudio() {
  if (!ac || ac.state !== 'running') return; // never unlocked: nothing is sounding
  heldForHidden = true;
  ac.suspend();
}
export function resumeAudio() {
  if (!heldForHidden) return;
  heldForHidden = false;
  ac.resume();
}

export const isMuted = () => muted;

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
