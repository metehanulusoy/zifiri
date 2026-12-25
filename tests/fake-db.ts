/**
 * An IndexedDB that lives in memory and answers a moment later, like the real one. It knows only what
 * src/app/store.ts and src/app/saves.ts use, and it can be told to run out of room.
 */
type Key = number;
type Query = Key | Range;

interface Ask<T = unknown> {
  result?: T;
  error?: Error | null;
  onsuccess?: () => void;
  onerror?: () => void;
  onupgradeneeded?: () => void;
}

class Range {
  readonly lo: Key;
  readonly hi: Key;
  constructor(lo: Key, hi: Key) {
    this.lo = lo;
    this.hi = hi;
  }
  static bound(lo: Key, hi: Key): Range {
    return new Range(lo, hi);
  }
}

const hits = (q: Query, k: Key): boolean => (q instanceof Range ? k >= q.lo && k <= q.hi : q === k);
const soon = (f: () => void): void => void setTimeout(f, 0);

const shelves = new Map<string, Map<Key, unknown>>();
const lines = new Map<string, string>();
/** Set `full` and nothing can be written any more. */
export const disk = { full: false };

class Work {
  oncomplete?: () => void;
  onabort?: () => void;
  onerror?: () => void;
  error: Error | null = null;
  private open = 0;
  private done = false;
  private readonly shelf: Map<Key, unknown>;
  private readonly before: ReadonlyMap<Key, unknown>;

  constructor(shelf: Map<Key, unknown>) {
    this.shelf = shelf;
    this.before = new Map(shelf);
  }

  /** One request after the other; when none is left the transaction is over. */
  private ask<T>(work: () => T, ask: Ask<T> = {}): Ask<T> {
    this.open++;
    soon(() => {
      ask.result = work();
      ask.onsuccess?.();
      this.open--;
      soon(() => this.end());
    });
    return ask;
  }

  private end(): void {
    if (this.open > 0 || this.done) return;
    this.done = true;
    if (this.error) {
      // All or nothing: what the transaction has deleted is there again.
      this.shelf.clear();
      for (const [k, v] of this.before) this.shelf.set(k, v);
      this.onabort?.();
    } else this.oncomplete?.();
  }

  private keys(q: Query): Key[] {
    return [...this.shelf.keys()].filter(k => hits(q, k)).sort((a, b) => a - b);
  }

  objectStore(): this {
    return this;
  }
  get(q: Query): Ask {
    return this.ask(() => structuredClone(this.shelf.get(this.keys(q)[0])));
  }
  getAll(q: Query): Ask {
    return this.ask(() => this.keys(q).map(k => structuredClone(this.shelf.get(k))));
  }
  put(value: unknown, key: Key): Ask {
    const copy = structuredClone(value);
    return this.ask(() => {
      if (disk.full) this.error = new Error('QuotaExceededError');
      else this.shelf.set(key, copy);
      return key;
    });
  }
  delete(q: Query): Ask {
    return this.ask(() => this.keys(q).forEach(k => this.shelf.delete(k)));
  }
  openCursor(q: Query): Ask {
    const keys = this.keys(q);
    const ask: Ask = {};
    const next = (i: number): void => {
      this.ask(() => {
        const key = keys[i];
        if (key === undefined) return null;
        const value = structuredClone(this.shelf.get(key));
        return { key, value, delete: () => this.shelf.delete(key), continue: () => next(i + 1) };
      }, ask);
    };
    next(0);
    return ask;
  }
}

/** Puts the database, localStorage and the little of a page that the stores look at into this process. */
export function fakeDisk(): void {
  // The game keeps its connection open from one test to the next, so the shelves stay and only become empty.
  for (const shelf of shelves.values()) shelf.clear();
  lines.clear();
  disk.full = false;
  const db = {
    objectStoreNames: { contains: (name: string) => shelves.has(name) },
    createObjectStore: (name: string) => shelves.set(name, new Map()),
    transaction: (name: string) => new Work(shelves.get(name)!),
    close: () => {},
  };
  const indexedDB = {
    open: () => {
      const ask: Ask = {};
      soon(() => {
        ask.result = db;
        if (shelves.size === 0) ask.onupgradeneeded?.();
        ask.onsuccess?.();
      });
      return ask;
    },
  };
  const localStorage = {
    getItem: (k: string) => lines.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (disk.full) throw new Error('QuotaExceededError');
      lines.set(k, v);
    },
    removeItem: (k: string) => void lines.delete(k),
  };
  Object.assign(globalThis, {
    indexedDB,
    localStorage,
    IDBKeyRange: Range,
    document: { visibilityState: 'visible' },
    window: globalThis,
  });
}

/** Long enough for everything that was written without waiting for it. */
export const settled = (): Promise<void> => new Promise(r => setTimeout(r, 40));
