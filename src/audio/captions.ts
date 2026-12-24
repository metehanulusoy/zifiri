/**
 * Sounds in words, for whoever plays without hearing them. Works without any sound at all, and says
 * little: what is dangerous first, and never more than can be read.
 */
import type { SoundId } from './bank.ts';
import { NEAR, sideOf } from './space.ts';

export interface Caption {
  key: string;
  /** `where` is a text key for the side, `near`, `far` and `behind` (a wall) are 1 when they are true. */
  args: Record<string, string | number>;
  /** Direction on the screen: 0 right, growing clockwise. Null when the sound is all around. */
  angle: number | null;
  /** 0..1 at the ear. */
  loud: number;
  /** Seconds since the sound engine began to listen. */
  t: number;
}

/** What the interface puts into the text of a caption, with the arrow if it has one. */
export const wordsOf = (c: Caption): Caption['args'] => (c.angle === null ? c.args : { ...c.args, angle: c.angle });

interface Words {
  key: string;
  /** 0..100: may push itself in front of weaker ones. */
  weight: number;
  /** Seconds before the same words may come from the same side again. */
  every: number;
}

const w = (key: string, weight: number, every = 2): Words => ({ key: `sub.${key}`, weight, every });

/** Sounds that say something the player should know. Own steps and own shots are not among them. */
// prettier-ignore
const WORDS: Partial<Record<SoundId, Words>> = {
  walkerIdle: w('groan', 30, 6), sleeper: w('sleeper', 26, 10), wonder: w('wonder', 48), spotted: w('spotted', 70),
  lunge: w('lunge', 74), runnerIdle: w('pant', 44, 6), crawlerIdle: w('scrape', 42, 7), screamerIdle: w('hum', 52, 7),
  screamDraw: w('draw', 92), scream: w('scream', 98), spitterIdle: w('gurgle', 40, 7), spitDraw: w('gurgle', 72),
  spit: w('spit', 81), sizzle: w('acid', 50), boomerIdle: w('slosh', 46, 7), boomerSwell: w('swell', 94),
  armoredIdle: w('clank', 46, 7), armoredStep: w('clank', 38, 8), giantIdle: w('growl', 60, 7), giantStep: w('thud', 62, 6),
  giantDraw: w('snort', 90), giantCharge: w('charge', 95), shadeIdle: w('whisper', 66, 6), staff: w('staff', 58, 8),
  bell: w('bell', 84, 4), shepherdIdle: w('drone', 60, 8), roarDraw: w('draw', 93), shepherdRoar: w('roar', 99),
  shepherdDie: w('roar', 96),
  hitWood: w('bang', 45, 6), hitMetal: w('bangMetal', 45, 6), glassCrack: w('glass', 50), glassBreak: w('glassBreak', 83),
  breakWood: w('break', 80), breakMetal: w('breakMetal', 82), doorBreak: w('doorBreak', 85), doorOpen: w('door', 34, 3),
  doorLocked: w('locked', 40, 3), explosion: w('blast', 88), boomerBurst: w('burst', 86), clockRing: w('clock', 56, 8),
  generatorStart: w('genStart', 50), generatorStop: w('genStop', 82), fuseBlow: w('fuse', 86), powerWeak: w('weak', 64, 6),
  zap: w('zap', 32, 5), truckDead: w('truckDead', 50), crash: w('crash', 70), horn: w('horn', 48, 4), radioTune: w('radio', 40, 8),
  helicopter: w('helicopter', 82, 20), thunderNear: w('thunder', 36, 6), thunderFar: w('thunderFar', 24, 10),
  thunderDry: w('thunderDry', 84), wings: w('wings', 68, 5), dog: w('dog', 20, 12), jackals: w('jackals', 20, 20),
  owl: w('owl', 12, 40), crow: w('crow', 12, 40), rooster: w('rooster', 34, 30), heart: w('heart', 54, 12),
  gasp: w('breath', 44, 8), rainHeavy: w('rain', 18, 120), nailgun: w('turret', 42, 8), pistol: w('gun', 46, 5),
  treeFall: w('tree', 52),
};

