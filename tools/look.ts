/**
 * Pictures of the running game in the real town, without a browser. Several places go on one sheet.
 *   node tools/look.ts out.png "at=133,126 hour=14; at=155,133 hour=22 turn=1 sky=rain day=5 hud" [columns] [scale] [WxH]
 * Words of a place: at=x,y (tiles), hour, day, turn 0-7, sky, seed, run=seconds, hud, text=2, light
 * (flashlight on), night=0-3 (how much the setting brightens the dark), dead=n (names on the wall of the base).
 */
import { ticksAt } from '../src/app/address.ts';
import { defaultSettings } from '../src/app/settings.ts';
import type { WeatherKind } from '../src/data/weather.ts';
import { createState, openSim } from '../src/sim/create.ts';
import { step, SYSTEMS } from '../src/sim/index.ts';
import { idleInput } from '../src/sim/input.ts';
import { equip } from '../src/sim/kit.ts';
import { nightLength } from '../src/sim/time.ts';
import type { Sim } from '../src/sim/sim.ts';
import { Hud } from '../src/render/hud/hud.ts';
import { Stage, Stock, type StageView } from '../src/render/stage.ts';
import { generateTown } from '../src/world/town.ts';
import { keyName } from './lib/keys.ts';
import { flatten } from './lib/photo.ts';
import { savePng } from './lib/png.ts';

const [, , file = 'plans/look.png', places = 'at=133,126 hour=14', columns = '2', scale = '2', size = '480x270'] =
  process.argv;
const [W, H] = size.split('x').map(Number);
const stock = new Stock();
stock.horde.warm(1e9);

function words(text: string): Map<string, string> {
  return new Map(
    text
      .trim()
      .split(/\s+/)
      .map(w => {
        const [k, v = '1'] = w.split('=');
        return [k, v];
      }),
  );
}

function open(q: Map<string, string>): Sim {
  const seed = Number(q.get('seed') ?? 1234);
  const day = Number(q.get('day') ?? 1);
  const s = createState({ seed, mode: 'story', difficulty: 'normal', day });
  const sim = openSim(s, generateTown(seed), SYSTEMS, true);
  if (day > 1) equip(sim, day);
  s.t = ticksAt(Number(q.get('hour') ?? 14), nightLength(s));
  sim.debug.god = true;
  const at = q.get('at');
  if (at) {
    const [x, y] = at.split(',').map(v => Number(v) * 16);
    Object.assign(s.player, { x, y, px: x, py: y });
  }
  if (q.has('light')) s.player.light.on = true;
  for (let k = 0; k < Number(q.get('dead') ?? 0); k++) s.base.wall.push({ who: k * 3, role: 'cook', day: k + 1 });
  return sim;
}

function picture(q: Map<string, string>): Uint32Array {
  const sim = open(q);
  const stage = new Stage(sim, stock);
  stage.resize(W, H);
  stage.look(Number(q.get('turn') ?? 0));
  const view: StageView = {
    settings: { ...defaultSettings(), nightLight: Number(q.get('night') ?? 0) as 0 | 1 | 2 | 3 },
    calm: false,
    leadX: 0,
    leadY: 0,
    quality: 0,
    plan: null,
    key: 'E',
    text: q.get('text') === '2' ? 2 : 1,
    menu: null,
    aim: null,
    fire: 0,
  };
  const frames = Math.round(Number(q.get('run') ?? 1.5) * 60);
  const sky = q.get('sky') as WeatherKind | undefined;
  for (let k = 0; k < frames; k++) {
    if (sky) sim.s.sky.now = sim.s.sky.next = sky;
    sim.input = idleInput();
    step(sim);
    stage.draw(view, 1, 1 / 60);
    sim.bus.clear();
  }
  let hud: Hud | null = null;
  if (q.has('hud')) {
    hud = new Hud();
    hud.resize(W, H);
    hud.draw({
      sim,
      cam: stage.cam,
      touch: false,
      css: 4,
      corner: { w: 0, h: 0 },
      inset: { top: 0, right: 0, bottom: 0, left: 0 },
      time: 1,
      placing: false,
      bright: 0,
      key: keyName,
    });
  }
  return flatten(stage, hud);
}

const list = places
  .split(';')
  .map(p => p.trim())
  .filter(Boolean);
const cols = Math.min(Number(columns), list.length);
const rows = Math.ceil(list.length / cols);
const sheet = new Uint32Array(cols * W * rows * H).fill(0xff000000);
list.forEach((text, i) => {
  const px = picture(words(text));
  const x0 = (i % cols) * W;
  const y0 = Math.floor(i / cols) * H;
  for (let y = 0; y < H; y++) sheet.set(px.subarray(y * W, y * W + W), (y0 + y) * cols * W + x0);
});
savePng(file, sheet, cols * W, rows * H, Number(scale));
console.log(file, `${list.length} pictures`);
