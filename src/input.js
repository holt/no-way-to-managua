// Keyboard + on-screen touch buttons, exposed as named actions.
const MAP = {
  ArrowRight: 'throttle', KeyD: 'throttle', ArrowLeft: 'brake', KeyA: 'brake', Space: 'handbrake',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Enter: 'start', KeyP: 'pause', KeyM: 'mute', KeyN: 'skip', Escape: 'quit',
};
const down = new Set(), hit = new Set();

export function initInput(onFirstInput) {
  const press = (k) => { if (!down.has(k)) hit.add(k); down.add(k); onFirstInput(); };
  // Browsers keep audio locked until the player does something, so any key or click unlocks it -
  // that lets the title music start without having to leave the title screen.
  window.addEventListener('keydown', (e) => { const k = MAP[e.code]; if (k) { e.preventDefault(); press(k); } else onFirstInput(); });
  window.addEventListener('pointerdown', () => onFirstInput());
  window.addEventListener('keyup', (e) => { const k = MAP[e.code]; if (k) down.delete(k); });
  window.addEventListener('blur', () => down.clear());
  for (const el of document.querySelectorAll('[data-key]')) {
    const k = el.dataset.key;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); press(k); });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, () => down.delete(k));
  }
}

export const held = (k) => down.has(k);
export const pressed = (k) => hit.has(k);
export const endFrame = () => hit.clear();
