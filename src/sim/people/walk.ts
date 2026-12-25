import { datan2, dcos, dsin, turnTo } from '../../core/dmath.ts';
import { PEOPLE } from '../../data/people.ts';
import { PACE } from '../../data/who.ts';
import { TILE } from '../../world/grid.ts';
import { Ev } from '../bus.ts';
import { contact, isFree, settle } from '../collide.ts';
import { Who } from '../gridmap.ts';
import { openLine } from '../reach.ts';
import type { Sim } from '../sim.ts';
import type { Person } from '../state.ts';
import { DT } from '../time.ts';
import { isFoul } from './ground.ts';
import type { Hearth, Mind } from './mind.ts';
import { loseWay } from './mind.ts';
import { plan, Step } from './way.ts';

/** Radians per second a person turns. */
const TURN = 9;

export function face(p: Person, angle: number): void {
  p.angle = turnTo(p.angle, angle, TURN * DT);
}

export function faceTo(p: Person, x: number, y: number): void {
  face(p, datan2(y - p.y, x - p.x));
}

/** Pixels per second in a hurry or at ease; wounds slow everybody down. */
export function paceOf(p: Person, hurry: boolean): number {
  return (hurry ? PACE.run : PEOPLE.walk) * (p.hurt ? PACE.limp : 1);
}

/** Pixels somebody looks ahead of his feet, and how far he turns aside for a puddle or a fire. */
const AHEAD = 6;
const ASIDE = [0, 0.7, -0.7, 1.45, -1.45];

/**
 * The way to go on when acid or fire lies ahead: round it if there is room, or NaN to wait until it is gone.
 * With one of them at his heels, or the player far ahead, nobody waits.
 */
function round(sim: Sim, p: Person, m: Mind, angle: number): number {
  if (isFoul(sim, p.x, p.y, PACE.radius)) return angle;
  for (const turn of ASIDE) {
    const x = p.x + dcos(angle + turn) * AHEAD;
    const y = p.y + dsin(angle + turn) * AHEAD;
    if (!isFoul(sim, x, y, PACE.radius) && (turn === 0 || isFree(sim, x, y, PACE.radius, Who.Friend)))
      return angle + turn;
  }
  return m.foe >= 0 || p.state === 'follow' ? angle : NaN;
}

/** One step towards a point. Doors and sills are taken without looking at walls. */
function advance(sim: Sim, p: Person, m: Mind, x: number, y: number, speed: number): void {
  const dx = x - p.x;
  const dy = y - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.01) return;
  const step = Math.min(d, speed * DT);
  if (m.through) {
    face(p, datan2(dy, dx));
    p.x += (dx / d) * step;
    p.y += (dy / d) * step;
    return;
  }
  const angle = round(sim, p, m, datan2(dy, dx));
  if (Number.isNaN(angle)) {
    m.stuck = 0;
    return;
  }
  face(p, angle);
  settle(sim, p.x + dcos(angle) * step, p.y + dsin(angle) * step, PACE.radius, Who.Friend);
  const got = Math.abs(contact.x - p.x) + Math.abs(contact.y - p.y);
  p.x = contact.x;
  p.y = contact.y;
  m.stuck = got < step * 0.35 ? m.stuck + 1 : 0;
}

/** Follows the way point by point. */
function along(sim: Sim, p: Person, m: Mind, speed: number): void {
  const { way } = m;
  let o = m.k * 3;
  // Cut a corner when the point after the next is in plain view already.
  if (m.k < m.n - 1 && !m.through && !m.wary && way[o + 2] === Step.Free && way[o + 5] === Step.Free)
    if ((sim.s.tick + p.id) % 4 === 0 && openLine(sim, p.x, p.y, way[o + 3], way[o + 4], Who.Friend, PACE.radius)) {
      m.k++;
      o += 3;
    }
  const kind = way[o + 2];
  const last = m.k === m.n - 1;
  const x = way[o];
  const y = way[o + 1];
  const d2 = (x - p.x) ** 2 + (y - p.y) ** 2;
  if (kind !== Step.Free && !m.through && d2 < 100) {
    m.through = true;
    // The door opens for a moment and falls shut again behind them.
    if (kind === Step.Door) sim.bus.emit(Ev.Door, x, y, 1);
  }
  if (d2 < 9) {
    if (kind === Step.Free) {
      // Behind the door walls count again.
      if (m.through && m.k > 0 && way[o - 1] === Step.Door) sim.bus.emit(Ev.Door, way[o - 3], way[o - 2], 0);
      m.through = false;
      remember(m, x, y);
    }
    if (!last) m.k++;
    else m.n = 0;
    return;
  }
  advance(sim, p, m, x, y, m.through && kind === Step.Over ? speed * 0.45 : speed);
}

function remember(m: Mind, x: number, y: number): void {
  m.ox = x;
  m.oy = y;
}

/** Is the last good place not here, but close enough to go back to? */
function nearBy(p: Person, m: Mind): boolean {
  const d2 = (p.x - m.ox) ** 2 + (p.y - m.oy) ** 2;
  return d2 > 9 && d2 < (PACE.nook * 2) ** 2;
}

