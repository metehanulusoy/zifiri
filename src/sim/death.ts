import { clamp, dcos, dsin, TAU } from '../core/dmath.ts';
import { BAG, ITEMS } from '../data/items.ts';
import { DAY, TICKS } from '../data/game.ts';
import { WAKE } from '../data/player.ts';
import { POPULATION } from '../data/regions.ts';
import { STRUCTURES, type StructureKind } from '../data/structures.ts';
import { Edge, MAP, TILE } from '../world/grid.ts';
import { fitBag, makeStack } from './bag.ts';
import { Ev } from './bus.ts';
import { leap } from './clock.ts';
import { isFree } from './collide.ts';
import { layDown } from './economy/drops.ts';
import { isHome } from './economy/places.ts';
import { FAR } from './flow.ts';
import { edgeKind, structureKey, TILES, Who } from './gridmap.ts';
import { hurtStructure, hurtEdge, hurtPerson, kindIndex } from './hurt.ts';
import { goHome } from './population.ts';
import { lastWords } from './quest/chain.ts';
import { say, tally } from './say.ts';
import type { Sim, System } from './sim.ts';
import { countAlive, spawnZombie } from './spawn.ts';
import { createNight, MAX_ZOMBIES, ZFlag, ZState, type Relic, type Structure } from './state.ts';
import { dayLength, DT, isFinal, isNight, Part, partOf } from './time.ts';
import { restOfNight } from './waves.ts';

/** Seconds between the last blow and the black screen. */
const FALL = 2.2;

const SHEPHERD = kindIndex('shepherd');

