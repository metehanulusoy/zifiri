/** Decides which layer of the music fits the moment. Only numbers in, one word out. */
import type { Layer } from './compose.ts';

export interface Signals {
  /** The director's tension 0..100 and his phase: 0 rising, 1 peak, 2 fading, 3 rest. */
  tension: number;
  phase: number;
  night: boolean;
  /** A wave has been announced, or one is running now. */
  warned: boolean;
  running: boolean;
  /** The night is over early: the last wave lies on the ground. */
  calm: boolean;
}

export type Mood = Exclude<Layer, 'menu'>;

/** Tension at which a layer opens, and the lower one at which it closes again. */
const OPEN = { tense: 35, peak: 70 } as const;
const CLOSE = { tense: 20, peak: 50 } as const;
/** A layer stays for a while, or the music would stutter at every shadow. */
const STAY = { tense: 10, peak: 8 } as const;

export class MoodKeeper {
  now: Mood = 'calm';
  private since = 0;
  private low = 0;
  private morning = 0;

  reset(): void {
    this.now = 'calm';
    this.since = 0;
    this.low = 0;
    this.morning = 0;
  }

  /** The night is won: half a minute belongs to the morning song. */
  dawn(seconds: number): void {
    this.morning = seconds;
    this.set('dawn');
  }

  private set(mood: Mood): void {
    if (mood === this.now) return;
    this.now = mood;
    this.since = 0;
    this.low = 0;
  }

  step(s: Signals, dt: number): Mood {
    this.since += dt;
    if (this.now === 'dawn') {
      this.morning -= dt;
      if (this.morning > 0 && s.tension < OPEN.peak) return this.now;
      this.set('calm');
    }
    const peak = s.running || s.phase === 1 || s.tension >= OPEN.peak;
    const awake = s.night && !s.calm;
    if (peak) this.set('peak');
    else if (this.now === 'peak') {
      if (s.tension < CLOSE.peak && this.since >= STAY.peak)
        this.set(awake || s.tension >= CLOSE.tense ? 'tense' : 'calm');
    } else if (s.tension >= OPEN.tense || s.warned || awake) this.set('tense');
    else if (this.now === 'tense') {
      this.low = s.tension < CLOSE.tense ? this.low + dt : 0;
      if (this.low >= STAY.tense) this.set('calm');
    }
    return this.now;
  }
}
