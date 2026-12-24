/**
 * Readers for data nobody vouches for. A reader takes anything and either returns it as a T or throws;
 * a reader for an object builds a new one from the fields it knows, so whatever else was in there is gone.
 */
export type Read<T> = (v: unknown) => T;

/** Where the reader stands; becomes the message when something is wrong. */
const trail: (string | number)[] = [];

export class CheckError extends Error {}

function wrong(expected: string): never {
  throw new CheckError(`${trail.join('.')}: ${expected} expected`);
}

/** Starts a reader at the top. */
export function check<T>(read: Read<T>, v: unknown): T {
  trail.length = 0;
  return read(v);
}

/** For rules between fields that no single reader can see. */
export function demand(ok: boolean, what: string): void {
  if (!ok) throw new CheckError(what);
}

function at<T>(place: string | number, read: Read<T>, v: unknown): T {
  trail.push(place);
  const out = read(v);
  trail.pop();
  return out;
}

export const num =
  (lo: number, hi: number): Read<number> =>
  v =>
    typeof v === 'number' && v >= lo && v <= hi ? v : wrong(`number ${lo}..${hi}`);

export const int =
  (lo: number, hi: number): Read<number> =>
  v =>
    typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : wrong(`whole number ${lo}..${hi}`);

export const bool: Read<boolean> = v => (typeof v === 'boolean' ? v : wrong('yes or no'));

export function oneOf<T extends string | number>(...known: readonly T[]): Read<T> {
  const set = new Set<unknown>(known);
  return v => (set.has(v) ? (v as T) : wrong('a known word'));
}

/** A key of this table. Written with the type of the word it makes the compiler ask for every word there is. */
export function keyOf<T extends string>(known: Readonly<Record<T, unknown>>): Read<T> {
  return v => (typeof v === 'string' && Object.hasOwn(known, v) ? (v as T) : wrong('a known word'));
}

/** Nothing a browser could take for markup, and nothing invisible. */
const PLAIN = /^[^<>&"'`\\\p{C}]*$/u;
/** Has only what every object is born with: `table.toString` answers although nobody put it there. */
const BARE = {};

const isPlain = (v: string): boolean => v.length <= 80 && PLAIN.test(v) && !(v in BARE);

/** Text keys and names as the program itself writes them. */
export const word: Read<string> = v => (typeof v === 'string' && isPlain(v) ? v : wrong('plain word'));

export const maybe =
  <T>(read: Read<T>): Read<T | null> =>
  v =>
    v === null ? null : read(v);

/** The field may be missing. */
export const opt =
  <T>(read: Read<T>): Read<T | undefined> =>
  v =>
    v === undefined ? undefined : read(v);

export const either =
  <A, B>(first: (v: unknown) => boolean, a: Read<A>, b: Read<B>): Read<A | B> =>
  v =>
    first(v) ? a(v) : b(v);

/** One reader for each field of T: when the type grows, the compiler asks for the missing one. */
export type Shape<T> = { readonly [K in keyof T]-?: Read<T[K]> };

export function obj<T extends object>(shape: Shape<T>): Read<T> {
  const keys = Object.keys(shape) as (keyof T & string)[];
  return v => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return wrong('object');
    const from = v as Record<string, unknown>;
    const out = {} as T;
    for (const k of keys) {
      const has = Object.hasOwn(from, k);
      const got = at(k, shape[k], has ? from[k] : undefined);
      if (has) out[k] = got;
    }
    return out;
  };
}

export function list<T>(read: Read<T>, most: number, least = 0): Read<T[]> {
  return v => {
    if (!Array.isArray(v) || v.length > most || v.length < least) return wrong(`list of ${least}..${most}`);
    const out: T[] = [];
    for (let i = 0; i < v.length; i++) out.push(at(i, read, v[i]));
    return out;
  };
}

/** An object used as a table. */
export function table<T>(read: Read<T>, most: number): Read<Record<string, T>> {
  return v => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return wrong('table');
    const entries = Object.entries(v);
    if (entries.length > most) return wrong(`table of up to ${most}`);
    const out: Record<string, T> = {};
    for (const [k, e] of entries) {
      if (!isPlain(k)) return wrong('plain names');
      out[k] = at(k, read, e);
    }
    return out;
  };
}

export function mapOf<V>(key: Read<number>, read: Read<V>, most: number): Read<Map<number, V>> {
  return v => {
    if (!(v instanceof Map) || v.size > most) return wrong(`map of up to ${most}`);
    const out = new Map<number, V>();
    for (const [k, e] of v) out.set(at('key', key, k), at(String(k), read, e));
    return out;
  };
}

type Numbers = Uint8Array | Uint16Array | Int32Array | Float32Array;

/** Copies the first `used` numbers of a list of the same kind and checks each of them. */
export function copyInto(into: Numbers, v: unknown, used: number, lo: number, hi: number): void {
  if (!(v instanceof (into.constructor as new () => Numbers)) || v.length < used) return wrong(`${used} numbers`);
  for (let i = 0; i < used; i++) {
    const e = v[i];
    // Written this way round so that NaN fails too.
    if (!(e >= lo && e <= hi)) return wrong(`numbers ${lo}..${hi}`);
    into[i] = e;
  }
}
