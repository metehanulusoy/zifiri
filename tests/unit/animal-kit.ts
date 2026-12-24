import { animals, animalsOf, type Animal } from '../../src/sim/animals.ts';
import { clock } from '../../src/sim/clock.ts';
import { combat } from '../../src/sim/combat.ts';
import type { InputFrame } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { player } from '../../src/sim/player.ts';
import { shots } from '../../src/sim/shots.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { vehicle } from '../../src/sim/vehicle.ts';
import type { World } from '../../src/world/grid.ts';
import { run, testSim, testWorld } from '../helpers.ts';

export const SYSTEMS = [clock, player, interact, vehicle, animals, combat, shots];

export const go = (sim: Sim, ticks: number, input: Partial<InputFrame> = {}): void =>
  run(sim, ticks, input, SYSTEMS);

/** The meadow with places of one kind around (3000, 3000); the player waits far away in the west. */
export function wild(kind: string | null, places = 1, w: World = testWorld()): Sim {
  for (let i = 0; i < places; i++)
    w.spots.push({
      kind: kind!,
      x: 3000 + (i % 5) * 250,
      y: 3000 + Math.floor(i / 5) * 250,
      region: 5,
      building: 0,
      n: 0,
      angle: 0,
    });
  const sim = testSim({}, SYSTEMS, w);
  put(sim, 2700, 3000);
  return sim;
}

export function put(sim: Sim, x: number, y: number, more = {}): void {
  Object.assign(sim.s.player, { x, y, px: x, py: y, vx: 0, vy: 0, ...more });
}

export const of = (sim: Sim, kind: Animal['kind']): Animal[] => animalsOf(sim).filter(a => a.kind === kind);

/** Leaves one animal of a kind alone on the meadow, at rest. */
export function single(sim: Sim, kind: Animal['kind'], x = 3000, y = 3000): Animal {
  const a = of(sim, kind)[0];
  (animalsOf(sim) as Animal[]).splice(0, 1e6, a);
  return Object.assign(a, { x, y, px: x, py: y, homeX: x, homeY: y, rest: 1e6, fear: 0, stance: 'feed' });
}

/** The first of many places that belongs to this kind of game. */
export function game(kind: 'rabbit' | 'deer'): { sim: Sim; a: Animal } {
  const sim = wild('game', 20);
  return { sim, a: single(sim, kind) };
}

export const gap = (sim: Sim, a: Animal): number => Math.hypot(a.x - sim.s.player.x, a.y - sim.s.player.y);
