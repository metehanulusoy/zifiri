import type { World } from '../../world/grid.ts';
import { buildingAt } from '../people/roster.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';

/** How many names the texts have for what was kept in such a house: food.house.0 and so on. */
export const LARDERS: Partial<Record<string, number>> = { house: 4, cabin: 2, bakery: 2, cafe: 2, grocery: 3 };

/** Text key of the food in a cupboard, '' where nobody would expect any. */
export function foodName(w: World, prop: number): string {
  const { x, y } = w.props[prop];
  const id = buildingAt(w, x, y);
  const kind = w.buildings.find(b => b.id === id)?.kind ?? '';
  const names = LARDERS[kind];
  return names ? `food.${kind}.${prop % names}` : '';
}

/** Food is one thing in the bag, but on the shelf of a bakery it is bread and in the woods chestnuts. */
export function tellFood(sim: Sim, prop: number): void {
  const what = foodName(sim.world, prop);
  if (what) say(sim, 'say.food', { what: '@' + what });
}
