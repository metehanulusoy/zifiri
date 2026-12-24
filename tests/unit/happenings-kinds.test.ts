import { describe, expect, it } from 'vitest';
import { AID, CALL, FIRE, HELICOPTER, SAFE, STRANGER, TRADER, WARES, WORTH } from '../../src/data/happenings.ts';
import { ITEMS } from '../../src/data/items.ts';
import { MAP, TILE } from '../../src/world/grid.ts';
import { countIn, makeStack } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { createState } from '../../src/sim/create.ts';
import { fields } from '../../src/sim/fields.ts';
import { happenings } from '../../src/sim/happenings.ts';
import { dice, entry, Stage, type Entry } from '../../src/sim/happenings/plan.ts';
import { safeCode } from '../../src/sim/happenings/safe.ts';
import { collectShows, flicker } from '../../src/sim/happenings/show.ts';
import { traderNow, tradeOffers, worth } from '../../src/sim/happenings/trader.ts';
import { population } from '../../src/sim/population.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { fogAmount, sky } from '../../src/sim/sky.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import {
  dayOf,
  DUSK,
  GROUPS,
  HANDS,
  inTown,
  items,
  news,
  only,
  play,
  power,
  put,
  reach,
  SECOND,
  skipTo,
  SMALL,
  spotIn,
  tell,
  until,
  use,
} from './story-kit.ts';

describe('from the sky', () => {
  it('the helicopter is told a day before and makes at most 45 of them walk', () => {
    const eve = inTown(SMALL, { day: 6 }, s => {
      only(s, 6);
      only(s, 7, 'helicopter');
    });
    skipTo(eve, 40);
    play(eve, 10 * SECOND, SMALL);
    expect(news(eve)).toContain('event.helicopter.eve');

    const systems = [clock, fields, population, happenings];
    for (const seed of [1, 4]) {
      const { sim, e } = dayOf('helicopter', 7, systems, seed);
      const { zombies: z } = sim.s;
      const seen = until(sim, e, Stage.Acting, systems);
      expect(seen.filter(q => q.type === Ev.Helicopter).map(q => q.a)).toEqual([0, 1]);
      let n = 0;
      for (let i = 0; i < z.n; i++) if (z.alive[i] === 1 && (z.flags[i] & ZFlag.Migrating) !== 0) n++;
      expect(n).toBeGreaterThan(10);
      expect(n).toBeLessThanOrEqual(HELICOPTER.walkers);
      expect(
        collectShows(sim)
          .list.slice(0, collectShows(sim).n)
          .map(q => q.kind),
      ).toContain('helicopter');
      until(sim, e, Stage.Over, systems);
      expect(news(sim)).toContain('event.helicopter.over');
    }
  });

  it('a box of help lands with smoke, draws zombies and can be emptied once', () => {
    const { sim, e } = dayOf('aid', 6, GROUPS);
    const { s } = sim;
    until(sim, e, Stage.Acting, GROUPS);
    expect(Math.hypot(e.x - s.base.x, e.y - s.base.y)).toBeGreaterThan(500);
    expect(s.patches.some(q => q.kind === 'smoke' && q.x === e.x && q.y === e.y)).toBe(true);
    let coming = 0;
    for (let i = 0; i < s.zombies.n; i++)
      if (Math.hypot(s.zombies.tx[i] - e.x, s.zombies.ty[i] - e.y) < 60) coming++;
    expect(coming).toBeGreaterThanOrEqual(8);
    put(sim, e.x + 12, e.y);
    play(sim, 5, GROUPS);
    expect(s.player.focus?.kind).toBe('aid');
    use(sim, AID.hold, GROUPS);
    for (const [id, n] of AID.goods) expect(items(sim, id), id).toBe(n);
    use(sim, AID.hold, GROUPS);
    expect(items(sim, 'flare')).toBe(2);
  });
});

