import { datan2, dcos, dsin, PI, TAU } from '../../core/dmath.ts';
import { TICKS } from '../../data/game.ts';
import { PACE, SHOVED, WATCH } from '../../data/who.ts';
import { LIGHT_RULE, ZOMBIES, ZOMBIE_KINDS } from '../../data/zombies.ts';
import { sees } from '../../world/cast.ts';
import { EDGE_BLOCKS } from '../../world/grid.ts';
import { HitKind } from '../bus.ts';
import { contact, isFree, settle } from '../collide.ts';
import { Who } from '../gridmap.ts';
import { By, hurtZombie } from '../hurt.ts';
import { lightAt } from '../light.ts';
import { openLine } from '../reach.ts';
import type { Sim } from '../sim.ts';
import { ZState, type Person } from '../state.ts';
import { DT } from '../time.ts';
import type { Hearth, Mind } from './mind.ts';
import { buildingAt } from './roster.ts';
import { paceOf, walkTo } from './walk.ts';

/** Pixels everybody keeps between himself and acid on the floor. */
const SHUN = 20;

/** Can it come at him without breaking anything first: in the same house, or with nothing but air between them? */
function isLoose(sim: Sim, p: Person, i: number): boolean {
  const { zombies: z } = sim.s;
  const house = buildingAt(sim.world, p.x, p.y);
  if (house !== 0 && buildingAt(sim.world, z.x[i], z.y[i]) === house) return true;
  return sees(sim.world, p.x, p.y, z.x[i], z.y[i], EDGE_BLOCKS);
}

/** The nearest zombie that is a danger to somebody, or -1. Behind a wall it counts from `wall` pixels. */
export function threat(sim: Sim, p: Person, range: number, wall = 0): number {
  const { zombies: z } = sim.s;
  let best = -1;
  let score = range * range;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.state[i] === ZState.Sleep) continue;
    const d2 = (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
    if (d2 >= score || (d2 > wall * wall && !isLoose(sim, p, i))) continue;
    score = d2;
    best = i;
  }
  return best;
}

/** Counts who has got into the house. Everybody in it thinks about nothing else then. */
export function countRaid(sim: Sim, h: Hearth): void {
  const { base, zombies: z } = sim.s;
  h.raid.length = 0;
  const house = buildingAt(sim.world, base.x, base.y);
  if (house === 0) return;
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && z.state[i] !== ZState.Sleep && buildingAt(sim.world, z.x[i], z.y[i]) === house)
      h.raid.push(i);
}

/** Zombies somebody keeps away from, x and y by turns; filled anew each time. */
const around: number[] = [];

/** What a refuge is worth: its distance to the nearest zombie, less the risk of getting past them on the way. */
function worth(p: Person, x: number, y: number): number {
  const dx = x - p.x;
  const dy = y - p.y;
  const way = Math.sqrt(dx * dx + dy * dy) || 1;
  let room: number = PACE.safe;
  let gap: number = PACE.wide;
  for (let k = 0; k < around.length; k += 2) {
    const ax = around[k] - p.x;
    const ay = around[k + 1] - p.y;
    room = Math.min(room, Math.sqrt((around[k] - x) ** 2 + (around[k + 1] - y) ** 2));
    const ahead = (ax * dx + ay * dy) / way;
    if (ahead > 4 && ahead < way) gap = Math.min(gap, Math.abs(ax * dy - ay * dx) / way);
  }
  return room - (gap < PACE.arm ? PACE.risk : PACE.wide - gap) - way * PACE.effort;
}

/**
 * Chooses the place in the house that is safest from all of them together. A guard with `range` pixels of
 * reach prefers one from where he can shoot at `aim`.
 */
function shelter(sim: Sim, h: Hearth, p: Person, aim = -1, range = 0): void {
  const { zombies: z, people } = sim.s;
  around.length = 0;
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && z.state[i] !== ZState.Sleep)
      if ((z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 < (PACE.safe * 1.5) ** 2 && isLoose(sim, p, i))
        around.push(z.x[i], z.y[i]);
  let score = -Infinity;
  for (let k = 0; k < h.spots.length; k += 2) {
    const x = h.spots[k];
    const y = h.spots[k + 1];
    let v = worth(p, x, y);
    // Everybody takes a place of his own, or they would jostle for it.
    for (const q of people) if (q !== p && q.tx === x && q.ty === y && q.state === 'base') v -= PACE.wide;
    if (aim >= 0) {
      const d2 = (z.x[aim] - x) ** 2 + (z.y[aim] - y) ** 2;
      if (d2 > WATCH.keep ** 2 && d2 < range * range && sees(sim.world, x, y, z.x[aim], z.y[aim])) v += PACE.safe;
    }
    if (v <= score) continue;
    score = v;
    p.tx = x;
    p.ty = y;
  }
}

/** On the run, or already in the corner that seemed best a moment ago. */
function dash(sim: Sim, h: Hearth, p: Person, m: Mind, speed: number): void {
  m.doing = 'stand';
  if (m.moving && walkTo(sim, h, p, m, p.tx, p.ty, speed)) m.moving = false;
}

