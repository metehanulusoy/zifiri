/** Makes room: a loud moment presses other parts of the mix down for a while. */

export type Part = 'music' | 'air' | 'world' | 'player' | 'horde' | 'weapons';
export const PARTS: readonly Part[] = ['music', 'air', 'world', 'player', 'horde', 'weapons'];

interface Press {
  db: number;
  from: number;
  attack: number;
  /** When it begins to let go. */
  end: number;
  release: number;
}

const MOST = 6;

/** Depth of one press at a moment, 0 or below. */
function depth(p: Press, now: number): number {
  if (now < p.from) return 0;
  if (now < p.from + p.attack) return (p.db * (now - p.from)) / p.attack;
  if (now < p.end) return p.db;
  const k = (now - p.end) / p.release;
  return k >= 1 ? 0 : p.db * (1 - k);
}

export class Ducker {
  private readonly on = new Map<Part, Press[]>(PARTS.map(p => [p, []]));

  /** Presses a part down by `db`; times are in seconds. */
  press(part: Part, db: number, now: number, attack: number, hold: number, release: number): void {
    const list = this.on.get(part)!;
    const next = { db, from: now, attack, end: now + attack + hold, release };
    // Rapid fire: one press is held on instead of a new one per shot.
    const same = list.find(p => p.db === db && now < p.end + p.release);
    if (same) {
      const already = depth(same, now) / db;
      same.from = now - already * attack;
      same.attack = attack;
      same.end = next.end;
      same.release = release;
      return;
    }
    if (list.length === MOST) list.shift();
    list.push(next);
  }

  /** The deepest press wins; they never add up. In dB, 0 or below. */
  level(part: Part, now: number): number {
    const list = this.on.get(part)!;
    let low = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (now >= p.end + p.release) list.splice(i, 1);
      else low = Math.min(low, depth(p, now));
    }
    return low;
  }

  clear(): void {
    for (const list of this.on.values()) list.length = 0;
  }
}

/** Seconds: press in, hold, let go. */
export const PRESSES = {
  shot: [
    ['music', -5, 0.01, 0.12, 0.4],
    ['air', -6, 0.01, 0.12, 0.4],
    ['horde', -4, 0.01, 0.09, 0.25],
    ['world', -4, 0.01, 0.09, 0.25],
  ],
  scream: [
    ['music', -10, 0.04, 0.9, 0.6],
    ['air', -10, 0.04, 0.9, 0.6],
    ['world', -10, 0.04, 0.9, 0.6],
    ['player', -10, 0.04, 0.9, 0.6],
    ['horde', -10, 0.04, 0.9, 0.6],
    ['weapons', -6, 0.04, 0.9, 0.6],
  ],
  blast: [
    ['music', -9, 0.01, 0.5, 0.9],
    ['air', -9, 0.01, 0.5, 0.9],
    ['world', -6, 0.01, 0.3, 0.9],
  ],
  /** Four seconds in which the wood holds its breath. */
  hush: [
    ['music', -6, 0.5, 3.5, 0.6],
    ['air', -9, 0.6, 3.4, 1.5],
  ],
} as const satisfies Record<string, readonly (readonly [Part, number, number, number, number])[]>;
export type PressId = keyof typeof PRESSES;
