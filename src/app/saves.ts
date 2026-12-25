import { fromText, toText } from '../core/codec.ts';
import { pack, unpack } from '../core/save.ts';
import { GAME, TICKS } from '../data/game.ts';
import type { GameState } from '../sim/state.ts';
import { claim } from './claim.ts';
import type { SaveInfo, SaveStore } from './contracts.ts';
import { COPIES, use } from './store.ts';
import { clearSuspend, readSuspend } from './suspend.ts';

const SLOTS = [0, 1, 2] as const;
/** Not in the album. A game from the developer address lies here, where it cannot push out one of the player's. */
export const SPARE = SLOTS.length;
/** The newest save of a slot and the two before it, in case it cannot be read. */
const KEEP = 3;
/** Nobody's save is that large; reading a film into memory would only stall the page. */
const MOST_FILE = 4_000_000;
const MOST_PICTURE = 600_000;
const PICTURE = /^data:image\/(png|jpeg|webp);base64,[\w+/=]+$/;

interface Copy {
  /** Grows with every save of the slot: the clock of the computer may go back, this does not. */
  turn: number;
  tick: number;
  info: SaveInfo;
  bytes: Uint8Array<ArrayBuffer>;
}

const keyOf = (slot: number, place: number): number => slot * 10 + place;
const shelfOf = (slot: number): IDBKeyRange => IDBKeyRange.bound(keyOf(slot, 0), keyOf(slot, 9));

function isCopy(v: unknown): v is Copy {
  const c = v as Copy | undefined;
  return (
    typeof c?.turn === 'number' &&
    c.bytes instanceof Uint8Array &&
    typeof c.info?.at === 'number' &&
    c.info.slot >= 0
  );
}

function infoOf(slot: number, s: GameState, picture: string, place: string): SaveInfo {
  return {
    slot,
    mode: s.mode,
    difficulty: s.difficulty,
    oneLife: s.oneLife,
    day: s.day,
    place,
    at: Date.now(),
    playSeconds: Math.round(s.tick / TICKS),
    seed: s.seed,
    picture: picture.length <= MOST_PICTURE && PICTURE.test(picture) ? picture : '',
  };
}

/** An older one is only worth keeping when it is an earlier moment of the same game. */
function isBefore(old: Copy, now: Copy): boolean {
  const a = old.info;
  const b = now.info;
  return (
    a.seed === b.seed &&
    a.mode === b.mode &&
    a.difficulty === b.difficulty &&
    a.oneLife === b.oneLife &&
    old.tick <= now.tick
  );
}

/** Is `a` a later moment of the same game than `b`? */
const follows = (a: GameState, b: GameState): boolean => a.seed === b.seed && a.mode === b.mode && a.tick >= b.tick;

/** Newest first. */
async function copiesOf(slot: number): Promise<Copy[]> {
  const all = await use<unknown[]>(COPIES, 'readonly', false, (store, give) => {
    const ask = store.getAll(shelfOf(slot));
    ask.onsuccess = () => give(ask.result);
  });
  return (all ?? []).filter(isCopy).sort((a, b) => b.turn - a.turn);
}

/** Never writes over the newest copy: if this one fails half way, the last good one is still there. */
async function put(copy: Copy, alone: boolean): Promise<void> {
  const { slot } = copy.info;
  await use(COPIES, 'readwrite', true, store => {
    const ask = store.openCursor(shelfOf(slot));
    const old: { key: number; copy: Copy }[] = [];
    ask.onsuccess = () => {
      const at = ask.result;
      if (at) {
        const v: unknown = at.value;
        if (!alone && isCopy(v) && isBefore(v, copy)) old.push({ key: Number(at.key), copy: v });
        else at.delete();
        at.continue();
        return;
      }
      old.sort((a, b) => b.copy.turn - a.copy.turn);
      for (const o of old.splice(KEEP - 1)) store.delete(o.key);
      const taken = new Set(old.map(o => o.key));
      let place = 0;
      while (taken.has(keyOf(slot, place))) place++;
      copy.turn = (old[0]?.copy.turn ?? 0) + 1;
      store.put(copy, keyOf(slot, place));
    };
  });
}

let asked = false;

/** Asks the browser not to throw the saves away when the disk runs full. */
function holdOn(): void {
  // Firefox passes the question on to the player, in the middle of the game.
  if (asked || 'mozInnerScreenX' in window) return;
  asked = true;
  navigator.storage?.persist?.().catch(() => false);
}

/** What a file on the player's own disk looks like: readable enough to tell what it is. */
interface SaveFile {
  game: string;
  saved: string;
  mode: string;
  day: number;
  seed: number;
  picture: string;
  place: string;
  data: string;
}

/** A game as it lies in a slot; `repaired` says that a newer copy of it could not be read. */
interface Found {
  info: SaveInfo;
  state: GameState;
  repaired: boolean;
}

