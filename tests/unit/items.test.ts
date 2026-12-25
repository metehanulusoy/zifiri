import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAG, ITEMS, type ItemId } from '../../src/data/items.ts';
import { CONTAINERS } from '../../src/data/loot-def.ts';
import { LIGHTS, NEEDS } from '../../src/data/player.ts';
import { RECIPES, TRUCK_UPGRADES } from '../../src/data/recipes.ts';
import { STRUCTURES } from '../../src/data/structures.ts';
import { THROWN } from '../../src/data/weapons.ts';
import { en } from '../../src/i18n/en.ts';
import { tr } from '../../src/i18n/tr.ts';
import { things } from '../../src/i18n/tr/things.ts';
import { countIn, makeStack } from '../../src/sim/bag.ts';
import { Cause, Ev } from '../../src/sim/bus.ts';
import { ITEM_IDS } from '../../src/sim/economy/ids.ts';
import { LARDERS } from '../../src/sim/economy/larder.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import { Btn, type Command, type InputFrame } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { items } from '../../src/sim/items.ts';
import { needs } from '../../src/sim/needs.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Stack } from '../../src/sim/state.ts';
import { TILE } from '../../src/world/grid.ts';
import { run, testSim } from '../helpers.ts';

const LIST = [interact, items];

/** A player with these things in the bag, from the first place behind the quick slots on. */
function game(...stacks: (Stack | null)[]): Sim {
  const sim = testSim({}, LIST);
  stacks.forEach((stack, k) => (sim.s.player.slots[BAG.hot + k] = stack));
  return sim;
}
const go = (sim: Sim, seconds: number, input: Partial<InputFrame> = {}): void =>
  run(sim, Math.round(seconds * 60), input, LIST);
const give = (sim: Sim, ...cmds: Command[]): void => run(sim, 1, { cmds }, LIST);
const has = (sim: Sim, id: ItemId): number => countIn(sim.s.player.slots, id);
const said = (sim: Sim): string[] => sim.s.news.map(n => n.key);
const A = BAG.hot;

describe('using things', () => {
  it('takes time, then feeds, waters, warms and wakes', () => {
    const sim = game(makeStack('food', 2), makeStack('water'), makeStack('tea'), makeStack('meal'));
    const { player: p } = sim.s;
    Object.assign(p, { food: 20, water: 20, sleep: 50, wet: 80 });
    give(sim, { type: 'use', i: A });
    expect(p.mode).toBe('act');
    go(sim, ITEMS.food.use - 0.2);
    expect(p.food).toBe(20);
    expect(has(sim, 'food')).toBe(2);
    go(sim, 0.3);
    expect(p.mode).toBe('free');
    expect(p.food).toBe(55);
    expect(has(sim, 'food')).toBe(1);

    give(sim, { type: 'use', i: A + 1 });
    go(sim, 1.2);
    expect(p.water).toBe(70);
    give(sim, { type: 'use', i: A + 2 });
    go(sim, 1.6);
    expect(p.sleep).toBe(62);
    expect(p.water).toBe(95);
    expect(p.wet).toBe(35);
    p.food = 10;
    give(sim, { type: 'use', i: A + 3 });
    go(sim, 1.8);
    expect(p.food).toBe(70);
    expect(p.wet).toBe(5);
    expect(p.slots.slice(A).filter(q => q)).toHaveLength(1);
  });

  it('heals and stops the bleeding', () => {
    const sim = game(makeStack('bandage', 2), makeStack('medkit'));
    const { player: p } = sim.s;
    p.hp = 20;
    p.bleed = 25;
    give(sim, { type: 'use', i: A });
    go(sim, 1.8);
    expect(p.hp).toBe(45);
    expect(p.bleed).toBe(0);
    give(sim, { type: 'use', i: A + 1 });
    go(sim, 3.2);
    expect(p.hp).toBe(100);
    // Nothing to heal: the bandage stays in the bag.
    give(sim, { type: 'use', i: A });
    expect(p.mode).toBe('free');
    expect(said(sim)).toContain('why.healthy');
    expect(has(sim, 'bandage')).toBe(1);
  });

  it('brings the fever down', () => {
    const sim = game(makeStack('antibiotic', 2));
    const { player: p } = sim.s;
    p.infection = 55;
    give(sim, { type: 'use', i: A });
    go(sim, 1.4);
    expect(p.infection).toBe(55 - NEEDS.antibiotic);
    p.infection = 0;
    give(sim, { type: 'use', i: A });
    expect(said(sim)).toContain('why.noFever');
    expect(has(sim, 'antibiotic')).toBe(1);
  });

  it('is broken off by a blow, but not by hunger or a bleeding wound', () => {
    const sim = game(makeStack('bandage'));
    const { player: p } = sim.s;
    p.hp = 50;
    give(sim, { type: 'use', i: A });
    go(sim, 0.5);
    hurtPlayer(sim, 5, Cause.Zombie, 0, 0);
    go(sim, 2);
    // Nor does it cost anything to change one's mind.
    give(sim, { type: 'use', i: A });
    go(sim, 0.5);
    give(sim, { type: 'cancel' });
    go(sim, 2);
    expect(p).toMatchObject({ hp: 45, mode: 'free' });
    expect(has(sim, 'bandage')).toBe(1);

    p.bleed = 20;
    give(sim, { type: 'use', i: A });
    for (let k = 0; k < 4; k++) {
      go(sim, 0.4);
      if (p.mode === 'act') hurtPlayer(sim, 1, Cause.Bleeding);
    }
    go(sim, 0.4);
    expect(p.bleed).toBe(0);
    expect(p.hp).toBeGreaterThan(60);
    expect(has(sim, 'bandage')).toBe(0);
  });

  it('recharges the flashlight and gives a skill choice for a book', () => {
    const sim = game(makeStack('flashcell', 2), makeStack('book'));
    const { player: p } = sim.s;
    give(sim, { type: 'use', i: A });
    expect(said(sim)).toContain('why.charged');
    p.light.charge = 3;
    give(sim, { type: 'use', i: A });
    go(sim, 1);
    expect(p.light.charge).toBe(LIGHTS.flashlight.life);
    expect(has(sim, 'flashcell')).toBe(1);
    give(sim, { type: 'use', i: A + 1 });
    go(sim, 2.2);
    expect(p.picks).toBe(1);
    expect(p.stats['books']).toBe(1);
    expect(has(sim, 'book')).toBe(0);
  });

  it('explains what cannot be used from the bag', () => {
    const sim = game(makeStack('wood'), makeStack('ammo9', 5), makeStack('fuse'));
    for (const i of [A, A + 1, A + 2]) give(sim, { type: 'use', i });
    expect(said(sim)).toEqual(['why.use.material', 'why.use.ammo', 'why.use.fuse']);
  });
});