describe('pedlar', () => {
  const open = (): { sim: Sim; e: Entry } => {
    const { sim, e } = dayOf('trader', 4, HANDS);
    play(sim, 90 * SECOND, HANDS, {}, () => traderNow(sim)?.open === true);
    expect(traderNow(sim)?.open).toBe(true);
    return { sim, e };
  };

  it('comes at noon, waits near the base and goes again', () => {
    const { sim, e } = dayOf('trader', 4, HANDS);
    const { s } = sim;
    play(sim, 10, HANDS);
    expect(news(sim)).toContain('event.trader.warn');
    play(sim, 60 * SECOND, HANDS, {}, () => traderNow(sim) !== null);
    expect(Math.abs(s.t / SECOND - 193)).toBeLessThan(2);
    const far = traderNow(sim)!;
    expect(Math.hypot(far.x - e.x, far.y - e.y)).toBeGreaterThan(100);
    play(sim, 60 * SECOND, HANDS, {}, () => traderNow(sim)?.open === true);
    expect(Math.hypot(e.x - s.base.x, e.y - s.base.y)).toBeLessThan(TRADER.near);
    play(sim, 200 * SECOND, HANDS, {}, () => e.state === Stage.Over);
    expect(traderNow(sim)).toBeNull();
    expect(tradeOffers(s).every(o => o === null)).toBe(true);
    expect(s.t).toBeLessThan(DUSK);
  });

  it('trades fairly and never below the worth of his goods', () => {
    const { sim, e } = open();
    const { s } = sim;
    const { player: p } = s;
    const offers = tradeOffers(s);
    expect(offers.filter(Boolean)).toHaveLength(TRADER.offers);
    expect(new Set(offers.map(o => o!.stack.id)).size).toBe(TRADER.offers);
    put(sim, e.x + 14, e.y);
    play(sim, 5, HANDS);
    use(sim, 0.1, HANDS);
    expect(p.box?.kind).toBe('trade');

    const { stack, price } = offers[0]!;
    expect(price).toBeGreaterThan(worth(stack));
    p.slots.fill(null);
    p.slots[0] = makeStack('cloth', 1);
    tell(sim, { type: 'trade', give: [0], take: [0] }, HANDS);
    expect(news(sim)).toContain('event.trader.short');
    expect(countIn(p.slots, 'cloth')).toBe(1);
    expect(tradeOffers(s)[0]).not.toBeNull();

    p.slots[1] = makeStack('medkit', 1);
    p.slots[2] = makeStack('medkit', 1);
    p.slots[3] = makeStack('medkit', 1);
    p.slots[4] = makeStack('medkit', 1);
    // Naming a slot or a ware twice must not count twice.
    tell(sim, { type: 'trade', give: [1, 1, 2, 3, 4], take: [0, 0] }, HANDS);
    expect(tradeOffers(s)[0]).toBeNull();
    expect(p.slots.slice(1, 5).filter(q => q?.id === 'medkit')).toEqual([]);
    expect(items(sim, stack.id)).toBe(stack.n);
    expect(p.stats.trades).toBe(1);
  });

  it('knows a price for everything on his cart, and takes nothing that belongs to the story', () => {
    for (const { id, n } of WARES) {
      expect(ITEMS[id], id).toBeDefined();
      expect(WORTH[id], id).toBeGreaterThan(0);
      expect(n, id).toBeLessThanOrEqual(ITEMS[id].stack);
    }
    for (const id of ['sample1', 'sample2', 'sample3', 'cure', 'carBattery', 'tyre'] as const)
      expect(worth(makeStack(id))).toBe(0);
  });
});

describe('people on the road', () => {
  it('about three in ten wounded strangers hide a bite', () => {
    let bitten = 0;
    const n = 600;
    for (let seed = 1; seed <= n; seed++) {
      const s = createState({ seed, mode: 'story', difficulty: 'normal', day: 5 });
      if (dice(s, 'stranger', 1) < STRANGER.bite) bitten++;
    }
    expect(bitten / n).toBeGreaterThan(0.25);
    expect(bitten / n).toBeLessThan(0.35);
  });

  it('a stranger lies where he can be reached, and is gone when it grows dark', () => {
    for (const seed of [1, 2, 4]) {
      const { sim, e } = dayOf('stranger', 5, SMALL, seed);
      const { s } = sim;
      until(sim, e, Stage.Acting);
      const p = s.people[(e.n % 1024) - 1];
      expect(p.state).toBe('waiting');
      expect(p.hurt).toBe(true);
      expect([p.x, p.y]).toEqual([e.x, e.y]);
      put(sim, p.x + 30, p.y);
      play(sim, 20, SMALL);
      expect(news(sim).at(-1)).toBe(p.bite ? 'event.stranger.sick' : 'event.stranger.well');
      s.t = DUSK + 15 * SECOND;
      play(sim, 10 * SECOND, SMALL);
      expect(p.state).toBe('gone');
      expect(news(sim).at(-1)).toBe('event.stranger.gone');
    }
  });

  const seedWith = (trap: boolean): number => {
    for (let seed = 1; seed < 40; seed++) {
      const s = createState({ seed, mode: 'story', difficulty: 'normal', day: 5 });
      if (dice(s, 'call', 1) >= CALL.true === trap) return seed;
    }
    throw new Error('no such seed');
  };

  it('a true call leads to somebody inside a house with a candle', () => {
    const { sim, e } = dayOf('call', 5, SMALL, seedWith(false));
    const { s, world } = sim;
    until(sim, e, Stage.Acting);
    expect(world.building[Math.floor(e.y / TILE) * MAP + Math.floor(e.x / TILE)]).toBeGreaterThan(0);
    const p = s.people[(e.n % 1024) - 1];
    expect(p.state).toBe('waiting');
    expect(p.bite).toBe(0);
    expect(s.patches.some(q => q.kind === 'candle')).toBe(true);
    put(sim, p.x + 20, p.y);
    play(sim, 20, SMALL);
    expect(news(sim).at(-1)).toBe('event.call.someone');
  });

  it('a trap goes quiet first and sends its group only to somebody who came', () => {
    const { sim, e } = dayOf('call', 5, GROUPS, seedWith(true));
    const { s } = sim;
    until(sim, e, Stage.Acting, GROUPS);
    play(sim, 5 * SECOND, GROUPS);
    expect(s.zombies.n).toBe(0);
    expect(s.people).toEqual([]);
    put(sim, e.x + 20, e.y);
    const seen = play(sim, 20, GROUPS);
    expect(seen.some(q => q.type === Ev.Hush)).toBe(true);
    expect(news(sim).at(-1)).toBe('event.call.nobody');
    expect(s.zombies.n).toBeGreaterThanOrEqual(8);
    for (let i = 0; i < s.zombies.n; i++)
      expect(Math.hypot(s.zombies.x[i] - s.player.x, s.zombies.y[i] - s.player.y)).toBeGreaterThan(300);
  });
});

