/** Finished sounds, ready to play. They arrive one by one while the menu is already open. */
import { Rng } from '../core/rng.ts';
import type { SoundId } from './bank.ts';
import type { Wave } from './dsp.ts';
import type { Room, Stereo } from './make-rooms.ts';
import type { Hit, Phrase } from './score.ts';
import { Work, type Answer, type Ask } from './work.ts';

export interface Held {
  buffer: AudioBuffer;
  /** Linear gain that brings it to the loudness in the table. */
  gain: number;
}

/** Milliseconds a frame may lose when there is no worker. */
const SLICE = 4;

export class Store {
  /** Called when an echo is ready. */
  onRoom: ((room: Room, pair: Stereo) => void) | null = null;
  /** Milliseconds from the start until the last sound had arrived, 0 before that. */
  took = 0;
  private readonly held = new Map<SoundId, Held[]>();
  private readonly last = new Map<SoundId, number>();
  private readonly rng = new Rng(1, 'takes');
  private readonly waiting = new Map<number, (h: Held) => void>();
  /** Buffers of music that has been played, by length: the next bars go into them. */
  private readonly spare = new Map<number, AudioBuffer[]>();
  private worker: Worker | null = null;
  private slow: Work | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private asked = 0;
  private rooms = 0;
  private began = 0;

  /** Starts to make everything. Without a page there is nothing to play it with, so nothing is made. */
  open(most: number): void {
    if (this.began > 0 || typeof AudioBuffer === 'undefined') return;
    this.began = performance.now();
    try {
      this.worker = new Worker(new URL('./bake.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e: MessageEvent<Answer>) => this.take(e.data);
      this.worker.onerror = () => this.withoutWorker(most);
    } catch {
      this.withoutWorker(most);
    }
    this.ask({ kind: 'bank', most });
  }

  /** Makes the same things in short slices on the main thread. */
  private withoutWorker(most: number): void {
    if (this.slow) return;
    this.worker?.terminate();
    this.worker = null;
    this.slow = new Work();
    this.slow.add({ kind: 'bank', most });
    this.turn();
  }

  private turn(): void {
    if (this.timer !== null || !this.slow) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      const { slow } = this;
      if (!slow) return;
      const until = performance.now() + SLICE;
      let answer: Answer | null;
      do {
        answer = slow.step();
        this.take(answer ?? { kind: 'done' });
      } while (answer && performance.now() < until);
      if (slow.left > 0) this.turn();
    }, 8);
  }

  private ask(a: Ask): void {
    if (this.worker) this.worker.postMessage(a);
    else if (this.slow) {
      this.slow.add(a);
      this.turn();
    }
  }

  private take(a: Answer): void {
    switch (a.kind) {
      case 'take': {
        const { id, sr, pcm, gain } = a.take;
        const list = this.held.get(id);
        const h = { buffer: this.fill(pcm, sr), gain };
        if (list) list.push(h);
        else this.held.set(id, [h]);
        return;
      }
      case 'room':
        this.rooms--;
        this.onRoom?.(a.room, a.pair);
        return;
      case 'part': {
        const back = this.waiting.get(a.n);
        this.waiting.delete(a.n);
        back?.({ buffer: this.fill(a.pcm, a.sr, this.spare.get(a.pcm.length)?.pop()), gain: a.gain });
        return;
      }
      case 'done':
        if (this.took === 0) this.took = performance.now() - this.began;
    }
  }

  private fill(pcm: Wave, sr: number, old?: AudioBuffer): AudioBuffer {
    const buffer = old ?? new AudioBuffer({ length: pcm.length, numberOfChannels: 1, sampleRate: sr });
    buffer.copyToChannel(pcm, 0);
    return buffer;
  }

  /** One take of a sound, not the one that was played last. Null while it is not ready yet. */
  pick(id: SoundId, take?: number): Held | null {
    const list = this.held.get(id);
    if (!list) return null;
    const n = list.length;
    let k = 0;
    if (take !== undefined) k = take % n;
    else if (n > 1) {
      const was = this.last.get(id) ?? -1;
      k = was < 0 ? this.rng.int(n) : (was + 1 + this.rng.int(n - 1)) % n;
    }
    this.last.set(id, k);
    return list[k];
  }

  /** Takes that have arrived. */
  count(): number {
    let n = 0;
    for (const list of this.held.values()) n += list.length;
    return n;
  }

  /** Pieces of music and echoes that are still being made. */
  get pending(): number {
    return this.waiting.size + this.rooms;
  }

  room(room: Room, sr: number): void {
    if (!this.worker && !this.slow) return;
    this.rooms++;
    this.ask({ kind: 'room', room, sr });
  }

  phrase(phrase: Phrase, seed: number, back: (h: Held) => void): void {
    this.waiting.set(++this.asked, back);
    this.ask({ kind: 'phrase', n: this.asked, phrase, seed });
  }

  hits(hits: Hit[], len: number, seed: number, back: (h: Held) => void): void {
    this.waiting.set(++this.asked, back);
    this.ask({ kind: 'hits', n: this.asked, hits, len, seed });
  }

  drone(dark: boolean, back: (h: Held) => void): void {
    this.waiting.set(++this.asked, back);
    this.ask({ kind: 'drone', n: this.asked, dark });
  }

  /** Gives a buffer of music back once nobody plays it any more. */
  reuse(buffer: AudioBuffer): void {
    const list = this.spare.get(buffer.length) ?? [];
    if (list.length < 4) list.push(buffer);
    this.spare.set(buffer.length, list);
  }

  close(): void {
    this.worker?.terminate();
    this.worker = null;
    this.slow = null;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.waiting.clear();
    this.held.clear();
    this.spare.clear();
  }
}
