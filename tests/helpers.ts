import { addBuilding, addProp, fillGround, road } from '../src/world/builder.ts';
import { createWorld, Edge, Ground, Side, TILE, type World } from '../src/world/grid.ts';
import { createState, openSim, type NewGame } from '../src/sim/create.ts';
import { step, SYSTEMS, wire } from '../src/sim/index.ts';
import { idleInput, type Command, type InputFrame } from '../src/sim/input.ts';
import type { Sim, System } from '../src/sim/sim.ts';
import type { Structure } from '../src/sim/state.ts';
import { linkStructure } from '../src/sim/gridmap.ts';
import { STRUCTURES, type StructureKind } from '../src/data/structures.ts';

/** Tile of the test house: x 100..107, y 100..105, door in the south wall at x 103, window at x 105. */
export const HOUSE = { x: 100, y: 100, w: 8, l: 6 } as const;

/** Flat meadow with one house, one road and a crate. Small and fast, for unit tests. */
export function testWorld(): World {
  const w = createWorld(1);
  fillGround(w, 0, 0, 256, 256, Ground.Grass);
  road(w, 60, 120, 120, true);
  addBuilding(w, {
    kind: 'house',
    region: 3,
    ...HOUSE,
    wall: 'cream',
    openings: [
      { side: Side.S, at: 3, kind: Edge.Door },
      { side: Side.S, at: 5, kind: Edge.Window },
      { side: Side.N, at: 2, kind: Edge.DoorOpen },
    ],
  });
  w.rooms.push({ id: 1, building: 1, kind: 'living', ...HOUSE });
  addProp(w, 'crate', 90 * TILE, 110 * TILE);
  w.areas.push({ id: 3, key: 'houses', x: 60, y: 60, w: 120, l: 120 });
  return w;
}

/** A running game on the test meadow. Pass only the systems under test to keep a test honest. */
export function testSim(
  options: Partial<NewGame> = {},
  systems: readonly System[] = SYSTEMS,
  world: World = testWorld(),
): Sim {
  wire(systems);
  const s = createState({ seed: 1, mode: 'story', difficulty: 'normal', ...options });
  s.player.x = s.player.px = 103.5 * TILE;
  s.player.y = s.player.py = 108.5 * TILE;
  s.base.x = s.player.x;
  s.base.y = 103 * TILE;
  return openSim(s, world, systems, true);
}

/** Runs ticks with the same input; commands are given on the first one only. */
export function run(
  sim: Sim,
  ticks: number,
  input: Partial<InputFrame> = {},
  systems: readonly System[] = SYSTEMS,
): void {
  for (let i = 0; i < ticks; i++) {
    sim.input = { ...idleInput(), ...input, cmds: i === 0 ? (input.cmds ?? []) : [] };
    step(sim, systems);
  }
}

export function order(sim: Sim, cmd: Command, systems: readonly System[] = SYSTEMS): void {
  run(sim, 1, { cmds: [cmd] }, systems);
}

/** Puts a finished structure down without paying. */
export function place(
  sim: Sim,
  kind: StructureKind,
  x: number,
  y: number,
  rot = 0,
  more: Partial<Structure> = {},
): Structure {
  const st: Structure = {
    id: sim.s.structures.length,
    kind,
    x,
    y,
    rot,
    hp: STRUCTURES[kind].hp,
    on: true,
    powered: false,
    angle: 0,
    // A floodlight that has power is already warm.
    fuel: kind === 'projector' && more.powered ? 1 : 0,
    level: 1,
    uses: 0,
    t: 0,
    store: null,
    ...more,
  };
  sim.s.structures.push(st);
  linkStructure(sim, st, true);
  return st;
}
