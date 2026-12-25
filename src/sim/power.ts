import { angleDiff, clamp, TAU } from '../core/dmath.ts';
import { TICKS } from '../data/game.ts';
import { HOME } from '../data/loot.ts';
import { HEAT, NOISE } from '../data/player.ts';
import { SKILLS } from '../data/skills.ts';
import { BUILD, POWER_ORDER, STRUCTURES, type StructureKind } from '../data/structures.ts';
import { hasSkill } from './bag.ts';
import { Ev } from './bus.ts';
import { deviceCommands, deviceDeeds, streetSwitch, TURNING } from './economy/devices.ts';
import { isHome, midX, midY } from './economy/places.ts';
import { KIND_LIST } from './hurt.ts';
import { addHeat, From, makeNoise } from './noise.ts';
import { say } from './say.ts';
import type { Sim, System } from './sim.ts';
import type { GameState, Structure } from './state.ts';
import { DT } from './time.ts';

/** Ten times a second is often enough for electricity. */
const BEAT = 6;

/** Everything that is switched on, most important first; null stands for the street line. */
const wants: (Structure | null)[] = [];
const engines: Structure[] = [];

const need = (d: Structure | null): number => (d ? STRUCTURES[d.kind].power : BUILD.streetPower);

/** Fills the two lists above and returns the power asked for. */
function survey(s: GameState): number {
  wants.length = 0;
  engines.length = 0;
  let load = 0;
  for (const kind of s.base.order) {
    if (kind === 'street') {
      if (streetSwitch(s) === 1) wants.push(null);
      continue;
    }
    for (const st of s.structures) if (st?.kind === kind && st.on && isHome(s, st)) wants.push(st);
  }
  for (const d of wants) load += need(d);
  if (!s.base.fuse)
    for (const st of s.structures)
      if (st?.kind === 'generator' && st.on && st.fuel > 0 && isHome(s, st)) engines.push(st);
  return load;
}

/**
 * How it stood the last time: was there power, and how many wishes went without. Not saved but read off the
 * structures when a game is opened, so that loading one does not switch anything on or off.
 */
let live = false;
let cut = -1;
/** When the player was last told that they are at the generator. */
let warned = -1e9;

/** Shares out the power, burns fuel and announces what changed. */
function run(sim: Sim, seconds: number): void {
  const { s, bus } = sim;
  const { base } = s;
  let load = survey(s);
  const supply = engines.length * BUILD.power;
  let fed = wants.length;
  while (fed > 0 && load > supply) load -= need(wants[--fed]);

  let place: Structure | null = null;
  const running = Math.min(engines.length, Math.max(1, Math.ceil(load / BUILD.power)));
  const thrift = hasSkill(s, 'thrifty') ? SKILLS.thrifty.value : 1;
  const burn =
    ((BUILD.generatorIdle + (BUILD.generatorPerPower * load) / Math.max(1, running)) / HOME.canLasts) * thrift;
  for (const st of s.structures) {
    if (!st) continue;
    if (st.kind === 'generator') {
      const now = engines.indexOf(st) >= 0 && engines.indexOf(st) < running;
      if (st.powered !== now) {
        place = st;
        bus.emit(Ev.Generator, midX(st), midY(st), now ? 1 : 0);
      }
      st.powered = now;
      if (now) drink(sim, st, burn * seconds);
    } else if (STRUCTURES[st.kind].power > 0) {
      const k = wants.indexOf(st);
      st.powered = k >= 0 && k < fed;
    }
  }
  const line = wants.indexOf(null);
  base.street = line >= 0 && line < fed;

  const after = engines.length > 0;
  const missing = after ? wants.length - fed : 0;
  const x = place ? midX(place) : base.x;
  const y = place ? midY(place) : base.y;
  if (live !== after) bus.emit(Ev.Power, x, y, after ? 1 : 0);
  live = after;
  if (cut >= 0 && missing > cut) {
    bus.emit(Ev.Power, x, y, 2);
    say(sim, 'say.overload');
  }
  cut = missing;
}

function drink(sim: Sim, st: Structure, fuel: number): void {
  const before = st.fuel;
  st.fuel = Math.max(0, before - fuel);
  if (st.fuel <= 0) say(sim, 'say.noFuel');
  else if (before >= HOME.lowFuel && st.fuel < HOME.lowFuel) say(sim, 'say.lowFuel');
}

