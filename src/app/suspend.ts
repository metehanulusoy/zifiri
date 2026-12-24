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
const SLOTS = [0, 1, 2] as const;
/** Characters. The five million of localStorage belong to all projects of this address together. */
const MOST = 200 * 1024;

/** Without bytes it says that nothing older counts any more. */
interface Kept {
  at: number;
  bytes: Uint8Array<ArrayBuffer>;
}

export interface Suspended {
  slot: number;
  state: GameState;
}

let leaving = false;
if (typeof addEventListener === 'function') {
  addEventListener('pagehide', () => (leaving = true), { capture: true });
  addEventListener('pageshow', () => (leaving = false), { capture: true });
}

function writeLine(slot: number, at: number, game: string): void {
  try {
    localStorage.setItem(KEY + slot, `${at} ${game}`);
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
  const m = /^(\d{1,15}) ([\w+/=]*)$/.exec(line ?? '');
  return m && { at: Number(m[1]), bytes: fromText(m[2]) ?? new Uint8Array(0) };
}

function isKept(v: unknown): v is Kept {
  const k = v as Kept | undefined;
  return typeof k?.at === 'number' && k.bytes instanceof Uint8Array;
}

/** `state` must be sealed. It is copied at once, so the game may go on. */
export function writeSuspend(slot: number, state: GameState): void {
  const kept: Kept = { at: Date.now(), bytes: pack(state) };
  if (leaving || document.visibilityState === 'hidden') {
    const text = toText(kept.bytes);
    if (text.length <= MOST) writeLine(slot, kept.at, text);
  }
  void use(ASIDE, 'readwrite', false, store => store.put(kept, slot)).catch(() => undefined);
}

/** The newer of the two copies of one slot, or the older one if the newer cannot be read. */
async function look(slot: number): Promise<{ at: number; state: GameState } | null> {
  const found = await use<unknown>(ASIDE, 'readonly', false, (store, give) => {
    const ask = store.get(slot);
    ask.onsuccess = () => give(ask.result);
  }).catch(() => undefined);
  const copies = [readLine(slot), isKept(found) ? found : null].filter(k => k !== null);
  for (const { at, bytes } of copies.sort((a, b) => b.at - a.at)) {
    if (bytes.length === 0) return null;
    const state = unpack(bytes);
    if (typeof state !== 'string') return { at, state };
  }
  return null;
}

/** What was put aside in this slot, or in whichever was played last. Reading deletes nothing: a crash may follow. */
export async function readSuspend(slot?: number): Promise<Suspended | null> {
  let best: (Suspended & { at: number }) | null = null;
  for (const s of slot === undefined ? SLOTS : [slot]) {
    const found = await look(s);
    if (found && found.at > (best?.at ?? 0)) best = { slot: s, ...found };
  }
  return best && { slot: best.slot, state: best.state };
}

/** Forgets the game put aside in this slot, or all of them. The line stays, in case the database is not reached. */
export function clearSuspend(slot?: number): void {
  for (const s of slot === undefined ? SLOTS : [slot]) {
    writeLine(s, Date.now(), '');
    void use(ASIDE, 'readwrite', false, store => store.delete(s)).catch(() => undefined);
  }
}
