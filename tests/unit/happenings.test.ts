import { describe, expect, it } from 'vitest';
import { BOARD, HAPPENING, HAPPENINGS, INCOME, type Happening } from '../../src/data/happenings.ts';
import { REGION_KEYS } from '../../src/data/regions.ts';
import { MAP, TILE } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';
import { Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { openSim, sealState } from '../../src/sim/create.ts';
import { fields } from '../../src/sim/fields.ts';
import { happenings } from '../../src/sim/happenings.ts';
import { highestDanger, jobsOf, propOf, reward } from '../../src/sim/happenings/board.ts';
import { calendarOf, ensureCalendar, hourOf, Stage, type Entry } from '../../src/sim/happenings/plan.ts';
import { HERD } from '../../src/sim/happenings/horde.ts';
import { tradeOffers } from '../../src/sim/happenings/trader.ts';
import { containerOf } from '../../src/sim/loot.ts';
import { ZFlag, ZState, type GameState } from '../../src/sim/state.ts';
import { isRed } from '../../src/sim/time.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { testSim } from '../helpers.ts';
import {
  dayOf,
  DUSK,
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
  until,
  use,
} from './story-kit.ts';

describe('calendar', () => {
  const DAYS = 30;
  const draw = (seed: number): { s: GameState; days: Happening[][] } => {
    const sim = testSim({ seed, mode: 'endless' }, SMALL);
    const days: Happening[][] = [[]];
    for (let d = 1; d <= DAYS; d++) {
      ensureCalendar(sim, d);
      days.push(calendarOf(sim.s, d));
    }
    return { s: sim.s, days };
  };
  const all = Array.from({ length: 80 }, (_, k) => draw(k + 1));

  it('brings one or two things a day and only a friendly one on the first', () => {
    for (const { days } of all)
      for (let d = 1; d <= DAYS; d++) {
        expect(days[d].length).toBeGreaterThanOrEqual(1);
        expect(days[d].length).toBeLessThanOrEqual(2);
        if (d === 1) expect(['dog', 'safe']).toContain(days[1].join());
      }
  });

  it('never puts two big ones on the same day, and keeps the worst away from the hard nights', () => {
    for (const { days } of all)
      for (let d = 1; d <= DAYS; d++) {
        expect(days[d].filter(k => HAPPENING[k].big).length).toBeLessThanOrEqual(1);
        expect(new Set(days[d]).size).toBe(days[d].length);
        if (isRed(d)) expect(days[d].filter(k => HAPPENING[k].calmOnly)).toEqual([]);
      }
  });

  it('sends the helicopter once, between the sixth and the eighth day', () => {
    for (const { days } of all) {
      const first = [6, 7, 8].filter(d => days[d].includes('helicopter'));
      expect(first).toHaveLength(1);
      expect(
        days
          .slice(1, 11)
          .flat()
          .filter(k => k === 'helicopter'),
      ).toHaveLength(1);
    }
  });

  it('keeps every happening within its days and its number', () => {
    for (const { days } of all)
      for (const k of HAPPENINGS) {
        const at = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(d => days[d].includes(k));
        expect(at.length, k).toBeLessThanOrEqual(HAPPENING[k].most);
        for (const d of at) {
          expect(d, k).toBeGreaterThanOrEqual(HAPPENING[k].days[0]);
          expect(d, k).toBeLessThanOrEqual(HAPPENING[k].days[1]);
        }
      }
  });

  it('knows all twelve, and the pedlar comes in both halves of the story', () => {
    expect(HAPPENINGS).toHaveLength(12);
    const seen = new Set(all.flatMap(({ days }) => days.slice(1, 11).flat()));
    expect([...seen].sort()).toEqual([...HAPPENINGS].sort());
    for (const { days } of all) {
      const at = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(d => days[d].includes('trader'));
      expect(at).toHaveLength(2);
      expect([3, 4, 5]).toContain(at[0]);
      expect([7, 8, 9]).toContain(at[1]);
    }
  });
});

describe('thirty days', () => {
  it('announce everything at least eight seconds before it acts, and never let two big ones meet', () => {
    // The thirty days of this one hold all twelve kinds.
    const sim = inTown(SMALL, { mode: 'endless', seed: 12 });
    power(sim);
    const { s } = sim;
    const state = new Map<Entry, number>();
    const told = new Map<Entry, number>();
    const least = new Map<string, number>();
    play(sim, 30 * 720 * SECOND, SMALL, {}, seen => {
      if (s.t === 0) s.base.fuse = false;
      let big = 0;
      for (const e of s.story.events) {
        if (e.kind === 'job' || e.kind === 'eve') continue;
        const kind = e.kind as Happening;
        const before = state.get(e) ?? Stage.Planned;
        if (e.state === Stage.Acting && HAPPENING[kind].big) big++;
        if (e.state === before) continue;
        state.set(e, e.state);
        if (e.state === Stage.Told) {
          told.set(e, s.tick);
          const lines = seen.filter(q => q.type === Ev.News).map(q => s.news[q.a].key);
          expect(
            lines.some(k => k.startsWith(`event.${kind}.`)),
            kind,
          ).toBe(true);
        } else if (told.has(e) && before === Stage.Told) {
          const wait = (s.tick - told.get(e)!) / SECOND;
          least.set(kind, Math.min(least.get(kind) ?? Infinity, wait));
        } else if (!told.has(e)) expect(e.state, `${kind} without a word`).toBe(Stage.Over);
      }
      expect(big).toBeLessThanOrEqual(1);
    });
    expect(s.day).toBe(31);
    for (const [kind, wait] of least) expect(wait, kind).toBeGreaterThanOrEqual(8);
    expect([...least.keys()].sort()).toEqual([...HAPPENINGS].sort());
  }, 60_000);

  it('are the same for everybody who plays the same seed', () => {
    const plan = (busy: boolean): unknown[] => {
      const sim = inTown(SMALL, { mode: 'daily', seed: 9 });
      const { s, rng } = sim;
      const days: unknown[] = [];
      for (let d = 1; d <= 10; d++) {
        if (busy) {
          // Somebody who runs about, shoots and searches uses up the other dice.
          for (let k = 0; k < 40 + d; k++) for (const r of [rng.ai, rng.loot, rng.wave]) r.float();
          put(sim, s.base.x + d * 30, s.base.y);
          s.player.hp = 50;
        }
        days.push(s.story.events.map(e => [e.kind, e.at, e.x, e.y, e.kind === 'helicopter' ? 0 : e.n]));
        skipTo(sim, 719.99);
        play(sim, 2, SMALL);
      }
      return days;
    };
    expect(plan(true)).toEqual(plan(false));
  });

  it('go on where they stopped after loading', () => {
    const systems = HANDS;
    const run = (load: boolean): unknown => {
      let sim = inTown(systems, { seed: 2, day: 4 }, s => only(s, 4, 'trader', 'aid'));
      skipTo(sim, 100);
      play(sim, 120 * SECOND, systems);
      if (load) {
        const saved = structuredClone(sealState(sim));
        sim = openSim(saved, generateTown(2), systems, false);
        sim.debug.god = true;
      }
      play(sim, 160 * SECOND, systems);
      const { s } = sim;
      return { events: s.story.events, news: s.news.map(n => [n.key, n.t]), offers: tradeOffers(s) };
    };
    expect(run(true)).toEqual(run(false));
  });
});

describe('morning board', () => {
  it('pays between 0.8 and 1.2 of a day, more where it is more dangerous', () => {
    for (const item of Object.keys(INCOME) as (keyof typeof INCOME)[]) {
      let before = 0;
      for (let danger = 1; danger <= 5; danger++) {
        const n = reward(item, danger);
        expect(n / INCOME[item], `${item} ${danger}`).toBeGreaterThanOrEqual(BOARD.share[0]);
        expect(n / INCOME[item], `${item} ${danger}`).toBeLessThanOrEqual(BOARD.share[1]);
        expect(n).toBeGreaterThanOrEqual(before);
        before = n;
      }
    }
  });

  it('hangs up three jobs every dawn from the second day on, each with a box that can be reached', () => {
    for (const seed of [1, 4]) {
      const sim = inTown(SMALL, { seed });
      const { s, world } = sim;
      expect(jobsOf(s)).toEqual([]);
      for (let day = 2; day <= 10; day++) {
        skipTo(sim, 719.99);
        play(sim, 2, SMALL);
        expect(s.day).toBe(day);
        const jobs = jobsOf(s);
        expect(jobs).toHaveLength(BOARD.jobs);
        expect(new Set(jobs.map(j => j.region)).size).toBe(BOARD.jobs);
        for (const j of jobs) {
          expect(j.danger).toBeLessThanOrEqual(highestDanger(day));
          expect(j.n / INCOME[j.item]).toBeGreaterThanOrEqual(BOARD.share[0]);
          expect(j.n / INCOME[j.item]).toBeLessThanOrEqual(BOARD.share[1]);
          expect(REGION_KEYS[world.region[Math.floor(j.y / TILE) * MAP + Math.floor(j.x / TILE)] - 1]).toBe(
            j.region,
          );
        }
        expect(jobs.some(j => j.danger <= 2)).toBe(true);
        for (const e of s.story.events) if (e.kind === 'job') expect(containerOf(world, propOf(e))).toBeTruthy();
      }
    }
  });

  it('gives the promised reward once, on the spot, and only until dusk', () => {
    const sim = inTown(HANDS, { day: 3 }, s => only(s, 3));
    const { s } = sim;
    const [first] = jobsOf(s);
    const e = s.story.events.find(q => q.kind === 'job')!;
    skipTo(sim, 60);
    reach(sim, 'job', first, HANDS, 18);
    use(sim, BOARD.hold, HANDS);
    expect(e.state).toBe(1);
    expect(items(sim, first.item)).toBe(first.n);
    expect(s.player.stats.jobs).toBe(1);
    use(sim, BOARD.hold, HANDS);
    expect(items(sim, first.item)).toBe(first.n);

    s.t = DUSK - 2;
    play(sim, 4, HANDS);
    expect(jobsOf(s).map(j => j.state)).toEqual([1, 2, 2]);
    expect(news(sim)).toContain('event.job.over');
  });
});

describe('wandering horde', () => {
  it('finds a way around the base in every town and arrives out of sight', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { sim, e } = dayOf('horde', 5, SMALL, seed);
      const { s } = sim;
      until(sim, e, Stage.Acting);
      expect(e.state, `seed ${seed}`).toBe(Stage.Acting);
      expect(news(sim)).toContain('event.horde.warn');
      let n = 0;
      for (let i = 0; i < s.zombies.n; i++) {
        if (s.zombies.region[i] !== HERD) continue;
        n++;
        expect(s.zombies.flags[i] & ZFlag.Migrating).not.toBe(0);
        expect(Math.hypot(s.zombies.x[i] - s.base.x, s.zombies.y[i] - s.base.y)).toBeGreaterThan(400);
      }
      expect(n, `seed ${seed}`).toBeGreaterThanOrEqual(48);
      expect(n).toBeLessThanOrEqual(60);
    }
  });

  it('crosses the map without coming to the base, and is gone before dusk', () => {
    const systems = [clock, fields, zombies, happenings];
    const { sim, e } = dayOf('horde', 5, systems, 2);
    const { s } = sim;
    until(sim, e, Stage.Acting, systems);
    const start = { x: e.x, y: e.y };
    let far = 0;
    let near = Infinity;
    play(sim, 280 * SECOND, systems, {}, () => {
      if (s.tick % 30 !== 0) return e.state === Stage.Over;
      for (let i = 0; i < s.zombies.n; i++) {
        if (s.zombies.alive[i] === 0 || s.zombies.region[i] !== HERD) continue;
        far = Math.max(far, Math.hypot(s.zombies.x[i] - start.x, s.zombies.y[i] - start.y));
        near = Math.min(near, Math.hypot(s.zombies.x[i] - s.base.x, s.zombies.y[i] - s.base.y));
      }
      return e.state === Stage.Over;
    });
    expect(e.state).toBe(Stage.Over);
    expect(s.t).toBeLessThan(DUSK);
    expect(far).toBeGreaterThan(1500);
    expect(near).toBeGreaterThan(300);
    expect(news(sim).at(-1)).toBe('event.horde.past');
  }, 40_000);

  it('remembers whether it came close without looking up', () => {
    for (const seen of [false, true]) {
      const { sim, e } = dayOf('horde', 5, SMALL, 2);
      const { s } = sim;
      until(sim, e, Stage.Acting);
      const i = s.zombies.region.indexOf(HERD);
      put(sim, s.zombies.x[i] + 200, s.zombies.y[i]);
      if (seen) s.zombies.state[i] = ZState.Chase;
      play(sim, 40, SMALL);
      s.t = 450 * SECOND;
      play(sim, 3, SMALL);
      expect(e.state).toBe(Stage.Over);
      expect(s.story.flags.hordePassed ?? 0).toBe(seen ? 0 : 1);
    }
  });
});

it('nothing of this ever starts inside a house or a wall', () => {
  for (const seed of [1, 3]) {
    for (const kind of ['aid', 'stranger', 'dog', 'trader'] as const) {
      const { sim, e } = dayOf(kind, HAPPENING[kind].days[0] + 1, SMALL, seed);
      const tile = Math.floor(e.y / TILE) * MAP + Math.floor(e.x / TILE);
      expect(sim.world.building[tile], `${kind} ${seed}`).toBe(0);
      expect(hourOf(sim.s, kind)).toBe(e.at);
    }
  }
});
