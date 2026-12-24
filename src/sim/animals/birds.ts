import { clamp, datan2, dcos, dsin, turnTo } from '../../core/dmath.ts';
import { hash2 } from '../../core/rng.ts';
import { ANIMALS, BIRDS } from '../../data/nature.ts';
import { Ev } from '../bus.ts';
import { From, makeNoise } from '../noise.ts';
import type { Sim } from '../sim.ts';
import { daylight, DT } from '../time.ts';
import { stepGround } from './ground.ts';
import { between, create, onWing, roll, type Animal, type Pool } from './pool.ts';

export const isBird = (a: Animal): boolean => a.kind === 'crow' || a.kind === 'gull';

/** Sends one bird up, away from a point. */
function takeOff(pool: Pool, a: Animal, x: number, y: number): void {
  const away = datan2(a.y - y, a.x - x) + (roll(pool, a) - 0.5) * 1.3;
  a.toX = dcos(away);
  a.toY = dsin(away);
  a.fear = between(pool, a, ANIMALS[a.kind].flee);
  a.stance = 'fly';
}

/** The whole flock goes up at once. Everybody around hears it and knows that somebody is there. */
export function startle(sim: Sim, pool: Pool, first: Animal, x: number, y: number): void {
  let n = 0;
  for (const a of pool.list) {
    if (a.herd !== first.herd || !isBird(a) || onWing(a)) continue;
    if ((a.x - first.x) ** 2 + (a.y - first.y) ** 2 > BIRDS.flock ** 2) continue;
    takeOff(pool, a, x, y);
    n++;
  }
  if (n === 0) return;
  sim.bus.emit(Ev.Birds, first.x, first.y, n);
  makeNoise(sim, first.x, first.y, BIRDS.noise, From.World);
}

/** Birds from nowhere, for flocks that something else has startled. */
export function strangers(sim: Sim, pool: Pool, x: number, y: number): void {
  const { s } = sim;
  const [lo, hi] = BIRDS.strangers;
  const n = lo + (hash2(Math.floor(x), Math.floor(y), s.tick) % (hi - lo + 1));
  for (let k = 0; k < n; k++) {
    const a = create((1 << 20) + ((s.tick * 8 + k) % (1 << 20)), 'crow', x, y, -1, pool.seed);
    a.x = a.px = x + (roll(pool, a) - 0.5) * 40;
    a.y = a.py = y + (roll(pool, a) - 0.5) * 40;
    takeOff(pool, a, x, y);
    pool.list.push(a);
  }
}

/** One tick of a crow or a gull. Returns false when it is out of sight. */
export function stepBird(sim: Sim, pool: Pool, a: Animal): boolean {
  const def = ANIMALS[a.kind];
  if (a.stance === 'glide') {
    land(sim, pool, a);
    return true;
  }
  if (a.stance !== 'fly') {
    stepGround(sim, pool, a);
    // At dusk they leave for the night, one after the other and without a sound.
    if (daylight(sim.s) < BIRDS.dark && roll(pool, a) < 0.02) takeOff(pool, a, a.x - 1, a.y);
    return true;
  }
  a.fear -= DT;
  const k = clamp(a.z / 26, 0.35, 1);
  a.angle = turnTo(a.angle, datan2(a.toY, a.toX), 6 * DT);
  a.x += dcos(a.angle) * def.run * k * DT;
  a.y += dsin(a.angle) * def.run * k * DT;
  a.z = Math.min(BIRDS.height, a.z + BIRDS.rise * DT);
  a.phase += BIRDS.beat * DT;
  if (a.fear > 0) return true;
  a.gone = between(pool, a, BIRDS.away);
  return false;
}

/** Comes down to its place in a long, flat glide. */
function land(sim: Sim, pool: Pool, a: Animal): void {
  const def = ANIMALS[a.kind];
  const dx = a.homeX - a.x;
  const dy = a.homeY - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 3) {
    a.x = a.homeX;
    a.y = a.homeY;
    a.z = 0;
    a.stance = 'stand';
    a.rest = 0.5 + roll(pool, a);
    return;
  }
  const { player: p } = sim.s;
  if (d < 120 && (p.x - a.homeX) ** 2 + (p.y - a.homeY) ** 2 < def.sight ** 2) {
    takeOff(pool, a, p.x, p.y);
    return;
  }
  const step = Math.min(d, def.run * clamp(d / 90, 0.3, 0.9) * DT);
  a.angle = datan2(dy, dx);
  a.x += (dx / d) * step;
  a.y += (dy / d) * step;
  a.z = Math.min(BIRDS.height, d * 0.4);
  a.phase += BIRDS.beat * 0.6 * DT;
}

/** Counts the absent ones down and brings them back when the coast is clear. */
export function comeBack(sim: Sim, pool: Pool): void {
  const { player: p } = sim.s;
  const dark = daylight(sim.s) < BIRDS.dark;
  for (let i = pool.away.length - 1; i >= 0; i--) {
    const a = pool.away[i];
    if (a.gone > 0) a.gone -= DT;
    if (a.gone > 0 || dark || a.herd < 0) continue;
    const safe = ANIMALS[a.kind].sight * BIRDS.safe;
    if ((p.x - a.homeX) ** 2 + (p.y - a.homeY) ** 2 < safe * safe) continue;
    // From the far side, so that nobody sees them appear.
    const from = datan2(a.homeY - p.y, a.homeX - p.x) + (roll(pool, a) - 0.5) * 1.6;
    a.x = a.px = a.homeX + dcos(from) * BIRDS.from;
    a.y = a.py = a.homeY + dsin(from) * BIRDS.from;
    a.z = BIRDS.height;
    a.stance = 'glide';
    pool.away.splice(i, 1);
    pool.list.push(a);
  }
}
