import { describe, expect, it } from 'vitest';
import { CodecError, crc32, decode, encode, fromText, toText } from '../../src/core/codec.ts';
import { Rng } from '../../src/core/rng.ts';
import { migrate, pack, unpack, validate } from '../../src/core/save.ts';
import { openSim, sealState } from '../../src/sim/create.ts';
import { step, SYSTEMS } from '../../src/sim/index.ts';
import { Btn, idleInput } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { MAX_ZOMBIES, SAVE_VERSION, type GameState } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { TILE, TOWN_PLAN } from '../../src/world/grid.ts';
import { HOUSE, order, place, run, testSim, testWorld } from '../helpers.ts';

type Loose = Record<string, unknown>;

/** Any value a state could be made of, nested up to a few levels. */
function anything(rng: Rng, depth = 0): unknown {
  const kinds = depth > 3 ? 12 : 18;
  switch (rng.int(kinds)) {
    case 0:
      return null;
    case 1:
      return undefined;
    case 2:
      return rng.chance(0.5);
    case 3:
      return rng.int(200);
    case 4:
      return rng.next() - 2 ** 31;
    case 5:
      return Math.fround(rng.range(-5000, 5000));
    case 6:
      return rng.range(-1, 1);
    case 7:
      return rng.pick([-0, 0, NaN, Infinity, -Infinity, 2 ** 40, -(2 ** 53), 5e-324]);
    case 8:
      return rng.pick(['', 'wood', 'say.truckFlat', 'Şimşek çaktı, ığdır', 'a'.repeat(500), '\u0000']);
    case 9:
      return new Uint8Array(rng.int(40)).map(() => rng.int(256));
    case 10:
      return Float32Array.from({ length: rng.int(9) }, () => rng.pick([-0, NaN, 1.5, rng.range(-9, 9)]));
    case 11:
      return Int32Array.from({ length: rng.int(9) }, () => rng.next() | 0);
    case 12:
    case 13:
      return Array.from({ length: rng.int(6) }, () => anything(rng, depth + 1));
    case 14:
      return new Map(Array.from({ length: rng.int(6) }, (_, i) => [i * 7 - 3, anything(rng, depth + 1)]));
    default:
      return Object.fromEntries(
        Array.from({ length: rng.int(7) }, (_, i) => [
          rng.pick(['x', 'y', 'hp', 'id']) + i,
          anything(rng, depth + 1),
        ]),
      );
  }
}

