import { DAY, GAME } from '../../src/data/game.ts';
import { STRUCTURES, type StructureKind } from '../../src/data/structures.ts';
import type { ZombieKind } from '../../src/data/zombies.ts';
import { defaultSettings } from '../../src/app/settings.ts';
import { drawText } from '../../src/render/font.ts';
import { Stage, type StageView } from '../../src/render/stage.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { createState, openSim } from '../../src/sim/create.ts';
import { linkStructure } from '../../src/sim/gridmap.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState, type Structure } from '../../src/sim/state.ts';
import { logo } from '../../src/ui/art/logo.ts';
import { bayer, ink } from '../../src/ui/art/paint.ts';
import { targetStreet } from '../../src/world/street.ts';
import { flatten } from './photo.ts';

const T = 16;
/** Where the camera looks: the player left of the middle, the horde at the right edge. */
const VIEW = { x: 142 * T, y: 131.5 * T };
/** Dots of the picture. Link previews and GitHub want 1280 x 640. */
export const SOCIAL = { w: 320, h: 160, scale: 4 } as const;

const CROWD: readonly ZombieKind[] = [
  'walker',
  'walker',
  'runner',
  'walker',
  'armored',
  'walker',
  'spitter',
  'walker',
];

function build(sim: Sim): void {
  const { s } = sim;
  let id = 0;
  const put = (kind: StructureKind, x: number, y: number, rot = 0, angle = 0): void => {
    const { hp } = STRUCTURES[kind];
    // prettier-ignore
    const st: Structure = {
      id: id++, kind, x, y, rot, hp, on: true, powered: true, angle, fuel: 30, level: 1, uses: 8, t: 0, store: null,
    };
    s.structures.push(st);
    linkStructure(sim, st, true);
  };
  for (let y = 129; y < 139; y++) put(y < 134 ? 'barricade' : 'steelWall', 144, y, 1);
  for (let x = 131; x < 144; x++) put(x < 138 ? 'barricade' : 'steelWall', x, 139);
  for (let y = 129; y < 141; y++) put('barbed', 146, y, 1);
  put('projector', 142, 135, 0, 0.1);
  put('campfire', 138, 134);
}

function horde(sim: Sim, px: number, py: number): void {
  const { ai } = sim.rng;
  const { zombies: z } = sim.s;
  for (let k = 0; k < 130; k++) {
    const x = (152 + ai.range(-5, 6)) * T;
    const y = (133 + ai.range(-9, 9)) * T;
    const i = spawnZombie(sim, x, y, CROWD[ai.int(CROWD.length)], ZState.Chase);
    if (i < 0) return;
    z.angle[i] = Math.atan2(py - y, px - x) + ai.range(-0.3, 0.3);
    z.vx[i] = Math.cos(z.angle[i]) * 30;
    z.vy[i] = Math.sin(z.angle[i]) * 30;
    z.walked[i] = ai.range(0, 90);
  }
}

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

/** A night at the fire station, drawn by the game itself, with the name on the dark roof. */
export function socialPicture(): Uint32Array {
  const s = createState({ seed: 5, mode: 'story', difficulty: 'normal', day: 8 });
  const sim = openSim(s, targetStreet(), [], true);
  const { player: p } = s;
  s.t = DAY.dawn + DAY.day + DAY.dusk + DAY.night * 0.6;
  s.sky.now = s.sky.next = 'rain';
  build(sim);
  p.x = p.px = 141.6 * T;
  p.y = p.py = 132 * T;
  p.angle = 0.05;
  p.light.on = true;
  p.slots[0] = makeStack('pistol');
  horde(sim, p.x, p.y);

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
      sim.bus.emit(Ev.Tracer, p.x + 14, p.y, p.x + 130, p.y + 7, 7);
    }
    stage.draw(view, 1, 1 / 60);
    sim.bus.clear();
  }
  const px = flatten(stage, null);

  // Less and less light toward the name, in steps like every other light here.
  const steps = 8;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = Math.min(1, Math.max(0.04, (x - 70 + y * 0.12) / 105));
      px[y * w + x] = dim(px[y * w + x], Math.min(steps, Math.floor(k * steps + bayer(x, y))) / steps);
    }
  const name = logo(GAME.title, 2, 14, [false, true, false]);
  for (let y = 0; y < name.h; y++)
    for (let x = 0; x < name.w; x++) if (name.at(x, y) !== 0) px[(y + 30) * w + x + 12] = name.at(x, y);
  drawText({ w, h, px }, GAME.subtitle.tr.toLocaleUpperCase('tr'), 15, 102, ink('peach'), 2, ink('ink'));
  return px;
}
