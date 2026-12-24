import { GRIP } from '../../data/vehicles.ts';
import { Ground } from '../../world/grid.ts';
import { isSnowing, isWetOut } from '../fitness.ts';
import { isIndoors } from '../light.ts';
import { groundAt } from '../player.ts';
import type { Sim } from '../sim.ts';

type Row = keyof typeof GRIP;

/** Everything that is not listed is as firm as a road. */
const ROWS: Partial<Record<number, Row>> = {
  [Ground.Grass]: 'soft',
  [Ground.Forest]: 'soft',
  [Ground.Dirt]: 'soft',
  [Ground.Yard]: 'soft',
  [Ground.Gravel]: 'soft',
  [Ground.Sand]: 'soft',
  [Ground.Field]: 'mud',
  [Ground.Mud]: 'mud',
  [Ground.Tea]: 'mud',
  [Ground.Water]: 'mud',
};

/** What the ground alone allows; it also sets the top speed. */
export function groundGrip(sim: Sim, x: number, y: number): number {
  return GRIP[ROWS[groundAt(sim, x, y)] ?? 'road'];
}

/** Rain and snow make every ground slippery, but not under a roof. */
export function weatherGrip(sim: Sim, x: number, y: number): number {
  if (isIndoors(sim, x, y)) return 1;
  if (isWetOut(sim.s)) return GRIP.wet;
  return isSnowing(sim.s) ? GRIP.snow : 1;
}
