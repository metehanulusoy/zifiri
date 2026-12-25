import { STALE } from './tuning.ts';

const BITS = 8;
/** Clicking wildly must not leave a queue of blows behind. */
const MOST = 2;

/**
 * Between the hands and the simulation, which sees a press only when the bit was 0 one step before. Several
 * steps or none may run in a frame, so every press waits here until one step has really seen it.
 */
export class Presses {
  private sent = 0;
  private readonly waiting = new Uint8Array(BITS);
  private readonly since = new Float64Array(BITS);

  press(bit: number, now: number): void {
    const i = 31 - Math.clz32(bit);
    if (this.waiting[i] < MOST) this.waiting[i]++;
    this.since[i] = now;
  }

  /** Buttons for the next step. `held` are the bits that stay as long as somebody holds them. */
  next(now: number, held: number): number {
    let out = 0;
    for (let i = 0; i < BITS; i++) {
      const bit = 1 << i;
      if (this.waiting[i] > 0 && now - this.since[i] > STALE) this.waiting[i] = 0;
      if (this.waiting[i] > 0) {
        // One step without it first, or the simulation takes two presses for one.
        if ((this.sent & bit) !== 0) continue;
        this.waiting[i]--;
        out |= bit;
      } else if ((held & bit) !== 0) out |= bit;
    }
    this.sent = out;
    return out;
  }

  /** A step in which nothing new begins: only what was held before goes on. */
  still(held: number): number {
    this.sent &= held;
    return this.sent;
  }

  /** A step in which nothing is pressed. */
  rest(): void {
    this.sent = 0;
  }

  /** Forgets what is waiting. What the last step has seen stays known. */
  clear(): void {
    this.waiting.fill(0);
  }
}
