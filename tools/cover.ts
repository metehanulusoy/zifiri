/**
 * The scene of the cover picture, drawn by the game itself.
 *   node tools/cover.ts out.png [clear|rain|snow|fog|storm] [day|dusk|night|red] [turn 0-7]
 */
import { DAY } from '../src/data/game.ts';
import { defaultSettings } from '../src/app/settings.ts';
import { makeStack } from '../src/sim/bag.ts';
import { createState, openSim } from '../src/sim/create.ts';
import { Ev } from '../src/sim/bus.ts';
import { linkStructure } from '../src/sim/gridmap.ts';
import { collectLamps } from '../src/sim/light.ts';
import { spawnZombie } from '../src/sim/spawn.ts';
import { ZState, type Person, type Structure } from '../src/sim/state.ts';
import { STRUCTURES, type StructureKind } from '../src/data/structures.ts';
import type { WeatherKind } from '../src/data/weather.ts';
import type { ZombieKind } from '../src/data/zombies.ts';
import { Hud } from '../src/render/hud/hud.ts';
import { Stage, type StageView } from '../src/render/stage.ts';
import { photo } from './lib/photo.ts';
import { targetStreet } from '../src/world/street.ts';

const [, , file = 'plans/cover.png', sky = 'rain', when = 'night', turn = '0'] = process.argv;
const T = 16;

const s = createState({ seed: 5, mode: 'story', difficulty: 'normal', day: when === 'red' ? 6 : 8 });
const sim = openSim(s, targetStreet(), [], true);
const { player: p } = s;
s.t =
  DAY.dawn +
  (when === 'day' ? 6000 : when === 'dusk' ? DAY.day + DAY.dusk * 0.6 : DAY.day + DAY.dusk + DAY.night * 0.67);
s.sky.now = s.sky.next = sky as WeatherKind;
s.base.x = 131 * T;
s.base.y = 126 * T;

let ids = 0;
const put = (kind: StructureKind, x: number, y: number, rot = 0, more: Partial<Structure> = {}): void => {
  const st: Structure = {
    id: ids++,
    kind,
    x,
    y,
    rot,
    hp: STRUCTURES[kind].hp * (more.hp ?? 1),
    on: true,
    powered: true,
    angle: 0,
    fuel: 30,
    level: 1,
    uses: 8,
    t: 0,
    store: null,
  };
  Object.assign(st, { ...more, hp: st.hp });
  s.structures.push(st);
  linkStructure(sim, st, true);
};
for (let y = 129; y < 134; y++) put('barricade', 144, y, 1, { hp: y === 131 ? 0.5 : 1 });
for (let y = 134; y < 139; y++) put('steelWall', 144, y, 1);
for (let x = 137; x < 144; x++) put(x > 139 ? 'steelWall' : 'barricade', x, 139, 0);
for (let x = 131; x < 134; x++) put('barricade', x, 139, 0, { hp: 0.6 });
for (let y = 129; y < 141; y++) put('barbed', 146, y, 1);
for (let x = 134; x < 146; x++) put('barbed', x, 141, 0);
put('projector', 142, 134, 0, { angle: -0.05 });
put('projector', 133, 137, 0, { angle: 1.4 });
put('generator', 128, 134);
put('campfire', 135, 134);
put('rainCatcher', 127, 131);

const who = (role: Person['role'], x: number, y: number, angle: number, job: Person['job']): void => {
  s.people.push({
    id: s.people.length,
    role,
    who: 0,
    x: x * T,
    y: y * T,
    px: x * T,
    py: y * T,
    angle,
    hp: 100,
    state: 'base',
    job,
    region: 0,
    morale: 60,
    hurt: false,
    bite: 0,
    biteDay: 0,
    cool: 0,
    hunger: 0,
    tx: 0,
    ty: 0,
  });
};
who('doctor', 133.4, 133.6, 1.2, 'rest');
who('mechanic', 134.2, 137.8, 1.4, 'guard');

const kinds: ZombieKind[] = [
  'walker',
  'walker',
  'walker',
  'walker',
  'runner',
  'walker',
  'armored',
  'spitter',
  'crawler',
];
const crowd = (cx: number, cy: number, w: number, l: number, n: number): void => {
  for (let k = 0; k < n; k++) {
    const { ai } = sim.rng;
    const x = (cx + ai.range(-w, w)) * T;
    const y = (cy + ai.range(-l, l)) * T;
    const i = spawnZombie(sim, x, y, kinds[ai.int(kinds.length)], ZState.Chase);
    if (i < 0) return;
    const { zombies: z } = s;
    z.angle[i] = Math.atan2(134 * T - y, 136 * T - x) + ai.range(-0.3, 0.3);
    z.vx[i] = Math.cos(z.angle[i]) * 30;
    z.vy[i] = Math.sin(z.angle[i]) * 30;
    z.walked[i] = ai.range(0, 90);
  }
};
if (when !== 'day') {
  crowd(152, 133, 4.5, 7, 85);
  crowd(140, 148, 9, 4.5, 105);
  spawnZombie(sim, 151 * T, 141 * T, 'boomer', ZState.Chase);
  spawnZombie(sim, 150 * T, 131 * T, 'giant', ZState.Chase);
}
p.x = p.px = 141 * T;
p.y = p.py = 131.6 * T;
p.angle = 0.1;
p.hp = 71;
p.stamina = 54;
p.light.on = when !== 'day';
p.slots[0] = { ...makeStack('pistol'), mag: 9 };
p.slots[1] = makeStack('shotgun');
p.slots[2] = makeStack('crowbar');
p.slots[3] = makeStack('medkit');
p.slots[4] = makeStack('torch', 3);
p.slots[5] = makeStack('molotov', 2);
p.slots[8] = makeStack('ammo9', 48);
s.night.waves = [0, 1, 2, 3, 4].map(k => ({ at: k * 60, budget: 1, ways: [0.4], state: k < 4 ? 2 : 0 }));

const stage = new Stage(sim);
stage.resize(480, 270);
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
hud.resize(480, 270);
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
  key: a => (a === 'interact' ? 'E' : a),
});
photo(file, stage, hud);
console.log(file, 'lamps', collectLamps(sim).n, 'zombies', stage.horde.shown);