describe('bad nights', () => {
  it('the fuse trembles first and blows only under load', () => {
    const { sim, e } = dayOf('fuse', 5);
    const { s } = sim;
    until(sim, e, Stage.Told);
    expect(e.state).toBe(Stage.Over);
    expect(news(sim).some(k => k.startsWith('event.fuse'))).toBe(false);

    const second = dayOf('fuse', 5);
    power(second.sim);
    until(second.sim, second.e, Stage.Told);
    expect(flicker(second.sim.s)).toBe(1);
    expect(second.sim.s.base.fuse).toBe(false);
    until(second.sim, second.e, Stage.Over);
    expect(second.sim.s.base.fuse).toBe(true);
    expect(flicker(second.sim.s)).toBe(0);
    expect(s.base.fuse).toBe(false);
  });

  it('fog is seen coming and changes the weather', () => {
    const systems = [clock, sky, happenings];
    const { sim, e } = dayOf('fog', 5, systems);
    until(sim, e, Stage.Told, systems);
    expect(news(sim)).toContain('event.fog.warn');
    until(sim, e, Stage.Acting, systems);
    expect(sim.s.t).toBeGreaterThanOrEqual(450 * SECOND);
    play(sim, 45 * SECOND, systems);
    expect(fogAmount(sim.s)).toBeGreaterThan(0.9);
  });

  it('a burning quarter smokes first, burns far from the base and leaves it emptier', () => {
    const { sim, e } = dayOf('fire', 5);
    const { s, world } = sim;
    const id = world.region[Math.floor(e.y / TILE) * MAP + Math.floor(e.x / TILE)];
    if (id > 0) s.regions[id] = { ...s.regions[id], asleep: 20, awake: 10 };
    until(sim, e, Stage.Told);
    expect(s.patches.filter(q => q.kind === 'smoke').length).toBeGreaterThan(0);
    expect(s.patches.some(q => q.kind === 'fire')).toBe(false);
    until(sim, e, Stage.Acting);
    const flames = s.patches.filter(q => q.kind === 'fire');
    expect(flames.length).toBeGreaterThanOrEqual(FIRE.spots[0]);
    for (const f of flames)
      expect(Math.hypot(f.x - s.base.x, f.y - s.base.y)).toBeGreaterThan(FIRE.baseGap - FIRE.spread);
    until(sim, e, Stage.Over, SMALL, 260 * SECOND);
    expect(news(sim)).toContain('event.fire.after');
    if (id > 0) expect(s.regions[id].asleep + s.regions[id].awake).toBe(15);
  });

  it('after the birds went quiet a group comes a minute later', () => {
    const { sim, e } = dayOf('birds', 5, GROUPS);
    const { s } = sim;
    const seen = until(sim, e, Stage.Told, GROUPS);
    expect(seen.some(q => q.type === Ev.Birds)).toBe(true);
    expect(seen.some(q => q.type === Ev.Hush)).toBe(true);
    play(sim, 58 * SECOND, GROUPS);
    expect(s.zombies.n).toBe(0);
    play(sim, 3 * SECOND, GROUPS);
    expect(s.zombies.n).toBeGreaterThanOrEqual(8);
    expect(news(sim).at(-1)).toBe('event.birds.now');
  });
});