describe('light in the hand', () => {
  const FIRE = [interact, items, needs];
  const burn = (sim: Sim, seconds: number): void => run(sim, Math.round(seconds * 60), {}, FIRE);

  it('burns a torch for five minutes and takes it away', () => {
    const sim = testSim({}, FIRE);
    const { player: p } = sim.s;
    p.slots[A] = makeStack('torch', 2);
    run(sim, 1, { cmds: [{ type: 'use', i: A }] }, FIRE);
    expect(p.torch).toBeGreaterThan(299);
    burn(sim, 298);
    expect(p.torch).toBeGreaterThan(0);
    expect(has(sim, 'torch')).toBe(2);
    burn(sim, 3);
    expect(p.torch).toBe(0);
    expect(has(sim, 'torch')).toBe(1);
    expect(said(sim)).toContain('say.torchOut');
  });

  it('burns twice as fast in the rain and keeps the rest when it is put out', () => {
    const sim = testSim({}, FIRE);
    const { player: p, sky } = sim.s;
    sky.now = sky.next = 'rain';
    p.slots[A] = makeStack('torch');
    run(sim, 1, { cmds: [{ type: 'use', i: A }] }, FIRE);
    burn(sim, 60);
    expect(p.torch).toBeGreaterThan(175);
    expect(p.torch).toBeLessThan(185);
    const rest = p.torch;
    run(sim, 1, { cmds: [{ type: 'use', i: A }] }, FIRE);
    expect(p.torch).toBe(0);
    burn(sim, 30);
    expect(p.slots[A]?.left).toBeCloseTo(rest, 0);
    run(sim, 1, { cmds: [{ type: 'use', i: A }] }, FIRE);
    expect(p.torch).toBeCloseTo(rest, 0);
  });

  it('goes out when the burning torch is given away', () => {
    const sim = game(makeStack('torch'));
    give(sim, { type: 'use', i: A });
    expect(sim.s.player.torch).toBeGreaterThan(0);
    give(sim, { type: 'drop', i: A });
    expect(sim.s.player.torch).toBe(0);
    expect(sim.s.drops[0].stack.left).toBeGreaterThan(290);
  });

  it('sets candles, flares and clocks on the ground in front', () => {
    const sim = game(makeStack('candle', 2), makeStack('flare'), makeStack('clock'));
    for (const i of [A, A + 1, A + 2]) give(sim, { type: 'use', i });
    expect(sim.s.patches.map(q => [q.kind, q.total])).toEqual([
      ['candle', LIGHTS.candle.life],
      ['flare', THROWN.flare.time],
      ['clock', THROWN.clock.time],
    ]);
    expect(has(sim, 'candle')).toBe(1);
    expect(has(sim, 'flare') + has(sim, 'clock')).toBe(0);
  });
});

