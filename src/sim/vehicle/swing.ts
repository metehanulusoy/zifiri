import { dcos, dsin } from '../../core/dmath.ts';
import { TRUCK_FEEL } from '../../data/nature.ts';
import { isFree } from '../collide.ts';
import { Who } from '../gridmap.ts';
import type { Sim } from '../sim.ts';
import type { Vehicle } from '../state.ts';
import { SHAPES } from './body.ts';

/**
 * Turning a truck round on the spot as a driver does it: tail back and to the side, then nose first. Three moments of it,
 * with the place of the middle in tightest radii (behind is negative) and the angle turned so far.
 */
const POSES = [
  [-0.6, -0.2, 0.7],
  [-1, -0.9, 1.5],
  [-1.8, -0.35, 2.4],
] as const;

function fits(sim: Sim, v: Vehicle, side: number): boolean {
  const { at, r } = SHAPES.truck;
  const { radius } = TRUCK_FEEL;
  const c = dcos(v.angle);
  const s = dsin(v.angle);
  for (const [ahead, across, turned] of POSES) {
    const lx = ahead * radius;
    const ly = across * radius * side;
    const x = v.x + lx * c - ly * s;
    const y = v.y + lx * s + ly * c;
    const a = v.angle + turned * side;
    for (const k of at) if (!isFree(sim, x + dcos(a) * k, y + dsin(a) * k, r, Who.Friend)) return false;
  }
  return true;
}

/** Which way the nose can come round: 1 clockwise, -1 the other way, 0 when it is too narrow here. */
export function roomToSwing(sim: Sim, v: Vehicle, likes: number): number {
  const first = likes < 0 ? -1 : 1;
  if (fits(sim, v, first)) return first;
  return fits(sim, v, -first) ? -first : 0;
}
