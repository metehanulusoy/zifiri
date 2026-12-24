/** The heavy part: everything that is computed once and then only played. Runs in a worker, or in slices. */
import { bakeOrder, bakeTake, type Job, type Take } from './bake.ts';
import type { Wave } from './dsp.ts';
import { impulse, type Room, type Stereo } from './make-rooms.ts';
import { beat, drone, MUSIC_RATE, perform } from './perform.ts';
import type { Hit, Phrase } from './score.ts';

export type Ask =
  /** All sounds, but at most so many takes of each. */
  | { kind: 'bank'; most: number }
  | { kind: 'room'; room: Room; sr: number }
  /** Music: one instrument, the drums, or the reeds that hold the ground. */
  | { kind: 'phrase'; n: number; phrase: Phrase; seed: number }
  | { kind: 'hits'; n: number; hits: Hit[]; len: number; seed: number }
  | { kind: 'drone'; n: number; dark: boolean };

export type Answer =
  | { kind: 'take'; take: Take }
  | { kind: 'room'; room: Room; pair: Stereo }
  | { kind: 'part'; n: number; pcm: Wave; gain: number; sr: number }
  | { kind: 'done' };

function solve(ask: Exclude<Ask, { kind: 'bank' }>): Answer {
  switch (ask.kind) {
    case 'room':
      return { kind: 'room', room: ask.room, pair: impulse(ask.room, ask.sr) };
    case 'phrase':
      return { kind: 'part', n: ask.n, sr: MUSIC_RATE, ...perform(ask.phrase, ask.seed) };
    case 'hits':
      return { kind: 'part', n: ask.n, sr: MUSIC_RATE, ...beat(ask.hits, ask.len, ask.seed) };
    case 'drone':
      return { kind: 'part', n: ask.n, sr: MUSIC_RATE, ...drone(ask.dark) };
  }
}

/** Small questions are answered before the long list of sounds goes on, so the music never waits for it. */
export class Work {
  private readonly urgent: Exclude<Ask, { kind: 'bank' }>[] = [];
  private jobs: Job[] = [];
  private next = 0;

  add(ask: Ask): void {
    if (ask.kind !== 'bank') this.urgent.push(ask);
    else {
      this.jobs = bakeOrder().filter(j => j.take < ask.most);
      this.next = 0;
    }
  }

  /** The next piece of work, a few milliseconds long; null when there is nothing left to do. */
  step(): Answer | null {
    const ask = this.urgent.shift();
    if (ask) return solve(ask);
    if (this.next >= this.jobs.length) return null;
    const { id, take } = this.jobs[this.next++];
    return { kind: 'take', take: bakeTake(id, take) };
  }

  get left(): number {
    return this.urgent.length + this.jobs.length - this.next;
  }
}

/** Arrays that may change hands instead of being copied. */
export function cargo(a: Answer): ArrayBuffer[] {
  if (a.kind === 'take') return [a.take.pcm.buffer];
  if (a.kind === 'part') return [a.pcm.buffer];
  return a.kind === 'room' ? a.pair.map(x => x.buffer) : [];
}
