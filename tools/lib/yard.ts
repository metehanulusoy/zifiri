import { DAY } from '../../src/data/game.ts';
import { QUEST_IDS } from '../../src/data/quests.ts';
import { STRUCTURES, type StructureKind } from '../../src/data/structures.ts';
import type { WeatherKind } from '../../src/data/weather.ts';
import type { ZombieKind } from '../../src/data/zombies.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { createState, openSim } from '../../src/sim/create.ts';
import { linkStructure } from '../../src/sim/gridmap.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState, type Person, type Structure } from '../../src/sim/state.ts';
import { targetStreet } from '../../src/world/street.ts';

const T = 16;
export type When = 'day' | 'dusk' | 'night' | 'red';

const KINDS: ZombieKind[] = [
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

/** Puts something up at once. `hp` is a share of what it can take. */
export function stand(
  sim: Sim,
  kind: StructureKind,
  x: number,
  y: number,
  rot = 0,
  more: Partial<Structure> = {},
): void {
  const { structures } = sim.s;
  const st: Structure = {
    id: structures.length,
    kind,
    x,
    y,
    rot,
    on: true,
    powered: true,
    angle: 0,
    fuel: 30,
    level: 1,
    uses: 8,
    t: 0,
    store: null,
    ...more,
    hp: STRUCTURES[kind].hp * (more.hp ?? 1),
  };
  structures.push(st);
  linkStructure(sim, st, true);
}

/** The yard of the cover picture: fences, wire, two floodlights, a fire and two friends. Nobody has come yet. */
export function openYard(when: When, sky: WeatherKind, systems: readonly System[] = []): Sim {
  const s = createState({ seed: 5, mode: 'story', difficulty: 'normal', day: when === 'red' ? 6 : 8 });
  const sim = openSim(s, targetStreet(), systems, true);
  const { player: p } = s;
  s.t =
    DAY.dawn +
    (when === 'day' ? 6000 : when === 'dusk' ? DAY.day + DAY.dusk * 0.6 : DAY.day + DAY.dusk + DAY.night * 0.67);
  s.sky.now = s.sky.next = sky as WeatherKind;
  s.base.x = 131 * T;
  s.base.y = 126 * T;
  // The first day is long over, and its goals with it.
  s.story.quest = QUEST_IDS.indexOf('people');

  const put = (kind: StructureKind, x: number, y: number, rot = 0, more: Partial<Structure> = {}): void =>
    stand(sim, kind, x, y, rot, more);
  for (let y = 129; y < 134; y++) put('barricade', 144, y, 1, { hp: y === 131 ? 0.5 : 1 });
  for (let y = 134; y < 139; y++) put('steelWall', 144, y, 1);
  for (let x = 137; x < 144; x++) put(x > 139 ? 'steelWall' : 'barricade', x, 139, 0);
  for (let x = 131; x < 134; x++) put('barricade', x, 139, 0, { hp: 0.6 });
  for (let y = 129; y < 141; y++) put('barbed', 146, y, 1);
  for (let x = 134; x < 146; x++) put('barbed', x, 141, 0);
  // The fuel of a floodlight is how warm it is, 1 for full light.
  put('projector', 142, 134, 0, { angle: -0.05, fuel: 1 });
  put('projector', 133, 137, 0, { angle: 1.4, fuel: 1 });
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
  return sim;
}

/** So many of the dead in a field of tiles, all on their way to the yard. */
export function crowd(sim: Sim, cx: number, cy: number, w: number, l: number, n: number, kinds = KINDS): void {
  const { zombies: z } = sim.s;
  const { ai } = sim.rng;
  for (let k = 0; k < n; k++) {
    const x = (cx + ai.range(-w, w)) * T;
    const y = (cy + ai.range(-l, l)) * T;
    const i = spawnZombie(sim, x, y, kinds[ai.int(kinds.length)], ZState.Chase);
    if (i < 0) return;
    z.angle[i] = Math.atan2(134 * T - y, 136 * T - x) + ai.range(-0.3, 0.3);
    z.vx[i] = Math.cos(z.angle[i]) * 30;
    z.vy[i] = Math.sin(z.angle[i]) * 30;
    z.walked[i] = ai.range(0, 90);
  }
}
