import type { ItemId } from '../../data/items.ts';
import { countIn } from '../bag.ts';
import { midX, midY } from '../economy/places.ts';
import type { Point } from '../happenings/place.ts';
import type { Sim } from '../sim.ts';
import type { GameState } from '../state.ts';

/** The chest or the vehicle in which a thing lies. */
export function inStore(s: GameState, id: ItemId): Point | null {
  for (const st of s.structures) if (st?.store && countIn(st.store, id) > 0) return { x: midX(st), y: midY(st) };
  return s.vehicles.find(v => countIn(v.store, id) > 0) ?? null;
}

/** Where a thing lies that there is only one of, null while it is in the bag or nowhere in the town. */
export function whereIs({ s, world }: Sim, id: ItemId): Point | null {
  if (countIn(s.player.slots, id) > 0) return null;
  const at = inStore(s, id) ?? s.drops.find(d => d.stack.id === id);
  if (at) return at;
  for (const r of s.relics)
    if (countIn(r.slots, id) > 0) return { x: s.zombies.x[r.zombie], y: s.zombies.y[r.zombie] };
  for (const [prop, box] of s.boxes) if (countIn(box.items, id) > 0) return world.props[prop];
  return null;
}
