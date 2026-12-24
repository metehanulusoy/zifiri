import { datan2, PI } from '../../core/dmath.ts';
import { COUNTING } from '../../data/achievements.ts';
import { DAY } from '../../data/game.ts';
import { HORDE } from '../../data/happenings.ts';
import { Edge, MAP, SIZE, SUBS, TILE, type World } from '../../world/grid.ts';
import { FAR, type FlowField } from '../flow.ts';
import { edgeKind, edgeStops, TILES, Who } from '../gridmap.ts';
import { hurtEdge } from '../hurt.ts';
import { openLine } from '../reach.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import { countAlive, hidden, OFFSCREEN } from '../spawn.ts';
import { ZFlag, ZState } from '../state.ts';
import type { Kind } from './kinds.ts';
import { Stage, type Entry } from './plan.ts';
import { near, newcomers, spawnMix, tileOf, type Point } from './place.ts';
import { borderOf, centre, chooseWay, outdoors, wayTo } from './ways.ts';

/** Members carry this instead of a region, which keeps them apart from everybody who lives here. */
export const HERD = 200;

/** Half a quarter of a tile, in pixels. */
const ASIDE = 4;

/** The way in one number: first tile and last tile. */
const pack = (from: number, to: number): number => from * 65536 + to;
const entrance = (e: Entry): number => Math.floor(e.n / 65536);
const exitOf = (e: Entry): number => e.n % 65536;

const SIDES = ['e', 's', 'w', 'n'] as const;

/** Compass name of the side it comes from. */
function side(from: Point): string {
  const a = datan2(from.y - SIZE / 2, from.x - SIZE / 2);
  return SIDES[(Math.round(a / (PI / 2)) + 4) % 4];
}

const roomFor = (sim: Sim): number => Math.min(HORDE.size, sim.s.cap - countAlive(sim) - HORDE.spare);

/** In a crowded town the herd swallows those who drift about out of sight, instead of staying away. */
function recruit(sim: Sim, want: number): void {
  const { zombies: z } = sim.s;
  for (let i = 0; i < z.n && want > 0; i++) {
    if (z.alive[i] === 0 || z.state[i] === ZState.Chase || z.state[i] === ZState.Attack) continue;
    if ((z.flags[i] & (ZFlag.Wave | ZFlag.Old)) !== 0 || !hidden(sim, z.x[i], z.y[i])) continue;
    z.alive[i] = 0;
    want--;
  }
}

function arrive(sim: Sim, e: Entry, f: FlowField): number {
  const { s } = sim;
  recruit(sim, HORDE.size - roomFor(sim));
  const room = roomFor(sim);
  if (room < HORDE.least) return 0;
  const clumps: Point[] = [];
  let tile = entrance(e);
  for (let k = 0; tile >= 0 && clumps.length < HORDE.points && k < 60; k++) {
    if (k % HORDE.spacing === 0) {
      const c = centre(tile);
      if (hidden(sim, c.x, c.y)) clumps.push(c);
    }
    tile = f.next(outdoors(sim), tile % MAP, Math.floor(tile / MAP));
  }
  let n = 0;
  for (const c of clumps)
    n += newcomers(
      sim,
      () => spawnMix(sim, c, HORDE.mix, room / HORDE.size / clumps.length, ZFlag.Migrating, HERD),
      i => {
        s.zombies.region[i] = HERD;
      },
    );
  return n;
}

const FENCES = new Set<number>([Edge.Fence, Edge.Chain, Edge.Gate, Edge.Hedge]);

/**
 * What stands across the way goes down, and the pieces of fence beside it as well: sixty of them would
 * wedge themselves in a gap of one tile. Walls the player built are not touched.
 */
function trample(sim: Sim, key: number): void {
  const along = key < TILES ? 1 : MAP;
  for (const k of [key, key - along, key + along])
    if (sim.grid.edge[k] === 0 && (k === key || FENCES.has(edgeKind(sim.world, k)))) hurtEdge(sim, k, 999);
}

/** Where somebody stands best on a tile: its middle, or a little aside from the tree that takes one corner of it. */
function foothold(w: World, tile: number): Point {
  const c = centre(tile);
  const q = Math.floor(tile / MAP) * 2 * SUBS + (tile % MAP) * 2;
  const nw = w.solid[q] ? 1 : 0;
  const ne = w.solid[q + 1] ? 1 : 0;
  const sw = w.solid[q + SUBS] ? 1 : 0;
  const se = w.solid[q + SUBS + 1] ? 1 : 0;
  c.x += (nw + sw - ne - se) * ASIDE;
  c.y += (nw + ne - sw - se) * ASIDE;
  return c;
}

