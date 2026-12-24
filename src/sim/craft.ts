import { BAG, type Cost } from '../data/items.ts';
import { CRAFT } from '../data/loot.ts';
import { RECIPES, TRUCK_UPGRADES } from '../data/recipes.ts';
import { canPay, inBase, pay } from './bag.ts';
import { Ev } from './bus.ts';
import { advance, begin } from './economy/acts.ts';
import { canCraft, make, recipeOf } from './economy/making.ts';
import { benchLevel } from './economy/places.ts';
import { say } from './say.ts';
import type { Sim, System } from './sim.ts';
import type { GameState, Vehicle } from './state.ts';

export { canCraft, recipeOf };

type TruckPart = keyof typeof TRUCK_UPGRADES;
const PARTS = Object.keys(TRUCK_UPGRADES) as TruckPart[];

const truckOf = (s: GameState): Vehicle | undefined => s.vehicles.find(v => v.kind === 'truck');

/** Why the truck cannot get this part now, as a text key; empty when it can. */
export function canUpgradeTruck(sim: Sim, part: TruckPart): string {
  const { s } = sim;
  const truck = truckOf(s);
  if (!truck || !inBase(s, truck.x, truck.y) || !inBase(s)) return 'why.truckAway';
  if (truck[part]) return 'why.truckHas';
  if (benchLevel(s) < 3) return 'why.bench3';
  return canPay(s, TRUCK_UPGRADES[part] as Cost) ? '' : 'why.material';
}

/** One piece is ready. Material is taken only now, so breaking off costs nothing but time. */
function finish(sim: Sim, index: number, left: number): void {
  const r = RECIPES[index];
  if (!r || !make(sim, r) || left <= 1) return;
  const why = canCraft(sim, r.id);
  if (why) say(sim, why);
  else begin(sim, 'craft', index, r.time, left - 1);
}

function mount(sim: Sim, part: TruckPart): void {
  const { s, bus } = sim;
  const why = canUpgradeTruck(sim, part);
  if (why) {
    say(sim, why);
    return;
  }
  const truck = truckOf(s)!;
  pay(s, TRUCK_UPGRADES[part] as Cost);
  truck[part] = true;
  if (part === 'bed') while (truck.store.length < BAG.truckBig) truck.store.push(null);
  bus.emit(Ev.Crafted, truck.x, truck.y, -1);
  say(sim, `say.truck.${part}`, { n: truck.store.length });
}

/** Making things by hand, at the work bench, in the infirmary and over the fire. */
export const craft: System = {
  name: 'craft',
  step(sim) {
    const made = advance(sim, 'craft');
    if (made) finish(sim, made.id, made.slot);
    const mounted = advance(sim, 'truck');
    if (mounted) mount(sim, PARTS[mounted.id]);
  },
  commands: {
    craft(sim, { id, n }) {
      const times = Math.max(1, Math.min(CRAFT.most, Math.floor(n ?? 1) || 1));
      const why = canCraft(sim, id, times);
      if (why) {
        say(sim, why);
        return;
      }
      const r = recipeOf(id)!;
      begin(sim, 'craft', RECIPES.indexOf(r), r.time, times);
    },
    truckUpgrade(sim, { part }) {
      const why = canUpgradeTruck(sim, part);
      if (why) say(sim, why);
      else begin(sim, 'truck', PARTS.indexOf(part), CRAFT.truckTime);
    },
  },
};