function rethink(sim: Sim, m: Mind): boolean {
  // Nobody changes his mind in the middle of a door.
  if (sim.s.tick < m.hide || (m.through && m.n > 0)) return false;
  m.hide = sim.s.tick + 30;
  m.moving = true;
  m.n = 0;
  return true;
}

/** Runs from whatever is close. Returns false when there is nothing to run from. */
export function flee(
  sim: Sim,
  h: Hearth,
  p: Person,
  m: Mind,
  speed: number,
  range: number = PACE.flee,
  wall: number = PACE.wall,
): boolean {
  const { s } = sim;
  if (s.tick % 12 === p.id % 12) m.foe = threat(sim, p, range, wall);
  if (m.foe < 0 || s.zombies.alive[m.foe] === 0) return false;
  if (rethink(sim, m)) shelter(sim, h, p);
  dash(sim, h, p, m, speed);
  return true;
}

/** The nearest of those in the house, or -1. */
function raider(sim: Sim, h: Hearth, p: Person): number {
  const { zombies: z } = sim.s;
  let best = -1;
  let score = Infinity;
  for (const i of h.raid) {
    const d2 = z.alive[i] === 0 ? Infinity : (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
    if (d2 >= score) continue;
    score = d2;
    best = i;
  }
  return best;
}

/** Is there acid on the floor within so many pixels of this spot? */
const isWet = (sim: Sim, x: number, y: number, range: number): boolean =>
  sim.s.patches.some(q => q.kind === 'acid' && (q.x - x) ** 2 + (q.y - y) ** 2 < (q.radius + range) ** 2);

/** The nearest dry place in the same room, first of all behind his back. */
function dryPlace(sim: Sim, p: Person): { x: number; y: number } | null {
  const house = buildingAt(sim.world, p.x, p.y);
  for (let r = 8; r <= 40; r += 4)
    for (let k = 0; k < 12; k++) {
      const a = p.angle + PI + (((k + 1) >> 1) * (k % 2 === 0 ? -TAU : TAU)) / 12;
      const x = p.x + dcos(a) * r;
      const y = p.y + dsin(a) * r;
      if (isWet(sim, x, y, PACE.radius) || buildingAt(sim.world, x, y) !== house) continue;
      if (isFree(sim, x, y, PACE.radius, Who.Friend) && openLine(sim, p.x, p.y, x, y, Who.Friend, PACE.radius))
        return { x, y };
    }
  return null;
}

/**
 * Acid on the floor: he steps out of it with his eyes where they were, and waits there until it has dried up.
 * Returns false when there is none near him.
 */
export function leaveAcid(sim: Sim, p: Person, m: Mind): boolean {
  if (m.through || !isWet(sim, p.x, p.y, SHUN)) return false;
  if (m.doing !== 'guard') m.doing = 'stand';
  if (!isWet(sim, p.x, p.y, PACE.radius)) return true;
  const at = dryPlace(sim, p);
  if (!at) return false;
  const d = Math.sqrt((at.x - p.x) ** 2 + (at.y - p.y) ** 2);
  const step = Math.min(1, (paceOf(p, true) * DT) / d);
  settle(sim, p.x + (at.x - p.x) * step, p.y + (at.y - p.y) * step, PACE.radius, Who.Friend);
  p.x = contact.x;
  p.y = contact.y;
  return true;
}

/** They are in: a guard looks for a place from where he can shoot at the nearest one, out of its reach. */
export function lineUp(sim: Sim, h: Hearth, p: Person, m: Mind, speed: number, range: number): void {
  if (rethink(sim, m)) {
    const { zombies: z } = sim.s;
    const i = raider(sim, h, p);
    // One in the dark is only seen from close by.
    const dark = i >= 0 && lightAt(sim, z.x[i], z.y[i]) < LIGHT_RULE.dark;
    shelter(sim, h, p, i, (dark ? WATCH.darkRange : range) - 5);
  }
  dash(sim, h, p, m, speed);
}

/** With one of them at the throat everybody hits out, whatever is at hand, just hard enough to get free. */
export function hitOut(sim: Sim, p: Person, m: Mind): void {
  const { s } = sim;
  const { zombies: z } = s;
  if ((s.tick + p.id) % 3 !== 0 || s.tick - m.shoved < SHOVED.every * TICKS) return;
  const i = threat(sim, p, SHOVED.reach);
  if (i < 0) return;
  m.shoved = m.struck = s.tick;
  const angle = datan2(z.y[i] - p.y, z.x[i] - p.x);
  p.angle = angle;
  if (hurtZombie(sim, i, SHOVED.damage, HitKind.Blow, angle, SHOVED.push, By.Guard)) return;
  if (ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].mass > 3) return;
  z.state[i] = ZState.Stun;
  z.t[i] = 0;
  z.cool[i] = SHOVED.stun;
}