/** The tile from which the way goes on: the own one, or the best one in sight for somebody pushed off it. */
function footing(sim: Sim, f: FlowField, x: number, y: number): number {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (f.at(tx, ty) !== FAR) return ty * MAP + tx;
  let best = -1;
  let least = FAR;
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      const d = f.at(tx + dx, ty + dy);
      if (d >= least) continue;
      const c = foothold(sim.world, (ty + dy) * MAP + tx + dx);
      if (!openLine(sim, x, y, c.x, c.y, Who.Zombie)) continue;
      least = d;
      best = (ty + dy) * MAP + tx + dx;
    }
  return best;
}

/** What each member is up to. Worked out twice a second, so it does not have to be saved. */
const mind = {
  sim: null as Sim | null,
  /** The point it walks to. */
  x: new Float32Array(0),
  y: new Float32Array(0),
  /** Where it was at the last look, and for how many looks it has hardly moved. */
  wasX: new Float32Array(0),
  wasY: new Float32Array(0),
  idle: new Uint8Array(0),
};

function forget(sim: Sim): void {
  const { length } = sim.s.zombies.x;
  mind.sim = sim;
  if (mind.x.length !== length) {
    mind.x = new Float32Array(length);
    mind.y = new Float32Array(length);
    mind.wasX = new Float32Array(length);
    mind.wasY = new Float32Array(length);
    mind.idle = new Uint8Array(length);
  }
  mind.x.fill(NaN);
  mind.idle.fill(0);
}

/**
 * Points one member at the furthest place of its way that it can see, with a lane of its own on open ground.
 * False when no way leads on from here.
 */
function lead(sim: Sim, i: number, f: FlowField): boolean {
  const { zombies: z } = sim.s;
  const src = outdoors(sim);
  const x = z.x[i];
  const y = z.y[i];
  let tile = footing(sim, f, x, y);
  if (tile < 0) return false;
  let at = tile === tileOf(x, y) ? -1 : tile;
  for (let k = 1; k <= HORDE.ahead; k++) {
    const next = f.next(src, tile % MAP, Math.floor(tile / MAP));
    if (next < 0) break;
    const key = borderOf(tile, next);
    const shut = key !== tile && edgeStops(sim, key, Who.Zombie);
    if (k === 1 && key !== tile) trample(sim, key);
    const c = foothold(sim.world, next);
    if (at >= 0 && (shut || !openLine(sim, x, y, c.x, c.y, Who.Zombie))) break;
    tile = at = next;
  }
  if (at < 0) return false;
  const c = foothold(sim.world, at);
  const dx = c.x - x;
  const dy = c.y - y;
  const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  mind.x[i] = c.x;
  mind.y[i] = c.y;
  if (d > 50) {
    // Side by side on open ground, one behind the other where it gets narrow.
    const lane = (((z.look[i] % 8) / 3.5 - 1) * HORDE.lane) / d;
    const lx = c.x - dy * lane;
    const ly = c.y + dx * lane;
    if (openLine(sim, x, y, lx, ly, Who.Zombie)) {
      mind.x[i] = lx;
      mind.y[i] = ly;
    }
  }
  // The mark they carry for the rest of the game lies further off, because reaching it ends the march.
  const far = Math.max(d, HORDE.arrive + 14) / d;
  z.tx[i] = x + dx * far;
  z.ty[i] = y + dy * far;
  return true;
}

/**
 * A crowd can wedge itself at a corner until nobody moves. Out of sight the ones at the back are
 * further along the way by the time anybody looks again.
 */
function unwedge(sim: Sim, i: number, f: FlowField): void {
  const { zombies: z } = sim.s;
  const moved = near({ x: mind.wasX[i], y: mind.wasY[i] }, z.x[i], z.y[i], HORDE.idle);
  mind.idle[i] = moved ? mind.idle[i] + 1 : 0;
  mind.wasX[i] = z.x[i];
  mind.wasY[i] = z.y[i];
  if (mind.idle[i] < HORDE.patience || !hidden(sim, z.x[i], z.y[i])) return;
  mind.idle[i] = 0;
  let tile = footing(sim, f, z.x[i], z.y[i]);
  for (let k = 4 + (z.look[i] % 7); k > 0 && tile >= 0; k--)
    tile = f.next(outdoors(sim), tile % MAP, Math.floor(tile / MAP));
  if (tile < 0) return;
  const c = centre(tile);
  if (!hidden(sim, c.x, c.y)) return;
  z.x[i] = z.px[i] = c.x;
  z.y[i] = z.py[i] = c.y;
}

