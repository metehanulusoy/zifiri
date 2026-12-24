/** The real display under the menus, to see whether messages keep clear of it. */
import { Camera } from '../src/render/camera.ts';
import { Hud } from '../src/render/hud/hud.ts';
import type { Sim } from '../src/sim/sim.ts';
import { touchLayout, type Rect, type TouchLayout } from '../src/input/layout.ts';

const hud = new Hud();
const cam = new Camera();
const canvas = document.createElement('canvas');
canvas.id = 'hud';
canvas.style.cssText = 'position:fixed;left:0;top:0;image-rendering:pixelated';

export function drawHud(sim: Sim, textSize: 0 | 1 | 2): void {
  if (!canvas.isConnected) document.body.prepend(canvas);
  const dpr = devicePixelRatio || 1;
  const touch = matchMedia('(pointer: coarse)').matches;
  // Read from the last picture, as the input layer does; before the first one its usual scale has to do.
  const dot = parseFloat(canvas.style.width) / canvas.width || Math.ceil(1.4 * dpr) / dpr;
  const { band, corner: seat } = touch ? thumbs(dpr, dot) : { band: 0, corner: { w: 0, h: 0 } };
  const [W, H] = [innerWidth * dpr, (innerHeight - band) * dpr];
  const lying = innerWidth >= innerHeight;
  const k = Math.max(1, Math.round((lying ? H : W) / (lying ? 270 : 292)));
  // The same sum as in src/render/screen.ts.
  let hs = Math.round(Math.max(k, Math.ceil(1.4 * dpr)) * [1, 1.5, 2][textSize]);
  while (hs > 1 && (W / hs < (lying ? 300 : 210) || H / hs < 150)) hs--;
  hud.resize(Math.floor(W / hs), Math.floor(H / hs));
  const { w, h, px } = hud.s;
  const css = hs / dpr;
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };
  const corner = { w: Math.ceil(seat.w / css), h: Math.ceil(seat.h / css) };
  hud.draw({ sim, cam, touch, css, corner, inset, time: 0, placing: false, bright: 0, key: () => 'R' });
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = `${w * css}px`;
  canvas.style.height = `${h * css}px`;
  const data = new Uint8ClampedArray(px.buffer as ArrayBuffer, px.byteOffset, w * h * 4);
  canvas.getContext('2d')!.putImageData(new ImageData(data, w, h), 0, 0);
}

let seats = '';

/** Outlines where the buttons for the thumbs will be. */
function thumbs(dpr: number, dot: number): TouchLayout {
  const inset = { top: 0, right: 0, bottom: 0, left: 0 };
  const l = touchLayout({ w: innerWidth, h: innerHeight, dpr, dot, inset }, 1, false);
  document.body.style.setProperty('--band', `${l.band}px`);
  const now = JSON.stringify(l);
  if (now === seats) return l;
  seats = now;
  document.querySelectorAll('.seat').forEach(e => e.remove());
  const ring = (c: { x: number; y: number }): Rect => ({
    ...{ x: c.x - l.radius, y: c.y - l.radius },
    ...{ w: 2 * l.radius, h: 2 * l.radius },
  });
  for (const r of [...Object.values(l.spots), ring(l.move), ring(l.aim)]) {
    const e = document.createElement('div');
    e.className = 'seat';
    e.style.cssText = `position:fixed;left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;outline:1px solid #777;outline-offset:-1px`;
    canvas.after(e);
  }
  return l;
}
