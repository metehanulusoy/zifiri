import { PI } from '../../core/dmath.ts';
import { HOME } from '../../data/loot.ts';
import type { StructureKind } from '../../data/structures.ts';
import { MAP, TILE } from '../../world/grid.ts';
import { makeStack, putStack } from '../bag.ts';
import type { Sim } from '../sim.ts';
import { midX, midY } from './places.ts';
import { tileReason } from './site.ts';
import { setUp } from './works.ts';

/** Marked places of the fire station and what its crew left standing there. */
const FIRST: readonly (readonly [string, StructureKind])[] = [
  ['bunk', 'bed'],
  ['generator', 'generator'],
  ['projector', 'projector'],
  ['chest', 'chest'],
];

/** The free tile nearest to a marked place, in the same house, or -1. */
function tileFor(sim: Sim, kind: StructureKind, px: number, py: number): number {
  const { building } = sim.world;
  const cx = Math.floor(px / TILE);
  const cy = Math.floor(py / TILE);
  const house = building[cy * MAP + cx];
  let best = -1;
  let near = Infinity;
  for (let y = cy - 3; y <= cy + 3; y++)
    for (let x = cx - 3; x <= cx + 3; x++) {
      const d = (x - cx) ** 2 + (y - cy) ** 2;
      if (d >= near || building[y * MAP + x] !== house || tileReason(sim, kind, x, y) !== '') continue;
      near = d;
      best = y * MAP + x;
    }
  return best;
}

/** On the first morning a bed, a cold generator, a floodlight and a chest already stand in the fire station. */
export function furnish(sim: Sim): void {
  const { s, world } = sim;
  for (const [spot, kind] of FIRST) {
    if (s.structures.some(st => st?.kind === kind)) continue;
    const at = world.spots.find(q => q.kind === spot);
    const tile = at ? tileFor(sim, kind, at.x, at.y) : -1;
    if (!at || tile < 0) continue;
    const st = setUp(sim, kind, tile % MAP, Math.floor(tile / MAP), Math.round(at.angle / (PI / 2)));
    st.angle = at.angle;
    if (kind === 'generator') st.fuel = HOME.startFuel;
    if (kind === 'chest') for (const [id, n] of HOME.startChest) putStack(st.store!, makeStack(id, n));
    if (kind !== 'bed') continue;
    s.base.bed = st.id;
    s.base.x = midX(st);
    s.base.y = midY(st);
  }
}
