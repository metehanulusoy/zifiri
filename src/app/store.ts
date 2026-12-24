/**
 * The one database of the game. Every project of the same github.io account shares its storage with us, so all
 * names begin with `zifiri:` and nothing without that beginning is ever touched.
 */
const NAME = 'zifiri:saves';
const VERSION = 1;
/** A browser that does not answer at all must not keep the menu waiting, and need not be asked twice. */
const PATIENCE = 2500;
const SILENCE = new Error('no answer');

export const COPIES = 'copies';
export const ASIDE = 'aside';
type Shelf = typeof COPIES | typeof ASIDE;

let link: Promise<IDBDatabase> | null = null;

function drop(): void {
  const old = link;
  link = null;
  old?.then(
    db => db.close(),
    () => undefined,
  );
}

function open(): Promise<IDBDatabase> {
  if (link) return link;
  const fresh = new Promise<IDBDatabase>((done, fail) => {
    const ask = indexedDB.open(NAME, VERSION);
    const late = setTimeout(() => fail(SILENCE), PATIENCE);
    ask.onupgradeneeded = () => {
      for (const shelf of [COPIES, ASIDE])
        if (!ask.result.objectStoreNames.contains(shelf)) ask.result.createObjectStore(shelf);
    };
    ask.onsuccess = () => {
      clearTimeout(late);
      const db = ask.result;
      // Another tab brings a newer database: it would wait for this one forever.
      db.onversionchange = drop;
      db.onclose = drop;
      done(db);
    };
    ask.onerror = () => {
      clearTimeout(late);
      fail(ask.error ?? new Error('closed'));
    };
  });
  link = fresh;
  fresh.catch(() => {
    if (link === fresh) link = null;
  });
  return fresh;
}

async function attempt<T>(
  shelf: Shelf,
  mode: IDBTransactionMode,
  safe: boolean,
  work: (store: IDBObjectStore, give: (v: T) => void) => void,
): Promise<T | undefined> {
  const db = await open();
  return new Promise((done, fail) => {
    const tx = db.transaction(shelf, mode, { durability: safe ? 'strict' : 'default' });
    let out: T | undefined;
    tx.oncomplete = () => done(out);
    tx.onabort = tx.onerror = () => fail(tx.error ?? new Error('aborted'));
    work(tx.objectStore(shelf), v => (out = v));
  });
}

/**
 * Runs one transaction and answers when it is done. Safari sometimes loses the connection while the page
 * sleeps, so everything gets a second try on a new one. `safe` waits until the data is really on the disk.
 */
export async function use<T>(
  shelf: Shelf,
  mode: IDBTransactionMode,
  safe: boolean,
  work: (store: IDBObjectStore, give: (v: T) => void) => void,
): Promise<T | undefined> {
  try {
    return await attempt(shelf, mode, safe, work);
  } catch (e) {
    if (e === SILENCE) throw e;
    drop();
    return attempt(shelf, mode, safe, work);
  }
}
