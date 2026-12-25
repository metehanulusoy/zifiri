import { SPECIAL } from '../../data/zombies.ts';
import { TILE } from '../../world/grid.ts';
import { openLine } from '../reach.ts';
import type { Sim } from '../sim.ts';
import { ZFlag, type GameState, type Structure, type Vehicle } from '../state.ts';
import { defOf } from './fight.ts';
import { carGoal, take, walker } from './steer.ts';

/** The truck that sounded its horn last, and when. Forgotten with the game that is closed. */
const horns = new WeakMap<Sim, { id: number; tick: number }>();

export function honk(sim: Sim, x: number, y: number): void {
  const v = sim.s.vehicles.find(q => q.kind === 'truck' && (q.x - x) ** 2 + (q.y - y) ** 2 < 1);
  if (v) horns.set(sim, { id: v.id, tick: sim.s.tick });
}

/** Does it hum or shine right now? */
function calls(st: Structure): boolean {
  if (st.kind === 'generator') return st.powered;
  return (st.kind === 'projector' || st.kind === 'campfire' || st.kind === 'torchStand') && st.fuel > 0;
}

function truck(sim: Sim): Vehicle | undefined {
  const last = horns.get(sim);
  if (!last || sim.s.tick - last.tick > SPECIAL.hornGrudge * 60) return undefined;
  return sim.s.vehicles.find(v => v.id === last.id && v.hp > 0);
}

const far = ({ zombies: z }: GameState, i: number, x: number, y: number): number =>
  Math.sqrt((z.x[i] - x) ** 2 + (z.y[i] - y) ** 2);

/** Nothing stands between them. The thing itself ends the line, so from close by it counts anyway. */
const reaches = (sim: Sim, i: number, x: number, y: number, d: number): boolean =>
  d < 26 || openLine(sim, sim.s.zombies.x[i], sim.s.zombies.y[i], x, y, walker(sim.s.zombies.kind[i]), 1);

/**
 * Whoever has come for a noise or a light and finds what makes it goes for it with his fists, until it is quiet and
 * dark. As at a wall there is room for three. Returns false when there is nothing to strike.
 */
export function strikeSource(sim: Sim, i: number): boolean {
  const { s } = sim;
  const { zombies: z } = s;
  if (defOf(sim, i).breaks === 0) return false;
  let near: number = SPECIAL.sourceRange;
  let goal = 0;
  let gx = 0;
  let gy = 0;
  const weigh = (x: number, y: number, id: number): void => {
    const d = far(s, i, x, y);
    if (d >= near || !reaches(sim, i, x, y, d)) return;
    near = d;
    goal = id;
    gx = x;
    gy = y;
  };
  for (const st of s.structures)
    if (st && calls(st)) weigh(st.x * TILE + TILE / 2, st.y * TILE + TILE / 2, -(st.id + 1));
  const car = truck(sim);
  if (car) weigh(car.x, car.y, carGoal(car.id));
  if (goal === 0 || !take(sim, i, goal)) {
    // It has fallen silent under his fists, or others have been quicker.
    if (z.goal[i] < 0) z.goal[i] = 0;
    return false;
  }
  z.gx[i] = gx;
  z.gy[i] = gy;
  // He was called to this place, and comes back to it after every blow.
  z.flags[i] |= ZFlag.Lured;
  return true;
}
