import { readAddress } from '../../app/address.ts';
import type { SaveInfo, SaveStore } from '../../app/contracts.ts';
import type { NewGame } from '../../sim/create.ts';
import type { Ui } from '../types.ts';

export const SLOTS = 3;

interface Choice {
  save: SaveInfo | null;
  free: number;
  /** No place is free: whoever takes that one has to ask first. */
  full: boolean;
}

/** The game played last, and the slot a new one should go to: a free one, else the oldest. */
export function chooseSlot(list: readonly (SaveInfo | null)[]): Choice {
  let save: SaveInfo | null = null;
  let free = -1;
  let oldest = 0;
  for (let i = 0; i < SLOTS; i++) {
    const s = list[i] ?? null;
    if (!s) {
      if (free < 0) free = i;
      continue;
    }
    if (!save || s.at > save.at) save = s;
    if (s.at < (list[oldest]?.at ?? Infinity)) oldest = i;
  }
  return { save, free: free < 0 ? oldest : free, full: free < 0 };
}

export async function newestSave(saves: SaveStore): Promise<Choice & { available: boolean }> {
  const none = { save: null, free: 0, full: false, available: false };
  if (!saves.available) return none;
  try {
    return { ...chooseSlot(await saves.list()), available: true };
  } catch {
    return none;
  }
}

/** The date on the player's own calendar as a number: everybody who has that date gets the same town. */
export function dailySeed(now: Date): number {
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}

/** A link that carries a town, `?seed=1234`: whoever follows it plays in the same one. */
export const linkedSeed = (): number | undefined => readAddress(location.search).seed ?? undefined;

export function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export async function startNew(ui: Ui, o: Omit<NewGame, 'seed'> & { seed?: number }, slot: number): Promise<void> {
  await ui.app.start({ ...o, seed: o.seed ?? randomSeed() }, slot);
}

/** Without a slot it is the running game once more, for a last night that was lost. */
export async function resume(ui: Ui, slot: number = ui.app.slot): Promise<boolean> {
  try {
    return await ui.app.resume(slot);
  } catch {
    return false;
  }
}

const DAILY_KEY = 'zifiri.daily';

/** One try a day: the number of the last town of the day somebody set foot in. */
export function dailyDone(seed: number): boolean {
  try {
    return localStorage.getItem(DAILY_KEY) === String(seed);
  } catch {
    return false;
  }
}

export function markDaily(seed: number): void {
  try {
    localStorage.setItem(DAILY_KEY, String(seed));
  } catch {
    // Without storage every start is the first one; nothing to be done about it.
  }
}
