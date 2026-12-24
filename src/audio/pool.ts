/** Who gets a voice when there are not enough of them. */
import type { SoundId } from './bank.ts';

export interface Playing {
  busy: boolean;
  id: SoundId;
  rank: number;
  /** 0..1, how much of it reaches the ear. */
  level: number;
  /** When it started, in seconds. */
  born: number;
}

export const NONE = -1;

/** Rank decides, closeness helps: a near groan beats a far one, but never a scream. */
export const weight = (rank: number, level: number): number => rank + 12 * level;

/**
 * Slot for a new voice: a free one, or the one that will be missed least. NONE when everything that
 * sounds now matters more. Of one sound only `cap` may run; then the faintest, or else the oldest, goes.
 */
export function pick(voices: readonly Playing[], id: SoundId, rank: number, level: number, cap: number): number {
  let free = NONE;
  let least = NONE;
  let low = Infinity;
  let same = 0;
  let faint = NONE;
  for (let i = 0; i < voices.length; i++) {
    const v = voices[i];
    if (!v.busy) {
      if (free === NONE) free = i;
      continue;
    }
    const w = weight(v.rank, v.level);
    if (w < low) {
      low = w;
      least = i;
    }
    if (v.id !== id) continue;
    same++;
    const f = faint === NONE ? null : voices[faint];
    if (!f || v.level < f.level - 0.02 || (v.level <= f.level + 0.02 && v.born < f.born)) faint = i;
  }
  if (same >= cap) return level >= voices[faint].level - 0.02 ? faint : NONE;
  if (free !== NONE) return free;
  return weight(rank, level) > low ? least : NONE;
}
