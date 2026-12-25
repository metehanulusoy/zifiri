import { clamp, dcos, dsin, TAU } from '../../core/dmath.ts';
import { PEOPLE } from '../../data/people.ts';
import { LINES, PACE } from '../../data/who.ts';
import { sees } from '../../world/cast.ts';
import { TILE } from '../../world/grid.ts';
import { Ev } from '../bus.ts';
import { isFree } from '../collide.ts';
import { Who } from '../gridmap.ts';
import { openLine } from '../reach.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { Person } from '../state.ts';
import { leaveAcid } from './danger.ts';
import type { Hearth, Mind } from './mind.ts';
import { fact, isAtHome, moveIn, nameKey, note, RIDING } from './roster.ts';
import { faceTo, paceOf, putAt, walkTo } from './walk.ts';

/** Pixels between two marks on the player's trail, and numbers kept of it. */
const MARK = 24;
const TRAIL = 48;

/** The player leaves a trail, so that nobody gets lost behind him. */
export function markTrail(sim: Sim, h: Hearth): void {
  const { player: p, people } = sim.s;
  if (sim.s.tick % 6 !== 0) return;
  if (!people.some(q => q.state === 'follow')) {
    h.trail.length = 0;
    return;
  }
  const { trail } = h;
  const n = trail.length;
  if (n > 0 && (trail[n - 2] - p.x) ** 2 + (trail[n - 1] - p.y) ** 2 < MARK * MARK) return;
  trail.push(p.x, p.y);
  if (trail.length > TRAIL) trail.splice(0, 2);
}

/** Out there somewhere: keeps still, looks up when the player is near, and calls out once. */
export function wait(sim: Sim, p: Person, m: Mind): void {
  const { s, world } = sim;
  const { player } = s;
  m.doing = p.hurt ? 'lie' : 'sit';
  const d2 = (player.x - p.x) ** 2 + (player.y - p.y) ** 2;
  if (d2 > PACE.call * PACE.call || player.mode === 'dead') return;
  if (d2 < PACE.notice * PACE.notice && sees(world, p.x, p.y, player.x, player.y)) {
    if (!p.hurt) m.doing = 'stand';
    faceTo(p, player.x, player.y);
  }
  if (s.tick % 30 !== 0 || fact(s, p, 'heard') > 0) return;
  note(s, p, 'heard', 1);
  sim.bus.emit(Ev.Talk, p.x, p.y, p.id);
  say(sim, `people.call.${p.who % LINES.call}`);
}

/** On the player's back. Whoever is let go stays where he is. */
export function beCarried(sim: Sim, p: Person, m: Mind): void {
  const { player } = sim.s;
  m.doing = 'carried';
  if (player.carrying !== p.id || player.mode === 'dead') {
    if (player.carrying === p.id) player.carrying = -1;
    setDown(p, m);
    return;
  }
  p.x = player.x;
  p.y = player.y;
  p.angle = player.angle;
  if (player.vehicle < 0 && isAtHome(sim, p.x, p.y)) moveIn(sim, p);
}

/** Stays behind and waits right here until the player comes back. */
export function setDown(p: Person, m: Mind): void {
  p.state = 'waiting';
  p.region = 0;
  putAt(p, m, p.x, p.y);
}

/** A free place next to a point. */
export function beside(sim: Sim, x: number, y: number, far: number): { x: number; y: number } | null {
  for (let r = far; r < far + 40; r += 8)
    for (let k = 0; k < 12; k++) {
      const px = x + dcos((k * TAU) / 12) * r;
      const py = y + dsin((k * TAU) / 12) * r;
      if (isFree(sim, px, py, PACE.radius, Who.Friend) && sees(sim.world, x, y, px, py)) return { x: px, y: py };
    }
  return null;
}

/** Gets into the truck behind the player. Returns true once aboard. */
function climbIn(sim: Sim, p: Person): boolean {
  const { player, vehicles } = sim.s;
  const v = player.vehicle < 0 ? undefined : vehicles[player.vehicle];
  if (v?.kind !== 'truck' || (v.x - p.x) ** 2 + (v.y - p.y) ** 2 > 60 * 60) return false;
  p.state = 'carried';
  p.region = RIDING;
  return true;
}

/** Sits in the truck until the player gets out. */
export function ride(sim: Sim, p: Person, m: Mind): void {
  const { player, vehicles } = sim.s;
  const v = player.vehicle < 0 ? undefined : vehicles[player.vehicle];
  m.doing = 'carried';
  if (v) {
    p.x = v.x;
    p.y = v.y;
    p.angle = v.angle;
    return;
  }
  p.state = 'follow';
  p.region = 0;
  const at = beside(sim, player.x, player.y, 14) ?? player;
  putAt(p, m, at.x, at.y);
}

/** Brings somebody who fell far behind back onto the player's trail, out of sight. */
function catchUp(sim: Sim, h: Hearth, p: Person, m: Mind): void {
  const { player } = sim.s;
  const { trail } = h;
  for (let i = trail.length - 2; i >= 0; i -= 2) {
    const d2 = (trail[i] - player.x) ** 2 + (trail[i + 1] - player.y) ** 2;
    if (d2 < (PACE.lost - 50) ** 2) continue;
    if (d2 > (PACE.lost + 60) ** 2 || !isFree(sim, trail[i], trail[i + 1], PACE.radius, Who.Friend)) return;
    putAt(p, m, trail[i], trail[i + 1]);
    return;
  }
}

/** Walks behind the player, a little further back for everybody who joined later. */
export function follow(sim: Sim, h: Hearth, p: Person, m: Mind, danger: boolean): void {
  const { s } = sim;
  const { player } = s;
  m.doing = 'stand';
  if (player.mode === 'dead') {
    setDown(p, m);
    say(sim, 'people.waits', { name: nameKey(p) });
    return;
  }
  if (climbIn(sim, p)) return;
  // Through the door first, and the door shut.
  if (!m.through && isAtHome(sim, p.x, p.y)) {
    moveIn(sim, p);
    m.moving = false;
    m.timer = 0;
    return;
  }
  const d = Math.sqrt((player.x - p.x) ** 2 + (player.y - p.y) ** 2);
  if (d > PACE.lost && s.tick % 20 === 0) {
    if (p.hurt) {
      // The wounded cannot keep up; they sit down and hope to be fetched.
      setDown(p, m);
      say(sim, 'people.waits', { name: nameKey(p) });
      return;
    }
    catchUp(sim, h, p, m);
  }
  let rank = 0;
  for (const q of s.people) if (q.state === 'follow' && q.id < p.id) rank++;
  const [far, near] = PACE.follow;
  const back = rank * PACE.room;
  // Being near counts only without a wall in between.
  const reached = d < near + back && openLine(sim, p.x, p.y, player.x, player.y, Who.Friend, 2);
  if (reached) m.moving = false;
  else if (d > far + back || d < near + back) m.moving = true;
  if (!m.moving) {
    if (leaveAcid(sim, p, m)) return;
    faceTo(p, player.x + dcos(player.angle) * 60, player.y + dsin(player.angle) * 60);
    return;
  }
  // The further behind, the faster; with zombies about nobody strolls.
  const hurry = clamp((d - near - back) / (TILE * 2.5), 0, 1);
  const speed = danger ? PACE.run : PEOPLE.walk + (PACE.run - PEOPLE.walk) * hurry;
  walkTo(sim, h, p, m, player.x, player.y, p.hurt ? paceOf(p, danger) : speed, 8);
}
