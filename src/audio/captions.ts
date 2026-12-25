/**
 * Sounds in words, for whoever plays without hearing them. Works without any sound at all, and says little: what is
 * dangerous first, and never more than can be read. A line belongs to its source: it stays while the sound goes on and
 * says where that is now, not where it was when it began.
 */
import { sees } from '../world/cast.ts';
import { MAP, TILE, type World } from '../world/grid.ts';
import type { SoundId } from './bank.ts';
import { FAR, locate, NEAR, type Ear } from './space.ts';

export interface Caption {
  key: string;
  /** Direction on the screen as seen from the player: 0 right, growing clockwise. Null when the sound is all around. */
  angle: number | null;
  near: boolean;
  far: boolean;
  /** Close by, on the other side of a wall. */
  behind: boolean;
}

interface Words {
  key: string;
  /** 0..100: may push itself in front of weaker ones. */
  weight: number;
  /** Seconds before the same words may come again, the first time. */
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
  thunderDry: w('thunderDry', 84), wings: w('wings', 68, 5), dog: w('bark', 20, 12), jackals: w('jackals', 20, 20),
  owl: w('owl', 12, 40), crow: w('crow', 12, 40), rooster: w('rooster', 34, 30), heart: w('heart', 54, 12),
  gasp: w('breath', 44, 8), rainHeavy: w('rain', 18, 120), nailgun: w('turret', 42, 8), pistol: w('gun', 46, 5),
  treeFall: w('tree', 52),
};

/** From this weight on a sound may cut into the pause after a weaker one. */
const DANGER = 80;
/** Not loud, but whoever cannot hear them is bitten from behind or loses a wall without knowing it. */
const TELLING = ['groan', 'spotted', 'lunge', 'pant', 'whisper', 'bang', 'bangMetal', 'glass', 'weak'];
const TELLS: ReadonlySet<string> = new Set(TELLING.map(k => 'sub.' + k));
/** Seconds between two new lines. More than the eye can hold would only flicker. */
const pause = (weight: number): number => (weight >= DANGER ? 0.7 : weight >= 45 ? 1.5 : 2.6);
/** More than this at once nobody can follow. */
const MOST = 2;
/** Seconds a line stays after its sound, and how long one that goes on may stand at all. */
const STAY = 2;
const LONGEST = 6;
/**
 * Whoever keeps on panting behind the same corner is news once. Every time the same words come again they rest longer,
 * up to `most` seconds, until nobody has wanted them for `fresh`.
 */
const REST = { grows: 3, most: 60, fresh: 40 } as const;
/** Two sources of one kind closer to each other than this, in radians, share a line. */
const SIDE = Math.PI / 4;

interface Line extends Caption {
  weight: number;
  /** Its place on the map and the zombie it walks with, or -1. */
  x: number;
  y: number;
  who: number;
  /** Pixels from the player. */
  d: number;
  placed: boolean;
  born: number;
  until: number;
}

