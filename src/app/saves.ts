import { fromText, toText } from '../core/codec.ts';
import { pack, unpack } from '../core/save.ts';
import { GAME, TICKS } from '../data/game.ts';
import type { GameState } from '../sim/state.ts';
import type { SaveInfo, SaveStore } from './contracts.ts';
import { COPIES, use } from './store.ts';

const SLOTS = 3;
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

function infoOf(slot: number, s: GameState, picture: string): SaveInfo {
  return {
    slot,
    mode: s.mode,
    difficulty: s.difficulty,
    oneLife: s.oneLife,
    day: s.day,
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
  data: string;
}

class Shelf implements SaveStore {
  readonly available = true;

  list(): Promise<(SaveInfo | null)[]> {
    const slots = Array.from({ length: SLOTS }, (_, slot) => slot);
    return Promise.all(slots.map(async slot => (await copiesOf(slot))[0]?.info ?? null));
  }

  async write(slot: number, state: GameState, picture: string): Promise<boolean> {
    const copy: Copy = { turn: 0, tick: state.tick, info: infoOf(slot, state, picture), bytes: pack(state) };
    try {
      await put(copy, false);
    } catch {
      return false;
    }
    holdOn();
    return true;
  }

  /** The newest copy that can be read; `repaired` says that it is not the newest there was. */
  private async best(slot: number): Promise<{ copy: Copy; state: GameState; repaired: boolean } | null> {
    const copies = await copiesOf(slot).catch(() => []);
    for (const copy of copies) {
      const state = unpack(copy.bytes);
      if (typeof state !== 'string') return { copy, state, repaired: copy !== copies[0] };
    }
    return null;
  }

  async read(slot: number): Promise<{ state: GameState; repaired: boolean } | null> {
    const found = await this.best(slot);
    return found && { state: found.state, repaired: found.repaired };
  }

  async remove(slot: number): Promise<void> {
    await use(COPIES, 'readwrite', true, store => store.delete(shelfOf(slot)));
  }

  async exportFile(slot: number): Promise<Blob | null> {
    const found = await this.best(slot);
    if (!found) return null;
    const { info, bytes } = found.copy;
    const file: SaveFile = {
      game: GAME.slug,
      saved: new Date(info.at).toISOString(),
      mode: info.mode,
      day: info.day,
      seed: info.seed,
      picture: info.picture,
      data: toText(bytes),
    };
    return new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' });
  }

  /** Nothing in the file is believed: the game in it is read like any other, and the rest is worked out anew. */
  async importFile(slot: number, file: Blob): Promise<'ok' | 'damaged' | 'newer'> {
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
    // Packed again instead of kept as it came: an older version is up to date now.
    await put({ turn: 0, tick: state.tick, info: infoOf(slot, state, picture), bytes: pack(state) }, true);
    return 'ok';
  }
}

/** Where the browser keeps nothing the game still runs; it only cannot remember. */
class NoShelf implements SaveStore {
  readonly available = false;
  list(): Promise<(SaveInfo | null)[]> {
    return Promise.resolve(new Array<null>(SLOTS).fill(null));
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
const TRIAL = keyOf(SLOTS + 1, 0);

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
