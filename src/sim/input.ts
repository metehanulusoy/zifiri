import type { Difficulty } from '../data/game.ts';
import type { StructureKind } from '../data/structures.ts';
import type { Job } from '../data/people.ts';

/** Held buttons as bits. */
export const Btn = {
  Fire: 1,
  Run: 2,
  Crouch: 4,
  Interact: 8,
  /** Pressed this tick; the sender clears them after one tick. */
  Roll: 16,
  Reload: 32,
  Light: 64,
  /** Throw or use the item in the selected slot on the ground at the aim point. */
  Alt: 128,
} as const;

/** Where a stack of items lies. */
export type Place = 'bag' | 'box';

/** Orders from menus and quick keys. Everything the interface wants goes through here, so replays stay complete. */
export type Command =
  | { type: 'slot'; i: number }
  | { type: 'cycle'; by: 1 | -1 }
  | { type: 'use'; i: number }
  | { type: 'drop'; i: number; n?: number }
  | { type: 'move'; from: Place; i: number; to: Place; j: number; n?: number }
  | { type: 'quickMove'; from: Place; i: number }
  | { type: 'takeAll' }
  | { type: 'storeAll' }
  | { type: 'sort'; place: Place }
  | { type: 'fit'; i: number; mod: number }
  | { type: 'service'; i: number }
  | { type: 'closeBox' }
  | { type: 'craft'; id: string; n?: number }
  | { type: 'build'; kind: StructureKind; x: number; y: number; rot: number }
  | { type: 'dismantle'; id: number }
  | { type: 'upgrade'; id: number }
  | { type: 'truckUpgrade'; part: 'bumper' | 'spot' | 'bed' }
  | { type: 'toggle'; id: number }
  /** All the lamps in the yard at once: out, and the next time the same ones on again. */
  | { type: 'master' }
  | { type: 'aimAt'; id: number; angle: number }
  | { type: 'fuel'; id: number; n: number }
  | { type: 'priority'; order: string[] }
  | { type: 'streetLine' }
  | { type: 'makeBase'; id: number }
  | { type: 'sleep' }
  | { type: 'wake' }
  | { type: 'job'; person: number; job: Job; region?: number }
  | { type: 'dismiss'; person: number }
  | { type: 'answer'; choice: number }
  /** Puts another goal of the story in front, by its place in QUEST_IDS. */
  | { type: 'goal'; quest: number }
  | { type: 'skill'; pick: number }
  | { type: 'trade'; give: number[]; take: number[] }
  | { type: 'radio' }
  | { type: 'horn' }
  | { type: 'leave' }
  | { type: 'cancel' }
  /** How hard the running game is, and which share of every blow counts. */
  | { type: 'ease'; difficulty: Difficulty; harm: number }
  | { type: 'debug'; what: string; n?: number };

/** One tick of input. Movement and aim are in world space; aim is relative to the player, in pixels. */
export interface InputFrame {
  mx: number;
  my: number;
  ax: number;
  ay: number;
  buttons: number;
  cmds: Command[];
}

export function idleInput(): InputFrame {
  return { mx: 0, my: 0, ax: 1, ay: 0, buttons: 0, cmds: [] };
}

/** Rounds analogue values so a recorded input replays bit for bit. */
export function quantise(f: InputFrame): InputFrame {
  f.mx = Math.round(f.mx * 127) / 127;
  f.my = Math.round(f.my * 127) / 127;
  f.ax = Math.round(f.ax * 16) / 16;
  f.ay = Math.round(f.ay * 16) / 16;
  if (f.ax === 0 && f.ay === 0) f.ax = 1;
  return f;
}
