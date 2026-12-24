/**
 * Plain data to bytes and back, bit for bit: objects, lists, maps, typed arrays and every kind of number.
 * Texts and the shapes of objects are written once and then referred to by number, so a town full of
 * searched cupboards stays small. Reading never trusts the bytes: whatever is wrong throws CodecError.
 */
export class CodecError extends Error {}

const T = {
  Null: 0,
  Undefined: 1,
  False: 2,
  True: 3,
  /** Whole numbers as varints, the sign in the tag. */
  Plus: 4,
  Minus: 5,
  F32: 6,
  F64: 7,
  Text: 8,
  TextRef: 9,
  List: 10,
  Shape: 11,
  ShapeRef: 12,
  Map: 13,
  Typed: 14,
  /** 0..127 fit into the tag itself. */
  Small: 128,
} as const;

type Numbers =
  Uint8Array | Int8Array | Uint16Array | Int16Array | Uint32Array | Int32Array | Float32Array | Float64Array;
type NumbersClass = new (buffer: ArrayBuffer) => Numbers;

const KINDS: readonly NumbersClass[] = [
  Uint8Array,
  Int8Array,
  Uint16Array,
  Int16Array,
  Uint32Array,
  Int32Array,
  Float32Array,
  Float64Array,
];
const WIDTH = [1, 1, 2, 2, 4, 4, 4, 8] as const;

const MAX_DEPTH = 24;
const MAX_TEXT = 512;
const MAX_TYPED = 1 << 16;
const MAX_WHOLE = 0x7fffffff;
/** Setting one of these on a plain object would reach into the language itself. */
const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);

class Writer {
  bytes = new Uint8Array(1 << 15);
  view = new DataView(this.bytes.buffer);
  n = 0;
  private readonly texts = new Map<string, number>();
  private readonly shapes = new Map<string, number>();
  private readonly utf8 = new TextEncoder();

  private room(k: number): void {
    if (this.n + k <= this.bytes.length) return;
    const more = new Uint8Array(Math.max(this.bytes.length * 2, this.n + k));
    more.set(this.bytes);
    this.bytes = more;
    this.view = new DataView(more.buffer);
  }

  byte(v: number): void {
    this.room(1);
    this.bytes[this.n++] = v;
  }

  varint(v: number): void {
    this.room(5);
    while (v > 127) {
      this.bytes[this.n++] = (v & 127) | 128;
      v >>>= 7;
    }
    this.bytes[this.n++] = v;
  }

  number(v: number): void {
    if (Number.isInteger(v) && Math.abs(v) <= MAX_WHOLE && !Object.is(v, -0)) {
      if (v >= 0 && v < 128) this.byte(T.Small + v);
      else {
        this.byte(v < 0 ? T.Minus : T.Plus);
        this.varint(Math.abs(v));
      }
      return;
    }
    this.room(9);
    if (Object.is(Math.fround(v), v)) {
      this.bytes[this.n] = T.F32;
      this.view.setFloat32(this.n + 1, v, true);
      this.n += 5;
    } else {
      this.bytes[this.n] = T.F64;
      this.view.setFloat64(this.n + 1, v, true);
      this.n += 9;
    }
  }

  text(v: string): void {
    const known = this.texts.get(v);
    if (known !== undefined) {
      this.byte(T.TextRef);
      this.varint(known);
      return;
    }
    const b = this.utf8.encode(v);
    if (b.length > MAX_TEXT) throw new CodecError('text too long');
    this.texts.set(v, this.texts.size);
    this.byte(T.Text);
    this.varint(b.length);
    this.room(b.length);
    this.bytes.set(b, this.n);
    this.n += b.length;
  }

  /** A long tail of zeros is only counted, not written. */
  typed(v: Numbers): void {
    const kind = KINDS.findIndex(k => v instanceof k);
    if (kind < 0 || v.length > MAX_TYPED) throw new CodecError('unknown list of numbers');
    let used = v.length;
    // -0 counts as something: its bits are not zero.
    while (used > 0 && Object.is(v[used - 1], 0)) used--;
    this.byte(T.Typed);
    this.byte(kind);
    this.varint(v.length);
    this.varint(used);
    const raw = new Uint8Array(v.buffer, v.byteOffset, used * WIDTH[kind]);
    this.room(raw.length);
    this.bytes.set(raw, this.n);
    this.n += raw.length;
  }

  object(v: Record<string, unknown>): void {
    const keys = Object.keys(v);
    const id = keys.join('\n');
    const known = this.shapes.get(id);
    if (known === undefined) {
      this.shapes.set(id, this.shapes.size);
      this.byte(T.Shape);
      this.varint(keys.length);
      for (const k of keys) this.text(k);
    } else {
      this.byte(T.ShapeRef);
      this.varint(known);
    }
    for (const k of keys) this.any(v[k]);
  }

  any(v: unknown): void {
    if (v === null) this.byte(T.Null);
    else if (v === undefined) this.byte(T.Undefined);
    else if (typeof v === 'boolean') this.byte(v ? T.True : T.False);
    else if (typeof v === 'number') this.number(v);
    else if (typeof v === 'string') this.text(v);
    else if (Array.isArray(v)) {
      this.byte(T.List);
      this.varint(v.length);
      for (const e of v) this.any(e);
    } else if (v instanceof Map) {
      this.byte(T.Map);
      this.varint(v.size);
      for (const [k, e] of v) {
        this.any(k);
        this.any(e);
      }
    } else if (ArrayBuffer.isView(v)) this.typed(v as Numbers);
    else if (typeof v === 'object') this.object(v as Record<string, unknown>);
    else throw new CodecError(`cannot write a ${typeof v}`);
  }
}

