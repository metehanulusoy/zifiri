import { ITEMS } from '../data/items.ts';
import { FISTS, SHOVE, WEAPONS, type WeaponId } from '../data/weapons.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../data/zombies.ts';
import type { InputFrame } from '../sim/input.ts';
import { Btn } from '../sim/input.ts';
import { lightSeen } from '../sim/light.ts';
import type { Sim } from '../sim/sim.ts';
import { ZState } from '../sim/state.ts';
import { sees } from '../world/cast.ts';
import { angleBetween, length } from './math.ts';
import { ASSIST } from './tuning.ts';

/** Farther away than this nobody can point a finger at anything, world pixels. */
const FARTHEST = 260;
/** In the dark only what stands this near is seen. */
const DARK = 96;
const DIM = 0.12;
/** A blow lands a little further than the arm, because everybody moves. */
const LEAP = 16;

/** Share of the cone in which the help is complete. A larger one would make the edge feel sticky. */
const CORE = 0.45;
/** Things fly about this far. */
const THROW = 170;

/** How far the thing in the hand reaches. */
export function armLength(sim: Sim): number {
  const { player: p } = sim.s;
  const held = p.slots[p.hot];
  const group = held ? ITEMS[held.id].group : null;
  if (group === 'thrown') return THROW;
  if (!held || group !== 'weapon') return FISTS.reach + LEAP;
  const def = WEAPONS[held.id as WeaponId];
  return def.type === 'gun' ? Math.min(def.range, FARTHEST) : def.reach + LEAP;
}

/** Help must not know more than the eyes: no sleepers, nobody behind a wall, nobody far off in the dark. */
function isTarget(sim: Sim, i: number, d: number): boolean {
  const { player: p, zombies: z } = sim.s;
  if (z.state[i] === ZState.Sleep && d > SHOVE.reach + LEAP) return false;
  if (d > DARK && lightSeen(sim, z.x[i], z.y[i]) < DIM) return false;
  return sees(sim.world, p.x, p.y, z.x[i], z.y[i]);
}

/**
 * Bends an aim towards the zombie nearest to its line, for thumbs that cannot point as finely as a mouse.
 * `strength` is the setting: 0 off, 1 up to 12 degrees, 2 up to 18, measured to the edge of the body. Near the
 * line the aim rests on the middle of the body; from there to the limit it lets go evenly, so it never jumps.
 */
export function assist(sim: Sim, angle: number, strength: 0 | 1 | 2): number {
  const cone = ASSIST[strength];
  if (cone <= 0) return angle;
  const { player: p, zombies: z } = sim.s;
  const reach = armLength(sim);
  let least: number = cone;
  let bend = 0;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] !== 1) continue;
    const dx = z.x[i] - p.x;
    const dy = z.y[i] - p.y;
    const d = length(dx, dy);
    const { radius } = ZOMBIES[ZOMBIE_KINDS[z.kind[i]]];
    if (d - radius > reach || d < 1) continue;
    const to = angleBetween(angle, Math.atan2(dy, dx));
    const off = Math.max(0, Math.abs(to) - Math.asin(Math.min(1, radius / d)));
    if (off >= least || !isTarget(sim, i, d)) continue;
    least = off;
    bend = to;
  }
  if (bend === 0) return angle;
  const core = cone * CORE;
  const width = Math.abs(bend) - least;
  const rest = Math.max(0, (least - core) / (cone - core)) * (cone + width);
  return angle + bend - Math.sign(bend) * rest;
}

export function holdsGun(sim: Sim): boolean {
  const { player: p } = sim.s;
  const id = p.slots[p.hot]?.id;
  return id !== undefined && ITEMS[id].group === 'weapon' && WEAPONS[id as WeaponId].type === 'gun';
}

/**
 * Bends the aim of a frame in place. With a blade only the blow itself is helped, so the lamp stays where it
 * is pointed. With a gun the help is always there: jumping on the last moment would spoil a steady aim.
 */
export function assistFrame(sim: Sim, f: InputFrame, strength: 0 | 1 | 2): void {
  if (strength === 0 || ((f.buttons & (Btn.Fire | Btn.Alt)) === 0 && !holdsGun(sim))) return;
  const angle = Math.atan2(f.ay, f.ax);
  const to = assist(sim, angle, strength);
  if (to === angle) return;
  const l = length(f.ax, f.ay);
  f.ax = Math.cos(to) * l;
  f.ay = Math.sin(to) * l;
}

/**
 * The target for a short touch: whoever stands at this point, else the nearest one in reach. -1 for none.
 * When `sure`, only somebody at the point counts.
 */
export function nearestTarget(sim: Sim, x: number, y: number, around: number, sure: boolean): number {
  const { player: p, zombies: z } = sim.s;
  const reach = armLength(sim);
  let best = -1;
  let score = Infinity;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] !== 1) continue;
    const d = length(z.x[i] - p.x, z.y[i] - p.y);
    const { radius } = ZOMBIES[ZOMBIE_KINDS[z.kind[i]]];
    if (d - radius > reach) continue;
    const miss = length(z.x[i] - x, z.y[i] - y);
    const touched = miss <= around + radius;
    // Whoever was touched comes before everybody who merely stands closer.
    const v = touched ? miss - 1e4 : d;
    if ((sure && !touched) || v >= score || !isTarget(sim, i, d)) continue;
    score = v;
    best = i;
  }
  return best;
}