/** When the town is as full as it can be, whoever is farthest away makes room for the old body. Never the Shepherd. */
function makeRoom(sim: Sim): void {
  if (countAlive(sim) < MAX_ZOMBIES) return;
  const { zombies: z, player: p } = sim.s;
  let best = -1;
  let far = -1;
  for (let i = 0; i < z.n; i++) {
    const d = (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
    if (z.alive[i] === 0 || (z.flags[i] & ZFlag.Old) !== 0 || z.kind[i] === SHEPHERD || d <= far) continue;
    far = d;
    best = i;
  }
  z.alive[best] = 0;
}

/** The body gets up again with everything the player carried. */
function leaveBody(sim: Sim): void {
  const { s } = sim;
  const { player: p, relics } = s;
  makeRoom(sim);
  const zombie = spawnZombie(sim, p.x, p.y, 'walker', ZState.Wander, ZFlag.Old);
  const body: Relic = { zombie, day: s.day, slots: p.slots, gear: p.gear, bag: p.bag };
  relics.push(body);
  while (relics.length > WAKE.bodies) {
    const old = relics.shift()!;
    s.zombies.alive[old.zombie] = 0;
    // The oldest one goes with his bag, but what there is only one of turns up with the newest.
    body.slots.push(...old.slots.filter(q => q && ITEMS[q.id].group === 'quest'));
  }
  say(sim, 'say.relic');
}

/** A free place next to the bed. */
function bedside(sim: Sim): { x: number; y: number } {
  const { base } = sim.s;
  for (let r = 14; r < 60; r += 6)
    for (let k = 0; k < 12; k++) {
      const x = base.x + dcos((k * TAU) / 12) * r;
      const y = base.y + dsin((k * TAU) / 12) * r;
      const room = (px: number, py: number): number =>
        sim.world.room[Math.floor(py / TILE) * MAP + Math.floor(px / TILE)];
      if (isFree(sim, x, y, 5, Who.Friend) && room(x, y) === room(base.x, base.y)) return { x, y };
    }
  return { x: base.x, y: base.y };
}

function revive(sim: Sim): void {
  const { s } = sim;
  const { player: p } = s;
  const at = bedside(sim);
  Object.assign(p, {
    x: at.x,
    y: at.y,
    px: at.x,
    py: at.y,
    vx: 0,
    vy: 0,
    mode: 'free',
    action: null,
    vault: null,
    focus: null,
    box: null,
    hp: WAKE.hp,
    stamina: 100,
    food: Math.max(p.food, WAKE.needs),
    water: Math.max(p.water, WAKE.needs),
    sleep: Math.max(p.sleep, WAKE.needs),
    infection: Math.min(p.infection, WAKE.infection),
    wet: 0,
    dark: 0,
    bleed: 0,
    reload: 0,
    cool: 0,
    swing: 1,
    torch: 0,
    safe: 2,
    carrying: -1,
    vehicle: -1,
    hot: 0,
    gear: null,
    bag: null,
    slots: new Array(BAG.hot + BAG.sizes[0]).fill(null),
  });
  // The skill for a bigger bag outlives the bag.
  fitBag(s);
  p.slots[0] = makeStack('crowbar');
  p.slots[1] = makeStack('bandage');
  p.light.on = false;
  p.light.charge = Math.max(p.light.charge, 120);
}

/** Without a bed nobody would wake, and what lies in a chest was saved for the day after. */
const SPARED: ReadonlySet<StructureKind> = new Set(['bed', 'chest']);

/**
 * What the horde breaks in the base, in this order: the walls, gates and fences, the weakest first. Only when none of
 * them is left does it get at the lamps, the wire, the engines and whatever else stands there.
 */
function breach(sim: Sim): Structure[] {
  const { s } = sim;
  const late = (st: Structure): number => (STRUCTURES[st.kind].place === 'edge' ? 0 : 1);
  return s.structures
    .filter((st): st is Structure => st !== null && st.hp > 0 && !SPARED.has(st.kind) && isHome(s, st))
    .sort((a, b) => late(a) - late(b) || a.hp - b.hp || a.id - b.id);
}

/** Dying early in the night does not save the walls: the horde takes the rest of its time out on them. */
function nightGoesOn(sim: Sim): void {
  const { s, rng } = sim;
  const { zombies: z } = s;
  let harm = restOfNight(s) * WAKE.nightHarm;
  for (const st of breach(sim)) {
    if (harm <= 0) break;
    const d = Math.min(harm, st.hp);
    harm -= d;
    hurtStructure(sim, st, d, false);
  }
  // With nothing left to break, a door goes as well.
  if (harm > 0) breakDoor(sim);
  const share = clamp(s.night.waves.filter(w => w.state === 0).length / Math.max(1, s.night.waves.length), 0, 1);
  for (const q of s.people)
    if (q.state === 'base' && rng.story.chance(WAKE.hurtChance * share)) hurtPerson(sim, q, 40);
  // By dawn the horde has gone back to where it lives, as after any other night.
  for (let i = 0; i < z.n; i++) if (z.alive[i] === 1 && (z.flags[i] & ZFlag.Wave) !== 0) goHome(sim, i);
  s.night = createNight();
  s.t = dayLength(s) - 1;
}

function breakDoor(sim: Sim): void {
  const { base } = sim.s;
  let best = -1;
  let near = 260 * 260;
  for (let k = 0; k < TILES * 2; k++) {
    if (edgeKind(sim.world, k) !== Edge.Door || sim.grid.edge[k] !== 0) continue;
    const t = k % TILES;
    const d = ((t % MAP) * TILE - base.x) ** 2 + (Math.floor(t / MAP) * TILE - base.y) ** 2;
    if (d >= near) continue;
    near = d;
    best = k;
  }
  if (best >= 0) hurtEdge(sim, best, 999);
}

/** Two hours pass by day, but nobody wakes in the dark. */
function dayGoesOn(sim: Sim): void {
  const { s } = sim;
  const latest = DAY.dawn + DAY.day + DAY.dusk * 0.75;
  if (s.t < latest) leap(sim, Math.min(latest, s.t + WAKE.daySkip * TICKS));
}

/** Open ground around the house, out of the player's sight and with a way to his door. */
function yard(sim: Sim): { x: number; y: number } | null {
  const { base } = sim.s;
  const { ai } = sim.rng;
  for (let tries = 0; tries < 40; tries++) {
    const a = ai.range(0, TAU);
    const d = ai.range(WAKE.clear + 20, WAKE.yard);
    const x = base.x + dcos(a) * d;
    const y = base.y + dsin(a) * d;
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= MAP || ty >= MAP || sim.world.building[ty * MAP + tx] !== 0) continue;
    if (sim.flow.base.at(tx, ty) !== FAR && isFree(sim, x, y, 6, Who.Zombie)) return { x, y };
  }
  return null;
}

