import type { Rng } from '../core/rng.ts';
import type { World } from '../world/grid.ts';
import type { Bus, EvCode } from './bus.ts';
import type { Command, InputFrame } from './input.ts';
import type { Focus, GameState } from './state.ts';
import type { FlowField } from './flow.ts';
import type { Grid } from './gridmap.ts';

/** Running game: the saved state plus everything that can be rebuilt from it. */
export interface Sim {
  s: GameState;
  world: World;
  bus: Bus;
  input: InputFrame;
  /** Buttons of the last tick, and those that went down this tick. */
  held: number;
  pressed: number;
  /** Orders the simulation gives itself; carried out at the start of the next tick. */
  later: Command[];
  rng: { ai: Rng; loot: Rng; wave: Rng; story: Rng };
  grid: Grid;
  flow: Record<'player' | 'base' | 'lure' | 'trail', FlowField>;
  /** Turned on by tests and tools. */
  debug: { god: boolean; noWaves: boolean; noLoot: boolean };
}

/** Something the player can do near a thing in the world. */
/** What a deed is about. It `calls` when it counts as looked at, wherever the eyes of the player are. */
export type Target = Focus & { rank: number; calls?: boolean };

export interface Deed {
  kind: string;
  /** Best target in reach, or null. Lower `rank` wins over distance. */
  find(sim: Sim, x: number, y: number, reach: number): Target | null;
  /** Called when the hold time is over, at once for instant deeds. */
  done(sim: Sim, id: number): void;
  /** Called every tick while the player holds on. Return false to stop. */
  during?(sim: Sim, id: number): boolean;
  /** Long work: the flag of the story that remembers how much of it is done when a blow breaks it off. */
  keeps?: string;
}

type CommandHandlers = { [K in Command['type']]?: (sim: Sim, cmd: Extract<Command, { type: K }>) => void };

/** The game is a list of systems. They share the state and talk through the bus, never to each other. */
export interface System {
  name: string;
  /** After a new game or a loaded save: rebuild what is not saved. */
  init?(sim: Sim, fresh: boolean): void;
  /** Once per tick, in the order of the list in sim/index.ts. */
  step?(sim: Sim): void;
  /** Reactions to events; e is the event's index on the bus. */
  on?: Partial<Record<EvCode, (sim: Sim, e: number) => void>>;
  commands?: CommandHandlers;
  deeds?: Deed[];
}
