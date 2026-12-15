// Frame composition at 480x270. World units map to screen as X = wx*S - camX, Y = wy*S - camY.
// This module puts the layers in order; each layer is drawn by a module in render/.

import { H, S } from './config.js';
import { themeArt } from './art.js';
import { ctx, R, img } from './render/canvas.js';
import { drawBackdrop, drawWeather, drawDark } from './render/backdrop.js';
import { drawWater, drawTerrain, drawProps } from './render/ground.js';
import { drawDecos } from './render/scenery.js';
import { drawHazards, drawDebris } from './render/hazards.js';
import { drawTruck } from './render/truck.js';

export { initRender, setScale, art, rect, text, textW, textC } from './render/canvas.js';
export { drawBoom } from './render/effects.js';

// view: { camX, camY (pixels), t, particles, hideTruck, lightning, wellOut, braking }
export function drawWorld(w, v) {
  const th = w.stage.theme,
    A = themeArt(th),
    { camX, camY, t } = v;
  drawBackdrop(th, A, v.camXf ?? camX, v.camYf ?? camY, t, v.lightning); // unrounded camera for the scenery
  drawWater(w, camX, camY, t);
  drawTerrain(w, th, A, camX, camY, t);
  drawDecos(w, th, camX, camY, t, v.wellOut);
  drawProps(w, A, camX, camY, false);
  drawHazards(w, camX, camY, t);
  if (!v.hideTruck) drawTruck(w, th, camX, camY, t, v);
  for (const p of v.particles) {
    const x = p.x * S - camX,
      y = p.y * S - camY;
    if (p.img) img(p.img, x - p.img.width / 2, y - p.img.height / 2);
    else R(x, y, p.s, p.s, p.c);
  }
  drawProps(w, A, camX, camY, true);
  drawWeather(w, th, camX, camY, t);
  if (A.fg) {
    const off = Math.floor(camX * 1.6) % 720;
    ctx.drawImage(A.fg, -off, H - 26);
    ctx.drawImage(A.fg, 720 - off, H - 26);
  }
  if (th.dark) drawDark(w, camX, camY, t, v.wellOut);
  drawDebris(w, camX, camY, t); // over the darkness: it is its own light
}
