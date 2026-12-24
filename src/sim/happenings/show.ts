import { HELICOPTER } from '../../data/happenings.ts';
import { dcos, dsin } from '../../core/dmath.ts';
import { restHeight } from '../../world/rooms/spots.ts';
import type { World } from '../../world/grid.ts';
import type { Sim } from '../sim.ts';
import type { GameState } from '../state.ts';
import { DT } from '../time.ts';
import { dogPose, isTame } from './beasts.ts';
import { JOB } from './board.ts';
import { Stage, ticks, type Entry } from './plan.ts';
import { spotsOf } from './place.ts';
import { boxHeight, flightAngle, FLIGHT, isEmpty } from './sky.ts';
import { traderNow } from './trader.ts';

export { fireGlow } from './night.ts';

export type ShowKind =
  'helicopter' | 'parachute' | 'aidBox' | 'trader' | 'dog' | 'job' | 'window' | 'paper' | 'sample';

/** One small thing of the story that nobody else draws. */
export interface Show {
  kind: ShowKind;
  x: number;
  y: number;
  /** Height above the ground. */
  z: number;
  angle: number;
  /** Seconds for the animation; 0 while it stands still. */
  t: number;
  /** Number on the board for a job, number of a note or sample, 1 for a tame dog. */
  n: number;
}

/** Things on tables are only looked for this close to the player. */
const NEAR = 360;

const list: Show[] = [];
const out: { list: readonly Show[]; n: number } = { list, n: 0 };

function add(kind: ShowKind, x: number, y: number, z = 0, angle = 0, t = 0, n = 0): void {
  const q = (list[out.n] ??= { kind, x, y, z, angle, t, n });
  q.kind = kind;
  q.x = x;
  q.y = y;
  q.z = z;
  q.angle = angle;
  q.t = t;
  q.n = n;
  out.n++;
}

const heights = new WeakMap<World, Map<number, number>>();

/** Height of the table under a sheet of paper. Looking it up walks through all furniture, so it is kept. */
function heightAt(w: World, x: number, y: number): number {
  let by = heights.get(w);
  if (!by) heights.set(w, (by = new Map()));
  const key = Math.round(y) * 8192 + Math.round(x);
  let z = by.get(key);
  if (z === undefined) by.set(key, (z = restHeight(w, x, y)));
  return z;
}

function helicopter(sim: Sim, e: Entry): void {
  const { t } = sim.s;
  if (t < e.at - ticks(FLIGHT / 2) || t > e.at + ticks(FLIGHT / 2)) return;
  const a = flightAngle(e);
  const d = (t - e.at) * DT * HELICOPTER.speed;
  add('helicopter', e.x + dcos(a) * d, e.y + dsin(a) * d, HELICOPTER.height, a, sim.s.tick * DT);
}

function happening(sim: Sim, e: Entry, jobs: number): void {
  const now = sim.s.tick * DT;
  const acts = e.state === Stage.Acting;
  if (e.kind === 'helicopter') helicopter(sim, e);
  else if (e.kind === 'aid') {
    if (e.state === Stage.Told) add('parachute', e.x, e.y, boxHeight(sim, e), 0, now);
    else if (acts && !isEmpty(e)) add('aidBox', e.x, e.y);
  } else if (e.kind === 'dog' && (acts || isTame(e)))
    add('dog', e.x, e.y, 0, dogPose.angle, dogPose.moving ? now : 0, isTame(e) ? 1 : 0);
  else if (e.kind === 'call' && (acts || e.state === Stage.Told)) add('window', e.x, e.y, 14, 0, now);
  else if (e.kind === JOB && e.state === 0) add('job', e.x, e.y, 0, 0, now, jobs);
}

/** Everything of this part that has to be drawn now. The list and its entries are reused: do not keep them. */
export function collectShows(sim: Sim): { list: readonly Show[]; n: number } {
  const { s, world } = sim;
  const { player: p } = s;
  out.n = 0;
  let jobs = 0;
  for (const e of s.story.events) {
    if (e.kind === JOB) jobs++;
    happening(sim, e, jobs);
  }
  const he = traderNow(sim);
  if (he) add('trader', he.x, he.y, 0, he.angle, he.moving ? he.t : 0);
  for (const q of spotsOf(world, 'note'))
    if (Math.abs(q.x - p.x) < NEAR && Math.abs(q.y - p.y) < NEAR && !s.story.notes.includes(q.n))
      add('paper', q.x, q.y, heightAt(world, q.x, q.y), q.angle, 0, q.n);
  for (const q of spotsOf(world, 'sample'))
    if (Math.abs(q.x - p.x) < NEAR && Math.abs(q.y - p.y) < NEAR && !s.story.flags['sample' + q.n])
      add('sample', q.x, q.y, heightAt(world, q.x, q.y), 0, s.tick * DT, q.n);
  return out;
}

/** 1 while the lamps tremble before the fuse blows. */
export const flicker = (s: GameState): number => s.story.flags.flicker ?? 0;
