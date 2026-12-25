import { defaultSettings } from '../../src/app/settings.ts';
import { GAME } from '../../src/data/game.ts';
import { drawText } from '../../src/render/font.ts';
import { Stage, type StageView } from '../../src/render/stage.ts';
import { Ev } from '../../src/sim/bus.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { logo } from '../../src/ui/art/logo.ts';
import { bayer, ink } from '../../src/ui/art/paint.ts';
import { flatten } from './photo.ts';
import { crowd, openYard } from './yard.ts';

const T = 16;
/** Where the camera looks: the yard left of the middle, the horde on the right, the dark houses under the name. */
const VIEW = { x: 134 * T, y: 131.4 * T };
/** Dots of the picture. Link previews and GitHub want 1280 x 640. */
export const SOCIAL = { w: 640, h: 320, scale: 2 } as const;

/** The colour between the dark of the interface and itself. */
function dim(c: number, k: number): number {
  const dark = ink('ink', 0.8);
  let out = 0xff000000;
  for (let i = 0; i < 24; i += 8) {
    const d = (dark >>> i) & 255;
    out |= Math.round(d + (((c >>> i) & 255) - d) * k) << i;
  }
  return out >>> 0;
}

/** The night of the cover picture, drawn by the game itself, with the name over the dark side of the street. */
export function socialPicture(): Uint32Array {
  const sim = openYard('night', 'rain');
  const { player: p } = sim.s;
  crowd(sim, 152, 133, 4.5, 7, 85);
  crowd(sim, 140, 148, 9, 4.5, 105);
  spawnZombie(sim, 151 * T, 141 * T, 'boomer', ZState.Chase);
  spawnZombie(sim, 150 * T, 131 * T, 'giant', ZState.Chase);

  const stage = new Stage(sim);
  const { w, h } = SOCIAL;
  stage.resize(w, h);
  stage.look(0);
  stage.cam.jump(VIEW.x, VIEW.y);
  const view: StageView = {
    settings: defaultSettings(),
    calm: false,
    leadX: VIEW.x - p.x,
    leadY: VIEW.y - p.y,
    quality: 0,
    plan: null,
    key: '',
    text: 1,
    menu: null,
    aim: null,
    fire: 0,
  };
  // Rain, puddles and sparks need a moment; the last frame carries a shot.
  for (let k = 0; k < 90; k++) {
    if (k === 88) {
      sim.bus.emit(Ev.Shot, p.x, p.y, 7, p.angle, 0);
      sim.bus.emit(Ev.Tracer, p.x + 14, p.y, p.x + 130, p.y + 12, 7);
    }
    stage.draw(view, 1, 1 / 60);
    sim.bus.clear();
    // Behind the roof at the lower rim the game would draw them as red shapes.
    const { zombies: z } = sim.s;
    if (k === 0) for (let i = 0; i < z.n; i++) if (stage.cam.sy(z.x[i], z.y[i]) > h - 4) z.alive[i] = 0;
  }
  const px = flatten(stage, null);

  // Less and less light toward the name, in steps like every other light here.
  const steps = 8;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = Math.min(1, Math.max(0.1, (x - 110 + y * 0.12) / 150));
      px[y * w + x] = dim(px[y * w + x], Math.min(steps, Math.floor(k * steps + bayer(x, y))) / steps);
    }
  const name = logo(GAME.title, 3, 22, [false, true, false]);
  for (let y = 0; y < name.h; y++)
    for (let x = 0; x < name.w; x++) if (name.at(x, y) !== 0) px[(y + 14) * w + x + 18] = name.at(x, y);
  drawText({ w, h, px }, GAME.subtitle.tr.toLocaleUpperCase('tr'), 24, 126, ink('peach'), 3, ink('ink'));
  return px;
}
