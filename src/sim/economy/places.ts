import type { Role } from '../../data/people.ts';
import { BUILD, STRUCTURES, type StructureKind } from '../../data/structures.ts';
import { sees } from '../../world/cast.ts';
import { EDGE_BLOCKS, TILE } from '../../world/grid.ts';
import { inBase } from '../bag.ts';
import { withinReach } from '../interact.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Structure } from '../state.ts';

const onEdge = (st: Structure): boolean => STRUCTURES[st.kind].place === 'edge';

/** Middle of a structure in pixels; walls stand on the border of their tile. */
export const midX = (st: Structure): number => st.x * TILE + (onEdge(st) && st.rot & 1 ? 0 : TILE / 2);
export const midY = (st: Structure): number => st.y * TILE + (onEdge(st) && !(st.rot & 1) ? 0 : TILE / 2);

export function isHome(s: GameState, st: Structure): boolean {
  return inBase(s, midX(st), midY(st));
}

/** Does a generator feed the base right now? */
export const hasPower = (s: GameState): boolean =>
  s.structures.some(st => st?.kind === 'generator' && st.on && st.fuel > 0 && isHome(s, st));

export function distance2(s: GameState, st: Structure): number {
  return (midX(st) - s.player.x) ** 2 + (midY(st) - s.player.y) ** 2;
}

/** Is nothing but air between the player and the middle of something? Cupboards are not opened through a wall. */
export function isOpenTo(sim: Sim, x: number, y: number): boolean {
  const { player: p } = sim.s;
  return sees(sim.world, p.x, p.y, x, y, EDGE_BLOCKS);
}

/** Can the player lay hands on a structure? Walls stand on the border itself, everything else behind it. */
export function reaches(sim: Sim, st: Structure, reach: number): boolean {
  const x = midX(st);
  const y = midY(st);
  if (onEdge(st)) return withinReach(sim, x, y, reach);
  return distance2(sim.s, st) <= reach * reach && isOpenTo(sim, x, y);
}

/** Structure with this number, or null when it is gone. */
export function structure(s: GameState, id: number): Structure | null {
  return Number.isInteger(id) && id >= 0 ? (s.structures[id] ?? null) : null;
}

/** Level of the best work bench of the base in range of the player, 0 without one. */
export function benchLevel(s: GameState): number {
  let best = 0;
  for (const st of s.structures)
    if (st?.kind === 'workbench' && st.level > best && isHome(s, st) && distance2(s, st) <= BUILD.benchRange ** 2)
      best = st.level;
  return best;
}

export function hasNear(s: GameState, kind: StructureKind): boolean {
  return s.structures.some(st => st?.kind === kind && isHome(s, st) && distance2(s, st) <= BUILD.benchRange ** 2);
}

/** Is somebody with this trade living in the base, on his feet and not out scavenging? */
export function atHome(s: GameState, role: Role): boolean {
  return s.people.some(q => q.role === role && q.state === 'base');
}

/** How many live in the base, those on an errand included. */
export function household(s: GameState): number {
  return s.people.filter(q => q.state === 'base' || q.state === 'away').length;
}
