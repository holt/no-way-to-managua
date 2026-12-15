// Keyboard + on-screen touch buttons, exposed as named actions.
const MAP = {
  ArrowRight: 'throttle',
  KeyD: 'throttle',
  KeyW: 'throttle',
  ArrowLeft: 'brake',
  KeyA: 'brake',
  KeyQ: 'brake',
  Space: 'handbrake',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Enter: 'start',
  KeyP: 'pause',
  KeyM: 'mute',
  KeyF: 'fullscreen',
  Escape: 'quit',
};
const down = new Set(),
  hit = new Set();

// Fullscreen. Browsers only allow it from inside the key or tap handler itself, so it is toggled right
// there instead of going through the game loop like the other actions.
const root = () => document.documentElement;
export const canFullscreen = () => !!(root()?.requestFullscreen || root()?.webkitRequestFullscreen);
export const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
export function toggleFullscreen() {
  if (!canFullscreen()) return;
  const el = root();
  const done = isFullscreen()
    ? (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    : (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
  done?.catch?.(() => {
    /* refused by the browser: stay as we are */
  });
}

export function initInput(onFirstInput) {
  const press = (k) => {
    if (!down.has(k)) hit.add(k);
    down.add(k);
    onFirstInput();
  };
  // Browsers keep audio locked until the player does something, so any key or click unlocks it -
  // that lets the title music start without having to leave the title screen.
  window.addEventListener('keydown', (e) => {
    const k = MAP[e.code];
    if (!k) {
      onFirstInput();
      return;
    }
    e.preventDefault();
    if (k === 'fullscreen') {
      if (!e.repeat) toggleFullscreen();
      onFirstInput();
    } else press(k);
  });
  window.addEventListener('pointerdown', () => onFirstInput());
  window.addEventListener('keyup', (e) => {
    const k = MAP[e.code];
    if (k) down.delete(k);
  });
  window.addEventListener('blur', () => down.clear());
  for (const el of document.querySelectorAll('[data-key]')) {
    const k = el.dataset.key;
    if (k === 'fullscreen') {
      // a tap only counts as permission once the finger lifts, so this one listens for the click
      if (canFullscreen()) el.addEventListener('click', () => toggleFullscreen());
      else el.hidden = true; // e.g. iPhone
      continue;
    }
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      press(k);
    });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, () => down.delete(k));
  }
}

export const held = (k) => down.has(k);
export const pressed = (k) => hit.has(k);
export const endFrame = () => hit.clear();
