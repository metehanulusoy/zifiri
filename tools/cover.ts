/**
 * The scene of the cover picture, drawn by the game itself.
 *   node tools/cover.ts out.png [clear|rain|snow|fog|storm] [day|dusk|night|red] [turn 0-7] [480x270]
 */
import { defaultSettings } from '../src/app/settings.ts';
import type { WeatherKind } from '../src/data/weather.ts';
import { Hud } from '../src/render/hud/hud.ts';
import { Stage, type StageView } from '../src/render/stage.ts';
import { Ev } from '../src/sim/bus.ts';
import { collectLamps } from '../src/sim/light.ts';
import { spawnZombie } from '../src/sim/spawn.ts';
import { ZState } from '../src/sim/state.ts';
import { keyName } from './lib/keys.ts';
import { photo } from './lib/photo.ts';
import { crowd, openYard, type When } from './lib/yard.ts';

const [, , file = 'plans/cover.png', sky = 'rain', time = 'night', turn = '0', size = '480x270'] = process.argv;
const when = time as When;
const T = 16;
const [W, H] = size.split('x').map(Number);

const sim = openYard(when, sky as WeatherKind);
const { player: p } = sim.s;
if (when !== 'day') {
  crowd(sim, 152, 133, 4.5, 7, 85);
  crowd(sim, 140, 148, 9, 4.5, 105);
  spawnZombie(sim, 151 * T, 141 * T, 'boomer', ZState.Chase);
  spawnZombie(sim, 150 * T, 131 * T, 'giant', ZState.Chase);
}

const stage = new Stage(sim);
stage.resize(W, H);
stage.look(Number(turn));
stage.cam.jump(139 * T, 136 * T);
const view: StageView = {
  settings: defaultSettings(),
  calm: false,
  leadX: 0,
  leadY: 0,
  quality: 0,
  plan: null,
  key: 'E',
  text: 1,
  menu: null,
  aim: null,
  fire: 0,
};
// A second of life first, so that smoke, rain and puddles are there; the last frame carries a shot.
view.leadX = (137.5 - 141) * T;
view.leadY = (135 - 131.6) * T;
for (let k = 0; k < 90; k++) {
  if (k === 88 && when !== 'day') {
    sim.bus.emit(Ev.Shot, p.x, p.y, 7, p.angle, 0);
    sim.bus.emit(Ev.Tracer, p.x + 14, p.y, p.x + 150, p.y + 14, 7);
    sim.bus.emit(Ev.HitZombie, p.x + 130, p.y + 12, 5, 28, 0.1, 1);
  }
  stage.draw(view, 1, 1 / 60);
  sim.bus.clear();
}
const hud = new Hud();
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
photo(file, stage, hud, Math.max(1, Math.round(1920 / W)));
console.log(file, 'lamps', collectLamps(sim).n, 'zombies', stage.horde.shown);
