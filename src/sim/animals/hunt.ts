import { dcos, dsin } from '../../core/dmath.ts';
import { ANIMALS, HERDS } from '../../data/nature.ts';
import { FISTS, WEAPON_IDS, WEAPONS, type WeaponId } from '../../data/weapons.ts';
import { heldWeapon } from '../arms.ts';
import { makeStack } from '../bag.ts';
import { layDown } from '../economy/drops.ts';
import { mark } from '../nature/marks.ts';
import { strikes } from '../reach.ts';
import { tally } from '../say.ts';
import type { Sim } from '../sim.ts';
import { DT } from '../time.ts';
import { distanceTo } from '../vehicle/body.ts';
import { flee } from './ground.ts';
import type { Animal, Pool } from './pool.ts';

/** Only rabbits and deer are game. Birds get away in time, and nobody harms a cat. */
export const isGame = (a: Animal): boolean => (a.kind === 'rabbit' || a.kind === 'deer') && a.stance !== 'dead';

/** Hurts an animal; (x, y) is where it came from. */
function wound(sim: Sim, pool: Pool, a: Animal, damage: number, x: number, y: number): void {
  a.hp -= damage;
  if (a.hp > 0) {
    flee(sim, pool, a, x, y);
    return;
  }
  a.stance = 'dead';
  a.z = 0;
  a.fear = 0;
  a.rest = HERDS.lies;
  mark(sim.s, `hunt${a.id}`);
  tally(sim, 'game');
  const [lo, hi] = ANIMALS[a.kind].food;
  layDown(sim, a.x, a.y, makeStack('food', sim.rng.loot.between(lo, hi)));
}

/** Everything that flies along a line and hits hard enough: bullets and arrows. Returns true for a hit. */
function along(sim: Sim, pool: Pool, x0: number, y0: number, x1: number, y1: number, damage: number): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l2 = dx * dx + dy * dy;
  let hit = false;
  for (const a of pool.list) {
    if (!isGame(a)) continue;
    const r = ANIMALS[a.kind].radius + 2.5;
    const k = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((a.x - x0) * dx + (a.y - y0) * dy) / l2));
    if ((a.x - x0 - dx * k) ** 2 + (a.y - y0 - dy * k) ** 2 > r * r) continue;
    wound(sim, pool, a, damage, x0, y0);
    hit = true;
  }
  return hit;
}

export function shotAt(sim: Sim, pool: Pool, e: number): void {
  const { bus } = sim;
  const id = WEAPON_IDS[bus.c(e)];
  const def = id ? WEAPONS[id] : null;
  if (def?.type === 'gun') along(sim, pool, bus.x(e), bus.y(e), bus.a(e), bus.b(e), def.damage);
}

export function inRange(sim: Sim, pool: Pool, x: number, y: number, r: number): void {
  for (const a of pool.list)
    if (isGame(a) && (a.x - x) ** 2 + (a.y - y) ** 2 < r * r) wound(sim, pool, a, 1000, x, y);
}

/** Share of a swing after which the blow lands, the same as against zombies. */
const LANDS = 0.3;

/** A blow of the player that lands in this tick. */
function blow(sim: Sim, pool: Pool): void {
  const { player: p } = sim.s;
  const before = pool.swing;
  pool.swing = p.swing;
  if (p.mode !== 'free' || before >= LANDS || p.swing < LANDS) return;
  const stack = heldWeapon(p);
  const def = stack ? WEAPONS[stack.id as WeaponId] : FISTS;
  if (def.type !== 'melee') return;
  const fx = dcos(p.angle);
  const fy = dsin(p.angle);
  for (const a of pool.list) {
    if (!isGame(a)) continue;
    const dx = a.x - p.x;
    const dy = a.y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > def.reach + ANIMALS[a.kind].radius || (d > 9 && dx * fx + dy * fy < def.arc * d)) continue;
    if (strikes(sim, p.x, p.y, a.x, a.y)) wound(sim, pool, a, def.damage, p.x, p.y);
  }
}

/** Blows, arrows and bumpers of this tick. */
export function stepHunt(sim: Sim, pool: Pool): void {
  const { s } = sim;
  blow(sim, pool);
  for (const q of s.shots) {
    if (q.kind !== 'arrow' || q.from !== 0 || q.t <= 0) continue;
    // From where it was to where it will be, so that it does not matter who moves first.
    if (along(sim, pool, q.px, q.py, q.x + q.vx * DT, q.y + q.vy * DT, q.damage)) q.t = 0;
  }
  for (const v of s.vehicles) {
    if (v.kind !== 'truck' || Math.abs(v.speed) < HERDS.carKills) continue;
    for (const a of pool.list)
      if (isGame(a) && distanceTo(v, a.x, a.y) < ANIMALS[a.kind].radius) wound(sim, pool, a, 1000, v.x, v.y);
  }
}
