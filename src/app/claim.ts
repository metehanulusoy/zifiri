/**
 * The same game can be open in two tabs. Whoever opened it last goes on with it and the other one lets go, or it
 * would write its older moment over everything that was played since.
 */
const KEY = 'zifiri:holder:';

function holder(slot: number): string | null {
  try {
    return localStorage.getItem(KEY + slot);
  } catch {
    return null;
  }
}

/** Takes a slot away from whoever has it. The answer is the mark to know it by. */
export function claim(slot: number): string {
  const mark = crypto.getRandomValues(new Uint32Array(2)).join('-');
  try {
    localStorage.setItem(KEY + slot, mark);
    return mark;
  } catch {
    // Full or blocked: nobody can be told, so everything stays as if there were only this tab.
    return holder(slot) ?? '';
  }
}

/** False once somebody else has claimed the slot. A mark that is gone was deleted by the player, not taken over. */
export const isMine = (slot: number, mark: string): boolean => (holder(slot) ?? mark) === mark;