const apart = (a: number | null, b: number | null): number =>
  a === null || b === null ? (a === b ? 0 : Infinity) : Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export class CaptionDesk {
  /** False: only what is dangerous. */
  all = true;
  private readonly lines: Line[] = [];
  private readonly rests = new Map<string, { until: number; wait: number }>();
  private readonly me: Ear = { x: 0, y: 0, angle: 0 };
  private readonly spot = { u: 0, v: 0, d: 0 };
  private world: World | null = null;
  private clock = 0;
  private last = -Infinity;
  private lastWeight = 0;
  private key = '';

  /** The lines that stand now, the oldest first. The same line stays the same object. */
  get standing(): readonly Caption[] {
    return this.lines;
  }

  /** Once per frame: where the player and the dead are now. Every line follows its source. */
  begin(
    clock: number,
    angle: number,
    x: number,
    y: number,
    world: World,
    zx: Float32Array,
    zy: Float32Array,
  ): void {
    this.clock = clock;
    this.world = world;
    this.me.x = x;
    this.me.y = y;
    this.me.angle = angle;
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      if (clock >= l.until) {
        this.lines.splice(i, 1);
        continue;
      }
      if (l.who >= 0) {
        l.x = zx[l.who];
        l.y = zy[l.who];
      }
      this.find(l);
    }
  }

  /** A sound reaches the player. A `range` of 0 means that it is all around, `who` is the zombie it comes from. */
  hear(id: SoundId, x: number, y: number, range: number, who = -1): void {
    const words = WORDS[id];
    if (words) this.say(words, x, y, range > 0, who);
  }

  /** A direction without a single source, like a horde far away. */
  point(key: string, weight: number, every: number, x: number, y: number): void {
    this.say(w(key, weight, every), x, y, true, -1);
  }

  /** Something that is a caption without being a sound of its own. */
  tell(key: string, weight: number, every: number): void {
    this.say(w(key, weight, every), 0, 0, false, -1);
  }

  private say(k: Words, x: number, y: number, placed: boolean, who: number): void {
    if (!this.all && k.weight < DANGER && !TELLS.has(k.key)) return;
    const { clock, lines } = this;
    const line: Line = {
      ...{ key: k.key, weight: k.weight, x, y, who, placed, born: clock, until: clock + STAY },
      ...{ angle: null, near: false, far: false, behind: false, d: 0 },
    };
    this.find(line);
    const old = lines.find(
      l => l.key === k.key && ((who >= 0 && l.who === who) || apart(l.angle, line.angle) < SIDE),
    );
    if (old) {
      // Of two that share a line the nearer one matters.
      if (old.who !== who && line.d < old.d) {
        Object.assign(old, { x, y, who });
        this.find(old);
      }
      old.until = Math.min(clock + STAY, old.born + LONGEST);
      return;
    }
    const id = this.nameOf(k, line);
    const rest = this.rests.get(id);
    if (rest && clock < rest.until) return;
    // A warning may cut in, and one that comes from two sides at once may say both.
    const danger = k.weight >= DANGER;
    const urgent = danger && (k.weight >= this.lastWeight + 12 || (clock === this.last && k.key === this.key));
    if (!urgent && clock - this.last < pause(k.weight)) return;
    if (lines.length === MOST) {
      const least = lines[1].weight < lines[0].weight ? 1 : 0;
      if (lines[least].weight > k.weight) return;
      lines.splice(least, 1);
    }
    const again = !danger && rest !== undefined && clock < rest.until + REST.fresh;
    const wait = again ? Math.min(REST.most, rest.wait * REST.grows) : k.every;
    this.rests.set(id, { until: clock + wait, wait });
    this.last = clock;
    this.lastWeight = k.weight;
    this.key = k.key;
    lines.push(line);
  }

  /**
   * What rests together: the voices of those far away as one, whatever is close, dangerous or beats on something side by
   * side. What needs a long pause is one thing that moves, like a helicopter, and not one on every side.
   */
  private nameOf(k: Words, { x, y, near, who }: Line): string {
    if (k.every >= 8 || (who >= 0 && !near && k.weight < DANGER)) return k.key + near;
    const dx = x - this.me.x;
    const dy = y - this.me.y;
    const side = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'w' : 'e') : dy < 0 ? 'n' : 's';
    return k.key + near + side;
  }

  /** Works out where the source of a line is, as the player sees it at this moment. */
  private find(l: Line): void {
    if (!l.placed) return;
    const { u, v, d } = locate(this.me, l.x, l.y, this.spot);
    l.d = d;
    l.angle = d > 14 ? Math.atan2(v, u) : null;
    // A step back and forth at the border must not change the words every time.
    l.near = d < NEAR * (l.near ? 1.15 : 1);
    l.far = d > FAR * (l.far ? 0.9 : 1);
    l.behind = l.near && this.walled(l.x, l.y);
  }

  /** A wall is worth a word when one of the two is under a roof. Round the corner of a house it would send people inside. */
  private walled(x: number, y: number): boolean {
    const { world, me } = this;
    if (!world) return false;
    const under = (px: number, py: number): number =>
      world.building[Math.floor(py / TILE) * MAP + Math.floor(px / TILE)];
    return (under(x, y) !== 0 || under(me.x, me.y) !== 0) && !sees(world, me.x, me.y, x, y);
  }

  /** A new game, or back to the menu. */
  clear(): void {
    this.lines.length = 0;
    this.rests.clear();
    this.last = -Infinity;
    this.lastWeight = 0;
  }
}

/** All text keys a caption can carry; the test compares them with the texts. */
export const CAPTION_KEYS: readonly string[] = [
  ...new Set(Object.values(WORDS).map(x => x.key)),
  ...['horde', 'hordeAll', 'hush'].map(k => `sub.${k}`),
  ...['near', 'far', 'behind'].map(k => `sub.${k}`),
];
