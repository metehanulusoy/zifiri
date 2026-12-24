import { ACHIEVEMENT_IDS, type AchievementId } from '../data/achievements.ts';
import type { Sim } from '../sim/sim.ts';
import type { GameState } from '../sim/state.ts';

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

/**
 * What outlives a single game: the achievements of all games together and the best endless one. The game
 * itself only knows its own.
 */
class Records {
  private kept: Kept | null = null;
  private seen = '';

  private get now(): Kept {
    if (!this.kept) {
      let text: string | null = null;
      try {
        text = localStorage.getItem(KEY);
      } catch {
        // No storage: the records last as long as the page.
      }
      this.kept = readRecords(text);
    }
    return this.kept;
  }

  get done(): ReadonlySet<string> {
    return new Set(this.now.done);
  }

  get nights(): number {
    return this.now.nights;
  }

  get kills(): number {
    return this.now.kills;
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
    const done = ACHIEVEMENT_IDS.filter(id => now.done.includes(id) || s.achievements.includes(id));
    const nights = s.mode === 'endless' ? s.day - 1 : 0;
    const better = nights > now.nights;
    if (!better && done.length === now.done.length) return;
    this.kept = {
      nights: better ? nights : now.nights,
      kills: better ? Math.floor(s.player.stats.kills ?? 0) : now.kills,
      done,
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(this.kept));
    } catch {
      // Same as above.
    }
  }
}

export const records = new Records();