/**
 * Nobody waits at the bed. Whoever stood there has wandered out while the player lay unconscious; some still walk
 * about in the yard, most have lain down in it. None of them is gone. His own old body went with them and is always
 * on its feet: beside the bed it would strike him down again before he has looked around.
 */
function wanderOff(sim: Sim): void {
  const { zombies: z, player: p } = sim.s;
  const { ai } = sim.rng;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 >= WAKE.clear ** 2) continue;
    const old = z.flags[i] & ZFlag.Old;
    const at = yard(sim);
    if (!at) {
      // Whoever carries the bag must not get lost among the others.
      if (!old) goHome(sim, i);
      continue;
    }
    const asleep = !old && ai.chance(POPULATION.asleep);
    z.state[i] = asleep ? ZState.Sleep : ZState.Wander;
    z.flags[i] = old | (asleep && ai.chance(0.4) ? ZFlag.Lying : 0);
    z.x[i] = z.px[i] = z.gx[i] = z.tx[i] = at.x;
    z.y[i] = z.py[i] = z.gy[i] = z.ty[i] = at.y;
    for (const a of [z.vx, z.vy, z.t, z.cool, z.push, z.special, z.goal, z.prey, z.stuck]) a[i] = 0;
    z.lost[i] = 99;
  }
}

function wake(sim: Sim): void {
  const { s } = sim;
  const { player: p } = s;
  if (p.mode !== 'dead') return;
  s.dialog = null;
  leaveBody(sim);
  revive(sim);
  if (isNight(s)) nightGoesOn(sim);
  else dayGoesOn(sim);
  wanderOff(sim);
  s.director.tension = 0;
  s.director.phase = 3;
  s.director.t = 30;
  sim.bus.emit(Ev.Woke, p.x, p.y);
}

/** Does this death end the game? The last night has its own snapshot, which the app brings back. */
export function isFinalDeath(sim: Sim): boolean {
  const { s } = sim;
  return s.oneLife || s.mode === 'daily' || (isFinal(s) && partOf(s.t) === Part.Night);
}

export const death: System = {
  name: 'death',
  step(sim) {
    const { s } = sim;
    const { player: p } = s;
    if (p.mode !== 'dead' || s.dialog?.kind === 'death') return;
    p.action ??= { kind: 'dead', id: 0, t: 0, total: FALL, slot: -1 };
    p.action.t += DT;
    if (p.action.t < FALL) return;
    if (isFinalDeath(sim)) {
      s.over = 'dead';
      return;
    }
    s.dialog = { kind: 'death', id: p.action.id, options: 1, data: { day: s.day, ...lastWords(s) } };
  },
  on: {
    [Ev.Died](sim, e) {
      const { s, bus } = sim;
      tally(sim, 'deaths');
      s.player.action = { kind: 'dead', id: bus.a(e), t: 0, total: FALL, slot: -1 };
      s.night.calm = false;
    },
    [Ev.Killed](sim, e) {
      const { s, bus } = sim;
      const i = bus.a(e);
      const k = s.relics.findIndex(r => r.zombie === i);
      if (k < 0) return;
      const [relic] = s.relics.splice(k, 1);
      const stacks = relic.slots.filter(x => x !== null);
      if (relic.gear) stacks.push(makeStack(relic.gear));
      if (relic.bag) stacks.push(makeStack(relic.bag));
      for (const stack of stacks) layDown(sim, bus.x(e), bus.y(e), stack);
      say(sim, 'say.relicBack');
    },
  },
  commands: {
    answer(sim) {
      if (sim.s.dialog?.kind === 'death') wake(sim);
    },
    wake(sim) {
      if (sim.s.dialog?.kind === 'death') wake(sim);
    },
  },
};

/** For tools and tests: the key of the piece of wall a structure stands on. */
export const wallOf = structureKey;
