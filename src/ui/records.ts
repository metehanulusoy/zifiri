import { ACHIEVEMENT_IDS, type AchievementId } from '../data/achievements.ts';
import type { Sim } from '../sim/sim.ts';
import type { GameState } from '../sim/state.ts';
import { nightsHeld } from '../sim/waves.ts';

const KEY = 'zifiri.records';

interface Kept {
  /** Nights survived in one endless game, and the zombies put down in it. */
  nights: number;
  kills: number;
  done: AchievementId[];
}

/** Turns stored text into records; anything damaged or unknown is left out. */
export function readRecords(text: string | null): Kept {
  const out: Kept = { nights: 0, kills: 0, done: [] };
  try {
    const raw: unknown = JSON.parse(text ?? '{}');
    if (typeof raw !== 'object' || raw === null) return out;
    const r = raw as Record<string, unknown>;
    if (typeof r.nights === 'number' && r.nights > 0) out.nights = Math.floor(r.nights);
    if (typeof r.kills === 'number' && r.kills > 0) out.kills = Math.floor(r.kills);
    if (Array.isArray(r.done)) out.done = ACHIEVEMENT_IDS.filter(id => (r.done as unknown[]).includes(id));
  } catch {
    // Somebody edited it, or the page was closed in the middle of writing.
  }
  return out;
}

/** The record belongs to the town as it is, not to one that somebody has set to be quiet. */
const isPlain = (s: GameState): boolean => Object.values(s.custom).every(k => k === 1);

/** The achievements of both and the better game. */
function together(a: Kept, b: Kept): Kept {
  const { nights, kills } = b.nights > a.nights ? b : a;
  return { nights, kills, done: ACHIEVEMENT_IDS.filter(id => a.done.includes(id) || b.done.includes(id)) };
}

/**
 * What outlives a single game: the achievements of all games together and the best endless one. The game
 * itself only knows its own.
 */
export class Records {
  /** What this page knows. Without storage nothing else is left to ask. */
  private kept = readRecords(null);
  private seen = '';

  /** Read every time: a game in another tab may have added something. */
  private get now(): Kept {
    try {
      this.kept = together(readRecords(localStorage.getItem(KEY)), this.kept);
    } catch {
      // No storage: the records last as long as the page.
    }
    return this.kept;
  }

  get done(): ReadonlySet<string> {
    return new Set(this.now.done);
  }

  get nights(): number {
    return this.now.nights;
  }

  /** Looks at the running game; writes only when there is something new. */
  frame(sim: Sim | null): void {
    if (!sim) return;
    const { s } = sim;
    const sign = `${s.seed} ${s.achievements.length} ${s.day} ${s.over}`;
    if (sign === this.seen) return;
    this.seen = sign;
    this.take(s);
  }

  private take(s: GameState): void {
    const { now } = this;
    const nights = s.mode === 'endless' && isPlain(s) ? nightsHeld(s) : 0;
    const kills = Math.floor(s.player.stats.kills ?? 0);
    const next = together(now, { nights, kills, done: s.achievements as AchievementId[] });
    if (next.nights === now.nights && next.done.length === now.done.length) return;
    this.kept = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Same as above.
    }
  }
}

export const records = new Records();