/**
 * The line looked free, and yet a corner stuck out into it. Without this somebody could swing between the short
 * cut and the way round for ever.
 */
function mistrust(m: Mind, tick: number): void {
  m.wary = true;
  m.straight = false;
  m.n = 0;
  m.next = tick;
}

/**
 * One tick on the way to a place. Straight ahead when it is in sight, else along a way that is looked for
 * at most once per tick for the whole house. Returns true within `near` pixels of the goal.
 */
export function walkTo(
  sim: Sim,
  h: Hearth,
  p: Person,
  m: Mind,
  x: number,
  y: number,
  speed: number,
  near = 3,
): boolean {
  const d2 = (x - p.x) ** 2 + (y - p.y) ** 2;
  // Whoever has no way any more is not in a door any more.
  if (m.n === 0) m.through = false;
  if (d2 <= near * near && !m.through) {
    m.n = 0;
    m.stuck = 0;
    m.fails = 0;
    m.wary = false;
    return true;
  }
  // His place is burning, or acid lies on it: he comes back when it is over.
  if (!m.through && m.foe < 0 && d2 < (TILE * 4) ** 2 && isFoul(sim, x, y, PACE.radius)) {
    m.stuck = 0;
    return false;
  }
  const { tick } = sim.s;
  const moved = (x - m.gx) ** 2 + (y - m.gy) ** 2 > (TILE * 1.5) ** 2;
  if (moved) m.wary = false;
  else if (m.stuck > PACE.snag && !m.through && !m.wary) mistrust(m, tick);
  if (!m.through && !m.wary && tick >= m.look) {
    const hopeful = m.straight && !moved;
    m.look = tick + 10;
    m.straight = d2 < 480 * 480 && openLine(sim, p.x, p.y, x, y, Who.Friend, PACE.radius);
    if (m.straight) {
      m.n = 0;
      m.gx = x;
      m.gy = y;
      if ((p.x - m.ox) ** 2 + (p.y - m.oy) ** 2 > PACE.nook ** 2) remember(m, p.x, p.y);
    } else if (hopeful) mistrust(m, tick);
  }
  if (m.straight) advance(sim, p, m, x, y, speed);
  else {
    if (!m.through && (m.n === 0 || moved) && tick >= m.next && h.planned !== tick) {
      h.planned = tick;
      const found = plan(sim, p.x, p.y, x, y, false, m.way) || plan(sim, p.x, p.y, x, y, true, m.way);
      if (!found) {
        m.way.length = 0;
        // Slipped into a nook no way leads out of: back to where there was one, once, and look again from there.
        if (m.fails === 0 && nearBy(p, m)) m.way.push(m.ox, m.oy, Step.Free);
        else m.fails++;
        m.wary = true;
      }
      m.n = m.way.length / 3;
      m.k = 0;
      m.gx = x;
      m.gy = y;
      m.next = tick + (found ? 40 : m.n > 0 ? 0 : 150);
    }
    if (m.n > 0) along(sim, p, m, speed);
    else if (d2 > 400) advance(sim, p, m, x, y, speed * 0.6);
  }
  if (m.stuck > 40) {
    const { fails } = m;
    loseWay(m);
    m.wary = true;
    m.fails = fails + 1;
    m.look = tick + 30;
  }
  return false;
}

/** Nobody stops in a door or on a sill: he finishes that step, whatever else has come up in the meantime. */
export function passThrough(sim: Sim, h: Hearth, p: Person, m: Mind): boolean {
  if (!m.through || m.n === 0) return false;
  walkTo(sim, h, p, m, m.gx, m.gy, paceOf(p, true));
  return true;
}

/** Whether the last walks led nowhere, so that another goal is better. */
export const isLost = (m: Mind): boolean => m.fails > 2;

/** Sets somebody down at a place, without gliding there. */
export function putAt(p: Person, m: Mind, x: number, y: number): void {
  p.x = p.px = x;
  p.y = p.py = y;
  loseWay(m);
  remember(m, x, y);
}

/** Two people do not stand in the same spot; each gives way a little. */
export function makeRoom(sim: Sim, h: Hearth): void {
  const { people, player } = sim.s;
  for (let i = 0; i < people.length; i++) {
    const a = people[i];
    if (a.state !== 'base' && a.state !== 'follow') continue;
    const ma = h.minds[a.id];
    if (!ma || ma.through || ma.asleep) continue;
    for (let j = i + 1; j < people.length; j++) {
      const b = people[j];
      if (b.state === 'base' || b.state === 'follow') part(sim, a, b.x, b.y, 0.35);
    }
    if (ma.doing !== 'guard') part(sim, a, player.x, player.y, 0.8);
  }
}

function part(sim: Sim, a: Person, x: number, y: number, by: number): void {
  const dx = a.x - x;
  const dy = a.y - y;
  const d2 = dx * dx + dy * dy;
  if (d2 >= PACE.room * PACE.room || d2 === 0) return;
  const d = Math.sqrt(d2);
  settle(sim, a.x + (dx / d) * by, a.y + (dy / d) * by, PACE.radius, Who.Friend);
  a.x = contact.x;
  a.y = contact.y;
}