class Shelf implements SaveStore {
  readonly available = true;

  list(): Promise<(SaveInfo | null)[]> {
    // A game that cannot be read still has its page in the album, or somebody would write over it unawares.
    return Promise.all(
      SLOTS.map(async slot => (await this.latest(slot))?.info ?? (await copiesOf(slot))[0]?.info ?? null),
    );
  }

  async write(slot: number, state: GameState, picture: string, place: string): Promise<boolean> {
    const info = infoOf(slot, state, picture, place);
    const copy: Copy = { turn: 0, tick: state.tick, info, bytes: pack(state) };
    try {
      await put(copy, false);
    } catch {
      return false;
    }
    holdOn();
    return true;
  }

  /** The newest save that can be read. */
  private async saved(slot: number): Promise<Found | null> {
    const copies = await copiesOf(slot).catch(() => []);
    for (const copy of copies) {
      const state = unpack(copy.bytes);
      if (typeof state !== 'string') return { info: copy.info, state, repaired: copy !== copies[0] };
    }
    return null;
  }

  /** The moment the player left the game, or the last save if that is later. */
  private async latest(slot: number): Promise<Found | null> {
    const kept = await this.saved(slot);
    const last = await readSuspend(slot);
    if (!last || (kept && !follows(last.state, kept.state))) return kept;
    const info = infoOf(slot, last.state, kept?.info.picture ?? '', last.place);
    return { info: { ...info, at: last.at }, state: last.state, repaired: false };
  }

  read(slot: number): Promise<Found | null> {
    return this.latest(slot);
  }

  async remove(slot: number): Promise<void> {
    // Another tab may still have it open, and would write it down again.
    claim(slot);
    await use(COPIES, 'readwrite', true, store => store.delete(shelfOf(slot)));
    // Or the moment the deleted game was left would come back with the next game from a file.
    clearSuspend(slot);
  }

  async exportFile(slot: number): Promise<Blob | null> {
    const found = await this.latest(slot);
    if (!found) return null;
    const { info, state } = found;
    const file: SaveFile = {
      game: GAME.slug,
      saved: new Date(info.at).toISOString(),
      mode: info.mode,
      day: info.day,
      seed: info.seed,
      picture: info.picture,
      place: info.place,
      data: toText(pack(state)),
    };
    return new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' });
  }

  /** Nothing in the file is believed: the game in it is read like any other, and the rest is worked out anew. */
  async importFile(slot: number, file: Blob): Promise<'ok' | 'damaged' | 'newer' | 'full'> {
    if (file.size > MOST_FILE) return 'damaged';
    let from: Partial<Record<keyof SaveFile, unknown>> | null;
    try {
      from = JSON.parse(await file.text()) as typeof from;
    } catch {
      return 'damaged';
    }
    if (from?.game !== GAME.slug || typeof from.data !== 'string') return 'damaged';
    const bytes = fromText(from.data);
    const state = bytes ? unpack(bytes) : 'damaged';
    if (typeof state === 'string') return state;
    const picture = typeof from.picture === 'string' ? from.picture : '';
    const place = typeof from.place === 'string' && /^\w{1,40}$/.test(from.place) ? from.place : '';
    // Packed again instead of kept as it came: an older version is up to date now.
    const info = infoOf(slot, state, picture, place);
    try {
      await put({ turn: 0, tick: state.tick, info, bytes: pack(state) }, true);
    } catch {
      return 'full';
    }
    claim(slot);
    clearSuspend(slot);
    return 'ok';
  }
}

/** Where the browser keeps nothing the game still runs; it only cannot remember. */
class NoShelf implements SaveStore {
  readonly available = false;
  list(): Promise<(SaveInfo | null)[]> {
    return Promise.resolve(SLOTS.map(() => null));
  }
  write(): Promise<boolean> {
    return Promise.resolve(false);
  }
  read(): Promise<null> {
    return Promise.resolve(null);
  }
  remove(): Promise<void> {
    return Promise.resolve();
  }
  exportFile(): Promise<null> {
    return Promise.resolve(null);
  }
  importFile(): Promise<'damaged'> {
    return Promise.resolve('damaged');
  }
}

/** Beyond all slots, so that the trial at the start can never hurt a save. */
const TRIAL = keyOf(SPARE + 1, 0);

/** Tries storage out by using it: a browser that forbids it may say so in many ways, or not at all. */
export async function createSaveStore(): Promise<SaveStore> {
  try {
    const back = await use<unknown>(COPIES, 'readwrite', false, (store, give) => {
      store.put('here', TRIAL);
      const ask = store.get(TRIAL);
      ask.onsuccess = () => give(ask.result);
      store.delete(TRIAL);
    });
    if (back === 'here') return new Shelf();
  } catch {
    // Forbidden, broken or without an answer.
  }
  return new NoShelf();
}