describe('safe', () => {
  const atSafe = (): Sim => {
    const sim = inTown(HANDS, { day: 2 }, s => only(s, 2));
    skipTo(sim, 60);
    reach(sim, 'safe', spotIn(sim.world, 'safe'), HANDS, 18);
    return sim;
  };

  it('asks for three digits and shows those that were read', () => {
    const sim = atSafe();
    const { s } = sim;
    s.story.notes.push(SAFE.notes[1]);
    use(sim, SAFE.hold, HANDS);
    const code = String(safeCode(s));
    expect(code).toMatch(/^[1-9]{3}$/);
    expect(s.dialog?.kind).toBe('safe');
    expect(s.dialog?.data).toEqual({ d0: -1, d1: Number(code[1]), d2: -1 });
  });

  it('rattles when the number is wrong and opens with the right one', () => {
    const sim = atSafe();
    const { s } = sim;
    use(sim, SAFE.hold, HANDS);
    const wrong = tell(sim, { type: 'answer', choice: safeCode(s) === 111 ? 112 : 111 }, HANDS);
    expect(wrong.some(q => q.type === Ev.Noise)).toBe(true);
    expect(s.story.flags.safe).toBeUndefined();
    use(sim, SAFE.hold, HANDS);
    tell(sim, { type: 'answer', choice: -1 }, HANDS);
    expect(s.dialog).toBeNull();
    use(sim, SAFE.hold, HANDS);
    tell(sim, { type: 'answer', choice: safeCode(s) }, HANDS);
    expect(s.story.flags.safe).toBe(1);
    expect(s.player.box?.kind).toBe('prop');
    const inside = s.boxes.get(s.player.box!.id)!.items;
    for (const [id, n] of SAFE.goods) expect(countIn(inside, id), id).toBe(n);
    s.player.box = null;
    play(sim, 5, HANDS);
    expect(s.player.focus?.kind).not.toBe('safe');
  });

  it('has a number of its own in every town', () => {
    const codes = new Set<number>();
    for (let seed = 1; seed <= 60; seed++)
      codes.add(safeCode(createState({ seed, mode: 'story', difficulty: 'normal' })));
    expect(codes.size).toBeGreaterThan(50);
  });
});

describe('stray dog', () => {
  const systems = HANDS;
  const met = (): { sim: Sim; e: Entry } => {
    const { sim, e } = dayOf('dog', 3, systems);
    until(sim, e, Stage.Acting, systems);
    return { sim, e };
  };

  it('wants food, then runs home and stays from then on', () => {
    const { sim, e } = met();
    const { s } = sim;
    s.player.slots.fill(null);
    put(sim, e.x + 16, e.y);
    play(sim, 5, systems);
    expect(s.player.focus?.label).toBe('event.do.feedNeed');
    s.player.slots[0] = makeStack('food', 2);
    play(sim, 5, systems);
    use(sim, 1, systems);
    expect(countIn(s.player.slots, 'food')).toBe(1);
    expect(s.story.flags.dog).toBe(1);
    expect(news(sim)).toContain('event.dog.joined');
    // The notebook must not go on asking for food.
    expect(e.state).toBe(Stage.Stays);
    play(sim, 60 * SECOND, systems);
    expect(Math.hypot(e.x - s.base.x, e.y - s.base.y)).toBeLessThan(60);
    skipTo(sim, 719.99);
    play(sim, 5, systems);
    expect(s.day).toBe(4);
    expect(entry(s, 'dog')).toBe(e);
    const shows = collectShows(sim);
    expect(shows.list.slice(0, shows.n)).toContainEqual(expect.objectContaining({ kind: 'dog', n: 1 }));
  });

  it('barks at a zombie within 200 pixels, not at one further off or asleep', () => {
    const bark = (d: number, state: number): number => {
      const { sim, e } = met();
      spawnZombie(sim, e.x + d, e.y, 'walker', state);
      return play(sim, 3 * SECOND, systems).filter(q => q.type === Ev.Bark).length;
    };
    expect(bark(180, ZState.Wander)).toBeGreaterThanOrEqual(2);
    expect(bark(230, ZState.Wander)).toBe(0);
    expect(bark(100, ZState.Sleep)).toBe(0);
  });
});