/** Whoever stays behind belongs to the place where he stands. */
function release(sim: Sim, i: number): void {
  const { zombies: z } = sim.s;
  z.region[i] = sim.world.region[tileOf(z.x[i], z.y[i])];
  z.flags[i] &= ~ZFlag.Migrating;
}

/** Once every half second for each of them. Returns false for one that has left the map or the herd. */
function drive(sim: Sim, i: number, f: FlowField, exit: Point): boolean {
  const { zombies: z, player: p } = sim.s;
  if (near(exit, z.x[i], z.y[i], 90)) {
    if (near(p, z.x[i], z.y[i], OFFSCREEN)) return true;
    z.alive[i] = 0;
    return false;
  }
  const state = z.state[i];
  if (state === ZState.Investigate && z.t[i] < HORDE.lured) return true;
  if (state !== ZState.Wander && state !== ZState.Investigate) return true;
  z.state[i] = ZState.Wander;
  z.flags[i] = (z.flags[i] & ~ZFlag.Lured) | ZFlag.Migrating;
  unwedge(sim, i, f);
  if (lead(sim, i, f)) return true;
  // Lured into a house or a yard without a way out: lost to the herd.
  release(sim, i);
  return false;
}

/** The rest of them: out of sight they have moved on, before the player's eyes they stay. */
function disband(sim: Sim): void {
  const { zombies: z, player: p } = sim.s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.region[i] !== HERD) continue;
    if (near(p, z.x[i], z.y[i], OFFSCREEN)) release(sim, i);
    else z.alive[i] = 0;
  }
}

/** The achievement for holding one's breath: it came close and nobody looked up. */
const NEAR = 'hordeNear';
const SEEN = 'hordeSeen';

function watch(sim: Sim): void {
  const { zombies: z, player: p, story } = sim.s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.region[i] !== HERD) continue;
    if (near(p, z.x[i], z.y[i], COUNTING.hush)) story.flags[NEAR] = 1;
    if (z.state[i] === ZState.Chase || z.state[i] === ZState.Attack) story.flags[SEEN] = 1;
  }
}

function finish(sim: Sim, e: Entry): void {
  const { flags } = sim.s.story;
  disband(sim);
  e.state = Stage.Over;
  if (flags[NEAR] && !flags[SEEN]) flags.hordePassed = 1;
  say(sim, 'event.horde.past');
}

const NIGHT = DAY.dawn + DAY.day + DAY.dusk;

export const horde: Kind = {
  warn(sim, e) {
    const way = chooseWay(sim);
    if (way === 'wait') return 'wait';
    if (!way) return false;
    e.n = pack(way.from, way.to);
    const c = centre(way.from);
    e.x = c.x;
    e.y = c.y;
    wayTo(sim, way.to);
    say(sim, 'event.horde.warn', { way: `@event.way.${side(c)}` });
    return true;
  },
  begin(sim, e) {
    const { flags } = sim.s.story;
    delete flags[NEAR];
    delete flags[SEEN];
    forget(sim);
    let f = wayTo(sim, exitOf(e));
    while (!f) f = wayTo(sim, exitOf(e));
    if (arrive(sim, e, f) === 0) finish(sim, e);
  },
  step(sim, e) {
    const { s } = sim;
    if (e.state !== Stage.Told && e.state !== Stage.Acting) return;
    const f = wayTo(sim, exitOf(e));
    if (!f || e.state === Stage.Told) return;
    if (mind.sim !== sim) forget(sim);
    const { zombies: z } = s;
    const exit = centre(exitOf(e));
    let left = 0;
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0 || z.region[i] !== HERD) continue;
      if ((s.tick + i) % 30 === 0 && !drive(sim, i, f, exit)) continue;
      left++;
      if (z.state[i] !== ZState.Wander || Number.isNaN(mind.x[i])) continue;
      z.gx[i] = mind.x[i];
      z.gy[i] = mind.y[i];
    }
    if (s.tick % 15 === 0) watch(sim);
    if (left > 6 && s.t < NIGHT) return;
    finish(sim, e);
  },
  end(sim, e) {
    if (e.state === Stage.Acting) finish(sim, e);
  },
};
