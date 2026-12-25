import { dcos, dsin, TAU } from '../core/dmath.ts';
import { BUILD } from '../data/structures.ts';
import { LIGHT_RULE } from '../data/zombies.ts';
import { castRay } from '../world/cast.ts';
import { EDGE_BULLET, TILE } from '../world/grid.ts';
import { lightSeen } from './light.ts';
import type { Sim } from './sim.ts';
import type { Structure } from './state.ts';

/** Directions, and the shares of its range at which the ground is looked at. */
const ROUND = 16;
const RINGS = [0.35, 0.6, 0.85] as const;

/**
 * How much of the ground before a turret lies in the light right now: 0 none of it, 1 a part, 2 all. Whatever stands
 * in the dark it does not see (traps.ts). This is for whoever looks on: it changes nothing.
 */
export function litAround(sim: Sim, st: Structure): 0 | 1 | 2 {
  const x = st.x * TILE + TILE / 2;
  const y = st.y * TILE + TILE / 2;
  let free = 0;
  let lit = 0;
  for (let k = 0; k < ROUND; k++) {
    const c = dcos((k / ROUND) * TAU);
    const s = dsin((k / ROUND) * TAU);
    const far = castRay(sim.world, x, y, c, s, BUILD.turretRange, EDGE_BULLET);
    for (const q of RINGS) {
      const r = BUILD.turretRange * q;
      if (r > far) break;
      free++;
      if (lightSeen(sim, x + c * r, y + s * r) >= LIGHT_RULE.dark) lit++;
    }
  }
  return lit === 0 ? 0 : lit < free * 0.9 ? 1 : 2;
}
