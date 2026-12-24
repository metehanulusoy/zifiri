import { fromText, toText } from '../core/codec.ts';
import { pack, unpack } from '../core/save.ts';
import type { GameState } from '../sim/state.ts';
import { ASIDE, use } from './store.ts';

/**
 * The running game, put aside now and then in case the page goes away. It is no save the player can choose:
 * it only leads back to the moment he left, and it is gone once that game is over. Every slot has its own.
 *
 * While playing it goes to IndexedDB, which costs the picture nothing. When the page is on its way out that
 * comes too late (Safari loses every such write), so then it is also written to localStorage, which is done
 * before the next line runs.
 */
const KEY = 'zifiri:suspend:';
/** Characters. The five million of localStorage belong to all projects of this address together. */
const MOST = 200 * 1024;

/** Without bytes it says that nothing older counts any more. */
interface Kept {
  at: number;
  bytes: Uint8Array<ArrayBuffer>;
  /** Quarter of the town, for the line under "continue". */
  place?: string;
}

export interface Suspended {
  at: number;
  state: GameState;
  place: string;
}

let leaving = false;
if (typeof addEventListener === 'function') {
  addEventListener('pagehide', () => (leaving = true), { capture: true });
  addEventListener('pageshow', () => (leaving = false), { capture: true });
}

function writeLine(slot: number, at: number, game: string, place = ''): void {
  try {
    localStorage.setItem(KEY + slot, `${at} ${game}${place && ' ' + place}`);
  } catch {
    // Full or blocked: the copy in the database has to do.
  }
}

function readLine(slot: number): Kept | null {
  let line: string | null = null;
  try {
    line = localStorage.getItem(KEY + slot);
  } catch {
    // Blocked: as if there were none.
  }
  const m = /^(\d{1,15}) ([\w+/=]*)(?: (\w{1,40}))?$/.exec(line ?? '');
  return m && { at: Number(m[1]), bytes: fromText(m[2]) ?? new Uint8Array(0), place: m[3] };
}

function isKept(v: unknown): v is Kept {
  const k = v as Kept | undefined;
  return typeof k?.at === 'number' && k.bytes instanceof Uint8Array;
}

/** `state` must be sealed. It is copied at once, so the game may go on. */
export function writeSuspend(slot: number, state: GameState, place: string): void {
  const kept: Kept = { at: Date.now(), bytes: pack(state), place };
  if (leaving || document.visibilityState === 'hidden') {
    const text = toText(kept.bytes);
    if (text.length <= MOST) writeLine(slot, kept.at, text, place);
  }
  void use(ASIDE, 'readwrite', false, store => store.put(kept, slot)).catch(() => undefined);
}

/** The newer of the two copies, or the older one if the newer cannot be read. Reading deletes nothing. */
export async function readSuspend(slot: number): Promise<Suspended | null> {
  const found = await use<unknown>(ASIDE, 'readonly', false, (store, give) => {
    const ask = store.get(slot);
    ask.onsuccess = () => give(ask.result);
  }).catch(() => undefined);
  const copies = [readLine(slot), isKept(found) ? found : null].filter(k => k !== null);
  for (const { at, bytes, place } of copies.sort((a, b) => b.at - a.at)) {
    if (bytes.length === 0) return null;
    const state = unpack(bytes);
    if (typeof state !== 'string') return { at, state, place: typeof place === 'string' ? place : '' };
  }
  return null;
}

/** Forgets the game put aside in this slot. The line stays, in case the database is not reached. */
export function clearSuspend(slot: number): void {
  writeLine(slot, Date.now(), '');
  void use(ASIDE, 'readwrite', false, store => store.delete(slot)).catch(() => undefined);
}
