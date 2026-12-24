import type { ItemId } from '../../src/data/items.ts';
import { TRUCK } from '../../src/data/vehicles.ts';
import { ZOMBIE_KINDS, ZOMBIES, type ZombieKind } from '../../src/data/zombies.ts';
import { makeStack, putStack } from '../../src/sim/bag.ts';
import { Btn, type InputFrame } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { player } from '../../src/sim/player.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Vehicle } from '../../src/sim/state.ts';
import { addVehicle, vehicle } from '../../src/sim/vehicle.ts';
import { fillGround } from '../../src/world/builder.ts';
import { createWorld, Edge, Ground, MAP, TILE, type World } from '../../src/world/grid.ts';
import { run, testSim } from '../helpers.ts';

export const SYSTEMS = [player, interact, vehicle];
export const WALL_Y = 100 * TILE;

/** An empty plain of one ground; `kind` puts a wall of that sort all along y = WALL_Y. */
export function plain(ground: number = Ground.Asphalt, kind: number = Edge.None): World {
  const w = createWorld(1);
  fillGround(w, 0, 0, MAP, MAP, ground);
  for (let x = 0; x < MAP; x++) w.edgeN[100 * MAP + x] = kind;
  return w;
}

export const go = (sim: Sim, ticks: number, input: Partial<InputFrame> = {}): void =>
  run(sim, ticks, input, SYSTEMS);

/** The key goes down for one tick and up again. */
export function press(sim: Sim, buttons: number = Btn.Interact): void {
  go(sim, 1, { buttons });
  go(sim, 1);
}

export function events(sim: Sim, type: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < sim.bus.n; i++) if (sim.bus.type[i] === type) out.push(i);
  return out;
}

export const pack = (sim: Sim, id: ItemId, n = 1): number => putStack(sim.s.player.slots, makeStack(id, n), 6);

/** A finished truck or a bicycle with the player on it. */
export function ride(
  w: World,
  x = 2000,
  y = 2000,
  angle = 0,
  kind: Vehicle['kind'] = 'truck',
): { sim: Sim; v: Vehicle } {
  const sim = testSim({}, SYSTEMS, w);
  const v = addVehicle(sim, kind, x, y, angle);
  if (kind === 'truck') {
    Object.assign(v, { hasBattery: true, hasTyre: true, engine: true });
    Object.assign(v, { fuel: TRUCK.tank, battery: TRUCK.battery, hp: TRUCK.hp });
  }
  sim.s.story.flags.truckRuns = 1;
  Object.assign(sim.s.player, { vehicle: v.id, mode: 'drive', x, y });
  return { sim, v };
}

/** Sets a vehicle in motion along its own direction. */
export function roll(v: Vehicle, speed: number): void {
  v.vx = Math.cos(v.angle) * speed;
  v.vy = Math.sin(v.angle) * speed;
  v.speed = speed;
}

export function zombie(sim: Sim, kind: ZombieKind, x: number, y: number): number {
  const { zombies: z } = sim.s;
  const i = z.n++;
  z.alive[i] = 1;
  z.kind[i] = ZOMBIE_KINDS.indexOf(kind);
  z.hp[i] = ZOMBIES[kind].hp;
  z.x[i] = x;
  z.y[i] = y;
  return i;
}
