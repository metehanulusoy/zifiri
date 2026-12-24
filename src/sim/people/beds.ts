import { dcos, dsin, PI, TAU } from '../../core/dmath.ts';
import { PACE } from '../../data/who.ts';
import { sees } from '../../world/cast.ts';
import { EDGE_BLOCKS } from '../../world/grid.ts';
import { isFree } from '../collide.ts';
import { isHome, midX, midY } from '../economy/places.ts';
import { Who } from '../gridmap.ts';
import type { Sim } from '../sim.ts';
import type { Hearth } from './mind.ts';
import { buildingAt } from './roster.ts';

/** Furniture of the town one can sleep in: places side by side, and height of the mattress. */
const BEDS: Partial<Record<string, readonly [number, number]>> = {
  bed: [1, 7],
  doubleBed: [2, 7],
  bunk: [1, 9],
  wardBed: [1, 9],
  mattress: [1, 4],
};

/** Adds a bed and the floor beside it. Without room beside it nobody walks there, but it still counts. */
function add(sim: Sim, h: Hearth, x: number, y: number, angle: number, lift: number): void {
  let sx = NaN;
  let sy = NaN;
  for (let r = 13; r < 26 && Number.isNaN(sx); r += 3)
    for (let k = 0; k < 8; k++) {
      const a = angle + PI / 2 + (k * TAU) / 8;
      const px = x + dcos(a) * r;
      const py = y + dsin(a) * r;
      if (!isFree(sim, px, py, PACE.radius, Who.Friend) || !sees(sim.world, x, y, px, py, EDGE_BLOCKS)) continue;
      sx = px;
      sy = py;
      break;
    }
  h.beds.push({ x, y, sx, sy, angle, lift });
}

/** Counts the beds of the house: those that were built, then those that were there before. */
export function findBeds(sim: Sim, h: Hearth): void {
  const { s, world } = sim;
  h.beds.length = 0;
  for (const st of s.structures)
    if (st?.kind === 'bed' && st.id !== s.base.bed && isHome(s, st))
      add(sim, h, midX(st), midY(st), (st.rot * PI) / 2, 7);
  const home = buildingAt(world, s.base.x, s.base.y);
  if (home !== 0)
    for (const p of world.props) {
      const def = p.building === home ? BEDS[p.kind] : undefined;
      if (!def) continue;
      const angle = (p.rot * PI) / 2;
      for (let k = 0; k < def[0]; k++) {
        const off = (k - (def[0] - 1) / 2) * 14;
        add(sim, h, p.x - dsin(angle) * off, p.y + dcos(angle) * off, angle, def[1] + p.z);
      }
    }
  // Without a bed of his own the player takes the first one.
  if (s.base.bed < 0 || !s.structures[s.base.bed]) h.beds.shift();
}
