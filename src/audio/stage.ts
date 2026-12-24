/** What every part of the sound engine gets to see in a frame. */
import type { Rng } from '../core/rng.ts';
import type { Sim } from '../sim/sim.ts';
import type { Air } from './air.ts';
import type { SoundId } from './bank.ts';
import type { CaptionDesk } from './captions.ts';
import type { Conductor } from './conductor.ts';
import type { Horde } from './horde.ts';
import type { Machines } from './machines.ts';
import type { Scene } from './scene.ts';
import type { Self } from './self.ts';
import type { at, Ear } from './space.ts';
import type { Voices } from './voices.ts';

/** Keys for `Memory.once`. The dead use their own number, the other two lists begin where theirs has ended. */
export const Once = {
  Self: -1,
  Gasp: -2,
  Heard: -3,
  Saw: -4,
  Bang: -5,
  Cry: -6,
  Impact: -7,
  Snarl: -8,
  Biter: 10_000,
  Structure: 20_000,
} as const;

/** Small things one event leaves behind for the next. */
export class Memory {
  /** Clock of the last shot and of the last dry thunder. */
  shot = -1;
  dry = -1;
  private readonly said = new Map<number, number>();
  private moment = -1;
  private turns = 0;
  private tail = { due: Infinity, x: 0, y: 0, id: 'valleySmall' as SoundId };

  /** Has it been long enough since the last time? A cry is worth hearing, twenty in one moment are not. */
  once(clock: number, key: number, wait: number): boolean {
    if (clock - (this.said.get(key) ?? -Infinity) < wait) return false;
    this.said.set(key, clock);
    return true;
  }

  /** How many times this was asked in the same moment: 0, then 1, then 2. */
  turn(clock: number): number {
    if (this.moment !== clock) this.turns = 0;
    this.moment = clock;
    return this.turns++;
  }

  /** Rapid fire has one echo, and that comes after the last round. */
  burst(clock: number, x: number, y: number, id: SoundId): void {
    this.tail.due = clock + 0.13;
    this.tail.x = x;
    this.tail.y = y;
    this.tail.id = id;
  }

  frame(st: Stage): void {
    const { tail } = this;
    if (st.clock < tail.due) return;
    tail.due = Infinity;
    st.voices.play(tail.id, tail.x, tail.y, { mute: true, db: 2 });
  }

  reset(): void {
    this.shot = -1;
    this.dry = -1;
    this.said.clear();
    this.tail.due = Infinity;
  }
}

export interface Stage {
  sim: Sim;
  ear: Ear;
  voices: Voices;
  words: CaptionDesk;
  music: Conductor;
  scene: Scene;
  horde: Horde;
  air: Air;
  machines: Machines;
  self: Self;
  memory: Memory;
  /** Seconds of frames since the beginning; runs without any sound too. */
  clock: number;
  dt: number;
  /** The player is under a roof. */
  indoors: boolean;
  /** How many of the dead are close, 0..1, and seconds since the last one was. */
  crowd: number;
  alone: number;
  rng: Rng;
  /** Where a point of the map lies on the screen. Reused: read it at once. */
  look(x: number, y: number): typeof at;
}
