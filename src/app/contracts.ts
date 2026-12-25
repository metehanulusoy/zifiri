import type { NewGame } from '../sim/create.ts';
import type { Command, InputFrame } from '../sim/input.ts';
import type { Sim } from '../sim/sim.ts';
import type { GameState } from '../sim/state.ts';
import type { StructureKind } from '../data/structures.ts';
import type { ActionId, Settings } from './settings.ts';

/** One line in the list of saved games. */
export interface SaveInfo {
  slot: number;
  mode: string;
  difficulty: string;
  oneLife: boolean;
  day: number;
  /** Quarter of the town the player stood in; empty in the open country. */
  place: string;
  /** Real time of saving, milliseconds since 1970. */
  at: number;
  playSeconds: number;
  seed: number;
  /** Small PNG as a data address, may be empty. */
  picture: string;
}

/** Three slots, each with the two saves before the newest as a safety net. */
export interface SaveStore {
  /** False when the browser refuses to keep data; the game then runs without saving and says so. */
  readonly available: boolean;
  /** Every game at the moment the player left it, which may be later than its last save. */
  list(): Promise<(SaveInfo | null)[]>;
  write(slot: number, state: GameState, picture: string, place: string): Promise<boolean>;
  /**
   * The moment the player left the game, or its last save if that is later. Falls back to an older copy when
   * the newest one is damaged; `repaired` tells that it did.
   */
  read(slot: number): Promise<{ state: GameState; repaired: boolean } | null>;
  remove(slot: number): Promise<void>;
  exportFile(slot: number): Promise<Blob | null>;
  /** Checks the file completely before it replaces anything. */
  importFile(slot: number, file: Blob): Promise<'ok' | 'damaged' | 'newer' | 'full'>;
}

/** What the menus and the input may ask of the running application. */
export interface App {
  readonly settings: Settings;
  readonly saves: SaveStore;
  readonly sim: Sim | null;
  /** Where the running game is kept. One from the developer address lies outside the three of the player. */
  readonly slot: number;
  /** True while a menu holds the simulation. */
  readonly paused: boolean;
  /** Structure being placed, or null. */
  readonly placing: { kind: StructureKind; rot: number } | null;
  send(cmd: Command): void;
  start(options: NewGame, slot: number): Promise<void>;
  resume(slot: number): Promise<boolean>;
  /** From an ending into the endless game: the same town on the same morning. */
  goOn(): Promise<void>;
  saveNow(): Promise<boolean>;
  toMenu(): void;
  setPaused(on: boolean): void;
  startPlacing(kind: StructureKind | null): void;
  /** Call after changing `settings`: stores them and applies them everywhere. */
  settingsChanged(): void;
  /** Picture of the game as it is now, for saves and the share card. */
  snapshot(width: number, height: number): HTMLCanvasElement;
}

/** What the input layer needs to know about the picture. */
export interface AimContext {
  /** Camera angle; screen up is not map north. */
  angle: number;
  /** Player in CSS pixels. */
  px: number;
  py: number;
  /** CSS pixels per game pixel. */
  scale: number;
  inVehicle: boolean;
}

/** Collects keyboard, mouse, gamepad and touch into one frame per simulation step. */
export interface Input {
  /** Fills the frame for the next step; one-shot buttons and commands are handed out once. */
  sample(ctx: AimContext, out: InputFrame): void;
  /** Actions for the interface that went down since the last call: bag, map, pause, turns and so on. */
  takeUiActions(): ActionId[];
  /** Which device was used last; decides which key pictures are shown. */
  readonly device: 'keyboard' | 'pad' | 'touch';
  /** Menus open: game controls sleep, the pad moves the focus instead. */
  setMenuMode(on: boolean): void;
  settingsChanged(settings: Settings): void;
  /** Name of the key or button for an action, for example "E" or "X". */
  labelOf(action: ActionId): string;
  dispose(): void;
}