describe('clothes and bags', () => {
  it('changes the coat and grows the bag, never back to a smaller one', () => {
    const sim = game(
      makeStack('coat'),
      makeStack('vest'),
      makeStack('bag28'),
      makeStack('bag36'),
      makeStack('bag28'),
    );
    const { player: p } = sim.s;
    give(sim, { type: 'use', i: A });
    expect(p.gear).toBe('coat');
    give(sim, { type: 'use', i: A + 1 });
    expect(p.gear).toBe('vest');
    expect(has(sim, 'coat')).toBe(1);
    give(sim, { type: 'use', i: A + 2 });
    expect(p.slots).toHaveLength(BAG.hot + 28);
    give(sim, { type: 'use', i: A + 3 });
    expect(p.bag).toBe('bag36');
    expect(p.slots).toHaveLength(BAG.hot + 36);
    const spare = p.slots.findIndex(q => q?.id === 'bag28');
    give(sim, { type: 'use', i: spare });
    expect(p.bag).toBe('bag36');
    expect(said(sim)).toContain('why.bagSmaller');
  });
});

describe('the bag', () => {
  it('has twenty places and full stacks, no more', () => {
    const sim = game();
    const { player: p } = sim.s;
    expect(p.slots).toHaveLength(BAG.hot + BAG.sizes[0]);
    sim.s.drops.push({ x: p.x + 5, y: p.y, stack: { id: 'wood', n: 400 }, t: 0 });
    go(sim, 0.2);
    // Material fills the bag first and then the free quick slots; the crowbar keeps its own.
    expect(has(sim, 'wood')).toBe(25 * ITEMS.wood.stack);
    expect(p.slots.every(q => q && q.n <= ITEMS[q.id].stack)).toBe(true);
    expect(sim.s.drops[0].stack.n).toBe(150);
  });

  it('takes ammunition and material in passing, other things by hand', () => {
    const sim = game();
    const { s } = sim;
    const { player: p } = s;
    for (const [k, id] of (['ammo9', 'medkit', 'wood'] as const).entries())
      s.drops.push({ x: p.x + 4 * k, y: p.y + 2, stack: makeStack(id, ITEMS[id].stack), t: 0 });
    go(sim, 0.2);
    expect([has(sim, 'ammo9'), has(sim, 'wood'), has(sim, 'medkit')]).toEqual([60, 10, 0]);
    const { bus } = sim;
    const news = [...Array(bus.n).keys()].filter(e => bus.type[e] === Ev.Pickup);
    expect(news.map(e => [ITEM_IDS[bus.a(e)], bus.b(e)])).toEqual([
      ['ammo9', 60],
      ['wood', 10],
    ]);
    expect(p.focus).toMatchObject({ kind: 'drop', arg: '@item.medkit', hold: 0 });
    go(sim, 1 / 60, { buttons: Btn.Interact });
    expect(has(sim, 'medkit')).toBe(2);
    expect(s.drops).toHaveLength(0);
  });

  it('leaves what the player laid down until he has been away', () => {
    const sim = game(makeStack('wood', 10));
    const { player: p } = sim.s;
    give(sim, { type: 'drop', i: A, n: 4 });
    expect(has(sim, 'wood')).toBe(6);
    go(sim, 1);
    expect(has(sim, 'wood')).toBe(6);
    const { x } = p;
    p.x += 60;
    go(sim, 0.3);
    p.x = x;
    go(sim, 0.3);
    expect(has(sim, 'wood')).toBe(10);
  });

  it('does not pull things through a wall', () => {
    const sim = game();
    const { player: p, drops } = sim.s;
    p.x = 104.5 * TILE;
    p.y = 106 * TILE + 7;
    drops.push({ x: p.x, y: 106 * TILE - 5, stack: makeStack('wood', 3), t: 0 });
    go(sim, 0.3);
    expect(has(sim, 'wood')).toBe(0);
    expect(p.focus).toBeNull();
  });

  it('moves, splits, joins and swaps stacks', () => {
    const sim = game(makeStack('wood', 8), makeStack('wood', 5), makeStack('metal', 3));
    const { slots } = sim.s.player;
    const move = (i: number, j: number, n?: number): void =>
      give(sim, { type: 'move', from: 'bag', i, to: 'bag', j, ...(n ? { n } : {}) });
    move(A + 1, A);
    expect([slots[A]?.n, slots[A + 1]?.n]).toEqual([10, 3]);
    move(A, A + 5, 4);
    expect([slots[A]?.n, slots[A + 5]?.n]).toEqual([6, 4]);
    move(A, A + 2);
    expect([slots[A]?.id, slots[A + 2]?.id]).toEqual(['metal', 'wood']);
    move(A, 3);
    expect(slots[A]).toBeNull();
    expect(slots[3]?.id).toBe('metal');
    move(A, 99);
    move(-1, 2);
    expect(has(sim, 'wood')).toBe(13);
  });

  it('sorts and joins what lies apart, but leaves the quick slots', () => {
    const sim = game(
      makeStack('wood', 4),
      makeStack('bandage', 1),
      null,
      makeStack('wood', 9),
      makeStack('pistol'),
    );
    const { slots } = sim.s.player;
    give(sim, { type: 'sort', place: 'bag' });
    expect(slots.slice(A, A + 5).map(q => q && [q.id, q.n])).toEqual([
      ['pistol', 1],
      ['bandage', 1],
      ['wood', 10],
      ['wood', 3],
      null,
    ]);
    expect(slots[0]?.id).toBe('crowbar');
  });

  it('chooses quick slots and steps over empty ones', () => {
    const sim = game();
    const { player: p } = sim.s;
    p.slots[3] = makeStack('axe');
    p.reload = 1;
    give(sim, { type: 'cycle', by: 1 });
    expect(p).toMatchObject({ hot: 3, reload: 0 });
    give(sim, { type: 'cycle', by: 1 });
    expect(p.hot).toBe(0);
    give(sim, { type: 'cycle', by: -1 });
    expect(p.hot).toBe(3);
    give(sim, { type: 'slot', i: 5 });
    expect(p.hot).toBe(5);
    give(sim, { type: 'slot', i: 6 });
    expect(p.hot).toBe(5);
  });
});

