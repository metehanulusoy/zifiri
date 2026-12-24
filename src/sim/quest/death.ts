import { ZOMBIE_KINDS } from '../../data/zombies.ts';
import { Cause, CAUSE_KIND } from '../bus.ts';

/** Text names of the causes, in the order of their numbers. */
export const CAUSE_NAMES = Object.entries(Cause)
  .sort((a, b) => a[1] - b[1])
  .map(([name]) => name.toLowerCase());

/** What ended the player and one piece of advice, from the number in Ev.Died or in the death dialog. */
export function deathKeys(code: number): { name: string; text: string; tip: string } {
  const kind = Math.floor(code / CAUSE_KIND) - 1;
  const name = ZOMBIE_KINDS[kind] ?? CAUSE_NAMES[code % CAUSE_KIND] ?? CAUSE_NAMES[Cause.Zombie];
  return { name, text: `death.${name}`, tip: `death.tip.${name}` };
}