/** From this weight on a sound may cut into the pause after a weaker one. */
const DANGER = 80;
/** Not loud, but whoever cannot hear them is bitten from behind or loses a wall without knowing it. */
const TELLING = ['groan', 'spotted', 'lunge', 'pant', 'whisper', 'bang', 'bangMetal', 'glass', 'weak'];
const TELLS: ReadonlySet<string> = new Set(TELLING.map(k => 'sub.' + k));
/** The interface shows two lines for two seconds each. More than it can hold would only flicker. */
const pause = (weight: number): number => (weight >= DANGER ? 0.7 : weight >= 45 ? 1.5 : 2.6);
const MOST = 3;

const NOTHING: Caption[] = [];

export class CaptionDesk {
  /** False: only what is dangerous. */
  all = true;
  private out: Caption[] = [];
  private readonly said = new Map<string, number>();
  private last = -Infinity;
  private lastWeight = 0;
  private key = '';

  /**
   * A sound reaches the ear. u and v point to it on the screen, d is the distance in pixels and
   * `range` how far it carries; a range of 0 means that it is all around.
   */
  hear(
    id: SoundId,
    u: number,
    v: number,
    d: number,
    range: number,
    level: number,
    behind: boolean,
    now: number,
  ): void {
    const words = WORDS[id];
    if (words) this.say(words, u, v, d, range, level, behind, now);
  }

  /** A direction without a single source, like a horde far away. */
  point(
    key: string,
    weight: number,
    every: number,
    u: number,
    v: number,
    d: number,
    range: number,
    level: number,
    now: number,
  ): void {
    this.say(w(key, weight, every), u, v, d, range, level, false, now);
  }

  /** Something that is a caption without being a sound of its own. */
  tell(key: string, weight: number, every: number, level: number, now: number): void {
    this.say(w(key, weight, every), 0, 0, 0, 0, level, false, now);
  }

  private say(
    k: Words,
    u: number,
    v: number,
    d: number,
    range: number,
    level: number,
    behind: boolean,
    now: number,
  ): void {
    if (!this.all && k.weight < DANGER && !TELLS.has(k.key)) return;
    const placed = range > 0 && d > 14;
    const side = placed ? sideOf(u, v) : '';
    // What needs a long pause is one thing that moves, like a helicopter, and not one on every side.
    const same = k.every < 8 ? `${k.key} ${side}` : k.key;
    if (now - (this.said.get(same) ?? -Infinity) < k.every) return;
    // A warning may cut in, and one that comes from two sides at once may say both.
    const urgent =
      k.weight >= DANGER && (k.weight >= this.lastWeight + 12 || (now === this.last && k.key === this.key));
    if (!urgent && now - this.last < pause(k.weight)) return;
    if (this.out.length >= MOST) return;
    this.said.set(same, now);
    this.last = now;
    this.lastWeight = k.weight;
    this.key = k.key;
    const args: Caption['args'] = {};
    if (placed) {
      args.where = `@sub.${side}`;
      if (d < NEAR) args.near = 1;
      else if (d > range * 0.62) args.far = 1;
      if (behind) args.behind = 1;
    }
    this.out.push({ key: k.key, args, angle: placed ? Math.atan2(v, u) : null, loud: level, t: now });
  }

  /** Everything new since the last call. */
  take(): Caption[] {
    if (this.out.length === 0) return NOTHING;
    const { out } = this;
    this.out = [];
    return out;
  }

  /** A new game, or back to the menu. */
  clear(): void {
    this.out = [];
    this.said.clear();
    this.last = -Infinity;
    this.lastWeight = 0;
  }
}

/** All text keys a caption can carry; the test compares them with the texts. */
export const CAPTION_KEYS: readonly string[] = [
  ...new Set(Object.values(WORDS).map(x => x.key)),
  ...['horde', 'hordeAll', 'hush', 'bark'].map(k => `sub.${k}`),
  ...['left', 'right', 'up', 'down', 'near', 'far', 'behind'].map(k => `sub.${k}`),
];