/** Generators are never quiet. Several together are not louder than one, but each of them warms the ground. */
function hum(sim: Sim): void {
  const { s } = sim;
  let first = true;
  for (const st of s.structures) {
    if (st?.kind !== 'generator' || !st.powered) continue;
    addHeat(sim, midX(st), midY(st), HEAT.generator);
    if (first) {
      const r = NOISE.generator * (hasSkill(s, 'muffler') ? SKILLS.muffler.value : 1);
      makeNoise(sim, midX(st), midY(st), r, From.Generator);
    }
    first = false;
  }
}

/**
 * They beat the generator until it is quiet: with half its strength gone it stalls, and whoever came for the noise
 * loses interest. It can be started again, but from then on every blow brings its end nearer.
 */
function beaten(sim: Sim, st: Structure, lost: number): void {
  if (!st.on || !st.powered) return;
  const half = STRUCTURES.generator.hp * BUILD.stallsAt;
  if (st.hp <= half && st.hp + lost > half) {
    st.on = false;
    say(sim, 'say.stalled');
  } else if (sim.s.tick - warned > BUILD.beatenEvery * TICKS) {
    warned = sim.s.tick;
    say(sim, 'say.beaten');
  }
}

/** What the night hangs on, and when the player last heard that one of them is gone. */
const LOSSES: Partial<Record<StructureKind, string>> = {
  generator: 'say.lost.generator',
  projector: 'say.lost.projector',
  turret: 'say.lost.turret',
};
const mourned = new Map<string, number>();

/** Without a word the light would simply be out. Several in a row are one piece of news. */
function lose(sim: Sim, kind: StructureKind): void {
  const key = LOSSES[kind];
  const { tick } = sim.s;
  if (!key || tick - (mourned.get(key) ?? -1e9) < BUILD.beatenEvery * TICKS) return;
  mourned.set(key, tick);
  say(sim, key);
}

/** Floodlights warm up and cool down, and turn towards the point they were told to look at. */
function floodlights(s: GameState): void {
  for (const st of s.structures) {
    if (st?.kind !== 'projector') continue;
    st.fuel = clamp(st.fuel + (st.on && st.powered ? DT / HOME.warm : -DT / HOME.cool), 0, 1);
    if (st.t < TURNING) continue;
    const goal = st.t - TURNING;
    const step = HOME.turn * DT;
    const d = angleDiff(st.angle, goal);
    st.angle = (st.angle + clamp(d, -step, step) + TAU) % TAU;
    if (Math.abs(d) > step) continue;
    st.angle = goal;
    st.t = 0;
  }
}

/** Numbers for the switch board: power made and asked for, cans left and seconds until the light goes out. */
export function powerReport(s: GameState): { supply: number; load: number; fuel: number; seconds: number } {
  const load = survey(s);
  const supply = engines.length * BUILD.power;
  const running = Math.max(1, Math.min(engines.length, Math.ceil(load / BUILD.power)));
  const used = Math.min(load, supply);
  const rate =
    ((BUILD.generatorIdle * running + BUILD.generatorPerPower * used) / HOME.canLasts) *
    (hasSkill(s, 'thrifty') ? SKILLS.thrifty.value : 1);
  let fuel = 0;
  for (const st of engines) fuel += st.fuel;
  return { supply, load, fuel, seconds: engines.length > 0 ? fuel / rate : 0 };
}

/** Generators, wires and everything that hangs on them. */
export const power: System = {
  name: 'power',
  init(sim) {
    const { base, structures } = sim.s;
    cut = -1;
    warned = -1e9;
    mourned.clear();
    live = structures.some(st => st?.kind === 'generator' && st.powered);
    for (const kind of POWER_ORDER) if (!base.order.includes(kind)) base.order.push(kind);
  },
  step(sim) {
    const { s } = sim;
    floodlights(s);
    if (s.tick % BEAT !== 0) return;
    run(sim, BEAT * DT);
    if (s.tick % TICKS === 0) hum(sim);
  },
  on: {
    [Ev.StructureHit](sim, e) {
      const st = sim.s.structures[sim.bus.a(e)];
      if (st?.kind === 'generator') beaten(sim, st, sim.bus.b(e));
    },
    [Ev.StructureBroken](sim, e) {
      lose(sim, KIND_LIST[sim.bus.b(e)]);
    },
  },
  commands: deviceCommands,
  deeds: deviceDeeds,
};
