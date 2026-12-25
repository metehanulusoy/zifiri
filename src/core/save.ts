import { SAVE_VERSION, type GameState } from '../sim/state.ts';
import { crc32, decode, encode } from './codec.ts';
import { POOL, validate } from './schema.ts';

export { validate };

type Old = Record<string, unknown>;
const part = (v: unknown): Old => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Old) : {});

/** LIFTS[v] turns a state of version v into one of version v + 1. Add one here whenever SAVE_VERSION grows. */
const LIFTS: readonly ((s: Old) => Old)[] = [
  // Version 0 knew neither the master switch, nor calm nights, nor a click remembered while the arms are busy.
  s => ({
    ...s,
    player: { aimed: part(s.player).angle, want: 0, ...part(s.player) },
    base: { resting: [], ...part(s.base) },
    night: { calm: false, ...part(s.night) },
  }),
  // Version 1 knew one edition of the town, no help against blows, and hunters who always knew where the player was.
  s => ({
    ...s,
    town: 1,
    harm: 1,
    night: { trail: { x: part(s.player).x, y: part(s.player).y }, ...part(s.night) },
  }),
];

/** Brings a state of an older version up to date, one step at a time. */
export function migrate(v: unknown): unknown {
  let s = part(v);
  for (let from = Number(s.version); from >= 0 && from < SAVE_VERSION; from++)
    s = { ...LIFTS[from](s), version: from + 1 };
  return s;
}

/** Three letters and the version of the container, two bytes of save version, the state, four bytes of checksum. */
const MAGIC = [90, 70, 82, 1] as const;
const HEAD = MAGIC.length + 2;
const TAIL = 4;

export function pack(s: GameState): Uint8Array<ArrayBuffer> {
  const { zombies: z } = s;
  const used: Record<string, unknown> = { n: z.n };
  for (const k of POOL) used[k] = z[k].subarray(0, z.n);
  const body = encode({ ...s, zombies: used });
  const out = new Uint8Array(HEAD + body.length + TAIL);
  const view = new DataView(out.buffer);
  out.set(MAGIC);
  view.setUint16(MAGIC.length, s.version, true);
  out.set(body, HEAD);
  view.setUint32(HEAD + body.length, crc32(out.subarray(0, HEAD + body.length)), true);
  return out;
}

export type Unpacked = GameState | 'damaged' | 'newer';

/** Never throws, whatever the bytes are. */
export function unpack(bytes: Uint8Array): Unpacked {
  const end = bytes.length - TAIL;
  if (end <= HEAD || MAGIC.some((m, i) => i < 3 && bytes[i] !== m)) return 'damaged';
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(end, true) !== crc32(bytes.subarray(0, end))) return 'damaged';
  if (bytes[3] > MAGIC[3] || view.getUint16(MAGIC.length, true) > SAVE_VERSION) return 'newer';
  try {
    return validate(migrate(decode(bytes.subarray(HEAD, end))));
  } catch {
    return 'damaged';
  }
}