class Reader {
  private n = 0;
  private readonly bytes: Uint8Array;
  private readonly view: DataView;
  private readonly texts: string[] = [];
  private readonly shapes: string[][] = [];
  private readonly utf8 = new TextDecoder('utf-8', { fatal: true });

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get done(): boolean {
    return this.n === this.bytes.length;
  }

  /** Moves on by k bytes and returns where they start. */
  private take(k: number): number {
    const at = this.n;
    if (k > this.bytes.length - at) throw new CodecError('cut off');
    this.n = at + k;
    return at;
  }

  private varint(): number {
    let v = 0;
    for (let k = 0; k < 5; k++) {
      const b = this.bytes[this.take(1)];
      v += (b & 127) * 2 ** (7 * k);
      if (b < 128) return v;
    }
    throw new CodecError('number too long');
  }

  /** How many things follow. Each needs a byte at least, so a lie about the count is found at once. */
  private count(): number {
    const c = this.varint();
    if (c > this.bytes.length - this.n) throw new CodecError('count too large');
    return c;
  }

  private text(): string {
    const tag = this.bytes[this.take(1)];
    if (tag === T.TextRef) return this.knownText();
    if (tag !== T.Text) throw new CodecError('text expected');
    return this.newText();
  }

  private newText(): string {
    const len = this.varint();
    if (len > MAX_TEXT) throw new CodecError('text too long');
    const at = this.take(len);
    let v: string;
    try {
      v = this.utf8.decode(this.bytes.subarray(at, at + len));
    } catch {
      throw new CodecError('broken text');
    }
    this.texts.push(v);
    return v;
  }

  private knownText(): string {
    const v = this.texts[this.varint()];
    if (v === undefined) throw new CodecError('unknown text');
    return v;
  }

  private typed(): Numbers {
    const kind = this.bytes[this.take(1)];
    const make = KINDS[kind];
    const length = this.varint();
    const used = this.varint();
    if (!make || length > MAX_TYPED || used > length) throw new CodecError('broken list of numbers');
    const size = used * WIDTH[kind];
    const at = this.take(size);
    const raw = new Uint8Array(length * WIDTH[kind]);
    raw.set(this.bytes.subarray(at, at + size));
    return new make(raw.buffer);
  }

  private object(keys: readonly string[], depth: number): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const k of keys) out[k] = this.any(depth);
    return out;
  }

  any(depth = 0): unknown {
    if (depth > MAX_DEPTH) throw new CodecError('too deep');
    const tag = this.bytes[this.take(1)];
    if (tag >= T.Small) return tag - T.Small;
    switch (tag) {
      case T.Null:
        return null;
      case T.Undefined:
        return undefined;
      case T.False:
        return false;
      case T.True:
        return true;
      case T.Plus:
        return this.varint();
      case T.Minus:
        return -this.varint();
      case T.F32:
        return this.view.getFloat32(this.take(4), true);
      case T.F64:
        return this.view.getFloat64(this.take(8), true);
      case T.Text:
        return this.newText();
      case T.TextRef:
        return this.knownText();
      case T.List: {
        const out: unknown[] = [];
        for (let left = this.count(); left > 0; left--) out.push(this.any(depth + 1));
        return out;
      }
      case T.Shape: {
        const keys: string[] = [];
        for (let left = this.count(); left > 0; left--) {
          const k = this.text();
          if (FORBIDDEN.has(k)) throw new CodecError('forbidden name');
          keys.push(k);
        }
        this.shapes.push(keys);
        return this.object(keys, depth + 1);
      }
      case T.ShapeRef: {
        const keys = this.shapes[this.varint()];
        if (!keys) throw new CodecError('unknown shape');
        return this.object(keys, depth + 1);
      }
      case T.Map: {
        const out = new Map<unknown, unknown>();
        for (let left = this.count(); left > 0; left--) {
          const k = this.any(depth + 1);
          out.set(k, this.any(depth + 1));
        }
        return out;
      }
      case T.Typed:
        return this.typed();
      default:
        throw new CodecError(`unknown tag ${tag}`);
    }
  }
}

export function encode(v: unknown): Uint8Array<ArrayBuffer> {
  const w = new Writer();
  w.any(v);
  return w.bytes.slice(0, w.n);
}

export function decode(bytes: Uint8Array): unknown {
  const r = new Reader(bytes);
  const v = r.any();
  if (!r.done) throw new CodecError('something left over');
  return v;
}

let table: Uint32Array | null = null;

/** CRC-32, the checksum of zip and PNG files. */
export function crc32(bytes: Uint8Array): number {
  if (!table) {
    table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
      table[i] = c;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const CHUNK = 8192;

/** Bytes as base64, for places that only keep text. */
export function toText(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(s);
}

export function fromText(text: string): Uint8Array<ArrayBuffer> | null {
  let s: string;
  try {
    s = atob(text);
  } catch {
    return null;
  }
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