describe('texts', () => {
  const src = new URL('../../src/sim/', import.meta.url);
  const files = ['items', 'loot', 'craft', 'build', 'power', 'home'].map(f => f + '.ts');
  for (const f of readdirSync(new URL('economy/', src))) files.push('economy/' + f);
  const code = files.map(f => readFileSync(new URL(f, src), 'utf8')).join('\n');

  /** Every key these systems can ask for: written out in the code, or put together from a list. */
  const wanted = new Set([
    ...[...code.matchAll(/'((?:say|why|do|home)\.[\w.]+)'/g)].map(m => m[1]),
    ...Object.keys(ITEMS).flatMap(id => [`item.${id}`, `item.${id}.d`]),
    ...Object.keys(STRUCTURES).flatMap(kind => [`build.${kind}`, `build.${kind}.d`]),
    ...CONTAINERS.flatMap(kind => [`box.${kind}`, `do.search.${kind}`]),
    ...Object.keys(TRUCK_UPGRADES).map(part => `say.truck.${part}`),
    ...RECIPES.flatMap(r => (r.from ? [`why.need.${r.from}`] : [])),
    ...Object.entries(LARDERS).flatMap(([kind, n]) => Array.from({ length: n! }, (_, k) => `food.${kind}.${k}`)),
    ...['why.bench1', 'why.bench2', 'why.bench3', 'say.out.campfire', 'say.out.torchStand'],
    ...['why.use.material', 'why.use.ammo', 'build.turret.blind'],
    ...['build.shuts.window', 'build.shuts.door', 'build.shuts.gap', 'build.shuts.half', 'build.shuts.none'],
    ...ITEM_IDS.filter(id => ITEMS[id].group === 'quest' && ITEMS[id].use === 0).map(id => `why.use.${id}`),
  ]);

  it('exist in both languages, and none is left over', () => {
    expect([...wanted].filter(key => !(key in tr) || !(key in en))).toEqual([]);
    expect(Object.keys(things).filter(key => !wanted.has(key))).toEqual([]);
  });

  it('are short, have the same blanks and no dashes for pauses', () => {
    const blanks = (text: string): string =>
      [...text.matchAll(/\{\w+\}/g)]
        .map(m => m[0])
        .sort()
        .join();
    for (const [key, text] of Object.entries(things) as [keyof typeof things, string][]) {
      const other = (en as Record<string, string>)[key];
      expect(blanks(other), key).toBe(blanks(text));
      for (const q of [text, other]) {
        expect(q, key).not.toMatch(/[–—]| - |\s$|^\s|\.\.\./);
        expect(q.length, `${key}: ${q}`).toBeLessThanOrEqual(
          /^(item|build)\.\w+$|^do\.|^box\./.test(key) ? 34 : 74,
        );
      }
    }
  });
});