describe('codec', () => {
  it('brings everything back exactly, bit by bit', () => {
    const rng = new Rng(7, 'codec');
    for (let i = 0; i < 400; i++) {
      const v = [anything(rng), anything(rng)];
      expect(decode(encode(v))).toStrictEqual(v);
    }
  });

  it('keeps the kind of every list of numbers and the odd numbers in it', () => {
    const v = [
      new Uint8Array(3),
      new Int8Array([-1]),
      new Uint16Array([65535]),
      new Int16Array([-9]),
      new Uint32Array(1),
    ];
    const back = decode(encode([...v, new Float64Array([Math.PI]), new Float32Array([-0, NaN, 1.5])])) as unknown[];
    expect(back.map(a => (a as object).constructor.name)).toEqual([
      'Uint8Array',
      'Int8Array',
      'Uint16Array',
      'Int16Array',
      'Uint32Array',
      'Float64Array',
      'Float32Array',
    ]);
    const odd = back[6] as Float32Array;
    expect([Object.is(odd[0], -0), Number.isNaN(odd[1]), odd[2]]).toEqual([true, true, 1.5]);
    expect((back[5] as Float64Array)[0]).toBe(Math.PI);
  });

  it('answers broken bytes with an error of its own and nothing else', () => {
    const good = encode({ list: [1, -70000, 1.25, 'wood'], map: new Map([[4, { x: new Float32Array(9) }]]) });
    const rng = new Rng(3, 'broken');
    for (let cut = 0; cut < good.length; cut++) expect(() => decode(good.subarray(0, cut))).toThrow(CodecError);
    for (let i = 0; i < 3000; i++) {
      const bytes = i % 2 ? good.slice() : new Uint8Array(60).map(() => rng.int(256));
      for (let k = 0; k < 3; k++) bytes[rng.int(bytes.length)] = rng.int(256);
      try {
        decode(bytes);
      } catch (e) {
        expect(e).toBeInstanceOf(CodecError);
      }
    }
  });

  it('refuses names that reach into the language', () => {
    const v = JSON.parse('{"__proto__": 1}') as unknown;
    expect(() => decode(encode(v))).toThrow(CodecError);
    expect(({} as Loose).polluted).toBeUndefined();
  });

  it('turns bytes into text and back', () => {
    const bytes = new Uint8Array(70_000).map((_, i) => (i * 7) & 255);
    expect(fromText(toText(bytes))).toEqual(bytes);
    expect(fromText('not base64!')).toBeNull();
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
});

/** A game with a bit of everything in it: a base, people, a fight in the dark, things on the ground. */
function played(): Sim {
  const sim = testSim({ day: 4 });
  const { s } = sim;
  s.t = NIGHT_START - 60;
  place(sim, 'chest', HOUSE.x + 2, HOUSE.y + 2, 0, {
    store: [{ id: 'wood', n: 7 }, null, { id: 'pistol', n: 1, q: 0.4, mag: 3 }],
  });
  place(sim, 'generator', HOUSE.x + 5, HOUSE.y + 2, 0, { fuel: 3.5 });
  place(sim, 'projector', HOUSE.x + 3, HOUSE.y + 8);
  order(sim, { type: 'debug', what: 'zombies', n: 6 });
  const rng = new Rng(5, 'hands');
  for (let i = 0; i < 40; i++)
    run(sim, 30, {
      ax: rng.int(400) - 200,
      ay: rng.int(400) - 200,
      mx: rng.int(3) - 1,
      my: rng.int(3) - 1,
      buttons: rng.pick([0, Btn.Fire, Btn.Interact]),
    });
  sealState(sim);
  return sim;
}

const PLAYED = played();

/** A fresh copy of the played state that a test may damage. */
const loose = (): GameState & Loose => unpack(pack(PLAYED.s)) as GameState & Loose;

describe('saved game', () => {
  it('comes back the same, whatever has happened in it', () => {
    const { s } = PLAYED;
    const back = unpack(pack(s)) as GameState;
    const { zombies: before, ...rest } = s;
    const { zombies: after, ...restBack } = back;
    expect(restBack).toStrictEqual(rest);
    expect(after.n).toBe(before.n);
    expect(after.x).toHaveLength(MAX_ZOMBIES);
    expect(after.x.subarray(0, after.n)).toEqual(before.x.subarray(0, before.n));
    expect(after.goal).toBeInstanceOf(Int32Array);
    expect(pack(back)).toEqual(pack(s));
  });

  it('stays small', () => {
    expect(pack(PLAYED.s).length).toBeLessThan(60_000);
  });

  it('can be read again when it was made in the middle of building', () => {
    const sim = testSim();
    sim.s.player.slots[8] = { id: 'wood', n: 20 };
    sim.s.player.slots[9] = { id: 'metal', n: 5 };
    const at = { x: Math.floor(sim.s.player.x / TILE) + 1, y: Math.floor(sim.s.player.y / TILE) };
    order(sim, { type: 'build', kind: 'chest', ...at, rot: 0 });
    run(sim, 5);
    expect(sim.s.player.action?.kind).toBe('build');
    expect(unpack(pack(sealState(sim)))).toHaveProperty('player.action.id', sim.s.player.action!.id);
  });

  it('goes on after loading', () => {
    const sim = openSim(loose(), testWorld(), SYSTEMS, false);
    const { tick } = sim.s;
    run(sim, 120, { buttons: Btn.Fire });
    expect(sim.s.tick).toBe(tick + 120);
  });

  it('is refused when a single byte has changed or the end is missing', () => {
    const bytes = pack(PLAYED.s);
    for (let i = 0; i < bytes.length; i += 97) {
      const bad = bytes.slice();
      bad[i] ^= 1 << (i & 7);
      expect(unpack(bad)).toBe('damaged');
    }
    expect(unpack(bytes.subarray(0, bytes.length - 1))).toBe('damaged');
    expect(unpack(new Uint8Array(0))).toBe('damaged');
    expect(unpack(new TextEncoder().encode('{"hello":"I am not a saved game"}'))).toBe('damaged');
  });

  it('says so when it comes from a newer game', () => {
    const s = loose();
    s.version = SAVE_VERSION + 1;
    expect(unpack(pack(s))).toBe('newer');
  });

  it('lifts a game of version 0', () => {
    const s = loose();
    const old = { ...s, version: 0 } as Loose;
    const without = (v: object, ...keys: string[]): Loose =>
      Object.fromEntries(Object.entries(v).filter(([k]) => !keys.includes(k)));
    old.player = without(s.player, 'aimed', 'want');
    old.base = without(s.base, 'resting');
    old.night = without(s.night, 'calm');
    expect(() => validate(old)).toThrow();

    const lifted = unpack(pack(old as unknown as GameState)) as GameState;
    expect(lifted.version).toBe(SAVE_VERSION);
    expect(lifted.player.aimed).toBe(s.player.angle);
    expect(lifted.player.want).toBe(0);
    expect(lifted.base.resting).toEqual([]);
    expect(lifted.night.calm).toBe(false);
    expect(lifted.player.slots).toEqual(s.player.slots);
  });

  it('lifts a game of version 1 and leaves it in its own town', () => {
    const s = loose();
    const old = { ...s, version: 1 } as Loose;
    const without = (v: object, ...keys: string[]): Loose =>
      Object.fromEntries(Object.entries(v).filter(([k]) => !keys.includes(k)));
    const bare = { ...without(old, 'town', 'harm'), night: without(s.night, 'trail') };
    expect(() => validate(bare)).toThrow();

    const lifted = unpack(pack(bare as unknown as GameState)) as GameState;
    expect(lifted).toMatchObject({ version: SAVE_VERSION, town: 1, harm: 1 });
    expect(lifted.night.trail).toEqual({ x: s.player.x, y: s.player.y });
    expect(s.town).toBe(TOWN_PLAN);
  });

  it('knows the way up from every version there ever was', () => {
    for (let version = 0; version < SAVE_VERSION; version++)
      expect((migrate({ ...loose(), version }) as GameState).version).toBe(SAVE_VERSION);
  });
});

const HOSTILE: Record<string, (s: GameState & Loose) => void> = {
  'a missing part': s => delete (s as Loose).player,
  'a number that is none': s => (s.player.x = NaN),
  'a day without end': s => (s.day = Infinity),
  'health as text': s => ((s.player as unknown as Loose).hp = '100'),
  'an unknown thing in the bag': s => (s.player.slots[2] = { id: 'crown' as 'wood', n: 1 }),
  'half a thing': s => (s.player.slots[2] = { id: 'wood', n: 1.5 }),
  'a bag without quick slots': s => (s.player.slots = []),
  'markup in a message': s => s.news.push({ key: '<img src=x onerror=alert(1)>', args: {}, day: 1, t: 0 }),
  'markup in a value': s => s.news.push({ key: 'say.x', args: { name: '"><script>' }, day: 1, t: 0 }),
  'a happening every object answers to': s =>
    s.story.events.push({ kind: 'toString', at: 0, state: 0, x: 0, y: 0, n: 0 }),
  'a flag called constructor': s => (s.story.flags = { ['constructor']: 1 }),
  'a vehicle that is not there': s => (s.player.vehicle = 40),
  'somebody to carry who is not there': s => (s.player.carrying = 9),
  'a structure off the map': s => (s.structures[0]!.x = 256),
  'a wall with less than nothing': s => (s.structures[0]!.hp = -5),
  'a structure under a wrong number': s => (s.structures[0]!.id = 7),
  'more zombies than there is room for': s => (s.zombies.n = MAX_ZOMBIES + 1),
  'a zombie of an unknown kind': s => (s.zombies.kind[0] = 200),
  'a zombie nowhere': s => (s.zombies.x[0] = NaN),
  'zombies in the wrong kind of list': s => ((s.zombies as unknown as Loose).hp = new Int32Array(MAX_ZOMBIES)),
  'a queue without a wave': s => (s.night = { ...s.night, warned: 0, queue: [1, 2] }),
  'a broken generator of numbers': s => (s.rng.ai = [1, 2]),
  'too many people': s => (s.people = new Array(300).fill(s.people[0])),
  'an edit outside the world': s => s.edits.set(2 ** 30, 1),
};

describe('validate', () => {
  it('accepts what the game itself has written', () => {
    expect(validate(PLAYED.s).tick).toBe(PLAYED.s.tick);
  });

  it.each(Object.keys(HOSTILE))('refuses %s', name => {
    const s = loose();
    HOSTILE[name](s);
    expect(() => validate(s)).toThrow();
    expect(unpack(pack(s))).toBe('damaged');
  });

  it('leaves out what it does not know', () => {
    const s = loose();
    s.surprise = { run: 'me' };
    expect(validate(s)).not.toHaveProperty('surprise');
  });

  it('lets nothing pass that stops the game', () => {
    const rng = new Rng(11, 'bent');
    const odd = [-1, 0, 1, 3, 12, 255, 639, 999, 65535, -65536, 1e5, -1e5, 1e6, 0.5];
    let passed = 0;
    for (let k = 0; k < 160; k++) {
      const s = loose();
      bend(s, rng, odd);
      let good: GameState;
      try {
        good = validate(s);
      } catch {
        continue;
      }
      passed++;
      const sim = openSim(good, testWorld(), SYSTEMS, false);
      for (let i = 0; i < 24; i++) {
        sim.input = { ...idleInput(), ax: 9 - i, ay: 60, mx: 1, buttons: i % 8 < 4 ? Btn.Fire : Btn.Interact };
        step(sim);
      }
    }
    expect(passed).toBeGreaterThan(40);
  });
});

/** Walks down to a random number somewhere in the state and puts another one there. */
function bend(root: unknown, rng: Rng, odd: readonly number[]): void {
  let at = root as Loose;
  for (let deep = 0; deep < 8; deep++) {
    const keys = Object.keys(at).filter(
      k => typeof at[k] === 'number' || (typeof at[k] === 'object' && at[k] !== null),
    );
    if (keys.length === 0) return;
    const k = rng.pick(keys);
    if (typeof at[k] === 'number') {
      at[k] = rng.pick(odd);
      return;
    }
    at = at[k] as Loose;
  }
}
