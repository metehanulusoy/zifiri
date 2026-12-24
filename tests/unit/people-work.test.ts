import { describe, expect, it } from 'vitest';
import { PEOPLE } from '../../src/data/people.ts';
import { REGION_KEYS, REGIONS } from '../../src/data/regions.ts';
import { STRUCTURES } from '../../src/data/structures.ts';
import { Ev } from '../../src/sim/bus.ts';
import { openSim, sealState } from '../../src/sim/create.ts';
import { lightAt } from '../../src/sim/light.ts';
import { haul } from '../../src/sim/economy/haul.ts';
import { infect } from '../../src/sim/people/bite.ts';
import { Bite, fact, residents } from '../../src/sim/people/roster.ts';
import { handsFor, nextPiece } from '../../src/sim/people/labour.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState, type Structure } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { place, testWorld } from '../helpers.ts';
import {
  at,
  candle,
  chest,
  has,
  meadow,
  nextDawn,
  nightfall,
  resident,
  shut,
  start,
  SYSTEMS,
  tell,
  tick,
  told,
  until,
} from './people-kit.ts';

const HOUSES = REGION_KEYS.indexOf('houses') + 1;
const DUSK = 23400;

/** Everything in the chests, counted. */
const goods = (sim: Sim): number =>
  sim.s.structures.reduce((n, st) => n + (st?.store?.reduce((m, q) => m + (q?.n ?? 0), 0) ?? 0), 0);

describe('work', () => {
  it('goes on for three days without another word', () => {
    const sim = start();
    // The player keeps out of the way.
    sim.s.player.x = at(40);
    sim.s.player.y = at(40);
    chest(sim, { food: 12, water: 24, cloth: 30, bandage: 3 });
    candle(sim);
    place(sim, 'workbench', 100, 104);
    const walls: Structure[] = [];
    for (let x = 100; x < 108; x++) walls.push(place(sim, 'reinforced', x, 97));
    const full = STRUCTURES.reinforced.hp;
    for (const w of walls) w.hp = full * 0.2;
    const missing = (): number => walls.reduce((n, w) => n + full - w.hp, 0);
    const damage = missing();

    const [guard, smith, maker, scout] = [
      resident(sim, 8, 'guard'),
      resident(sim, 13, 'repair'),
      resident(sim, 11, 'craft'),
      resident(sim, 6, 'rest'),
    ];
    tell(sim, { type: 'job', person: scout.id, job: 'scavenge', region: HOUSES });
    expect([scout.job, scout.region]).toEqual(['scavenge', HOUSES]);

    until(sim, 6000);
    expect(scout.state).toBe('away');
    expect(fact(sim.s, scout, 'out')).toBe(1);
    until(sim, NIGHT_START);
    expect(scout.state).toBe('base');
    expect(fact(sim.s, scout, 'back')).toBe(1);
    // A day of hammering is worth 800 points, less the time since the morning.
    const mended = damage - missing();
    expect(mended).toBeGreaterThan(PEOPLE.repairPerDay * 0.97);
    expect(mended).toBeLessThanOrEqual(PEOPLE.repairPerDay);
    expect(told(sim.s, 'people.made')).toBe(true);
    expect(has(sim.s, 'bandage')).toBeGreaterThan(3);

    nextDawn(sim);
    nextDawn(sim);
    nextDawn(sim);
    expect(sim.s.day).toBe(4);
    expect(fact(sim.s, scout, 'back')).toBe(3);
    expect(fact(sim.s, maker, 'made')).toBe(3);
    expect(damage - missing()).toBeGreaterThan(Math.min(damage, PEOPLE.repairPerDay * 2.9) - 1);
    expect([guard.job, smith.job, maker.job, scout.job]).toEqual(['guard', 'repair', 'craft', 'scavenge']);
    expect(residents(sim.s).length).toBe(4);
  });

  it('brings danger and two more things home, and one more with good scouts', () => {
    const run = (skill: boolean): number => {
      const sim = start();
      if (skill) sim.s.player.skills.push('goodScouts');
      chest(sim, {});
      const p = resident(sim, 6, 'rest');
      let n = 0;
      let days = 0;
      for (let k = 0; k < 12; k++) {
        tell(sim, { type: 'job', person: p.id, job: 'scavenge', region: HOUSES });
        until(sim, DUSK - 10);
        const before = goods(sim);
        const twin = openSim(structuredClone(sealState(sim)), testWorld(), SYSTEMS, false);
        const finds = haul(twin, 'houses', REGIONS.houses.danger + PEOPLE.scavengeBase);
        // Before supper, or somebody would have eaten from the chest.
        until(sim, DUSK + 2500);
        if (fact(sim.s, p, 'back') === sim.s.day) {
          const got = goods(sim) - before;
          expect(got).toBe(finds.reduce((a, q) => a + q.n, 0));
          n += got;
          days++;
        }
        p.hp = PEOPLE.hp;
        p.hurt = false;
        p.bite = Bite.None;
        p.morale = 90;
        nextDawn(sim);
      }
      expect(days).toBeGreaterThan(9);
      return n / days;
    };
    // Things come in stacks, so the number of pieces is higher than the number of finds.
    const plain = run(false);
    expect(plain).toBeGreaterThan(3);
    expect(run(true)).toBeGreaterThan(plain);
  });

  it('brings bad news home as well, but not before the door opens', () => {
    const sim = start();
    chest(sim, {});
    const p = resident(sim, 6, 'rest');
    tell(sim, { type: 'job', person: p.id, job: 'scavenge', region: HOUSES });
    until(sim, 9000);
    expect(p.state).toBe('away');
    infect(sim, p, false);
    expect(told(sim.s, 'people.bite')).toBe(false);
    until(sim, DUSK + 2500);
    const keys = sim.s.news.map(n => n.key);
    expect(keys.indexOf('people.bite')).toBeGreaterThan(keys.findIndex(k => k.startsWith('people.back')));
    expect(keys.findIndex(k => k.startsWith('people.back'))).toBeGreaterThan(-1);
  });

  it('is refused to the wounded, to those in the back room and for places nobody can reach', () => {
    const sim = start();
    const p = resident(sim, 6, 'rest');
    tell(sim, { type: 'job', person: p.id, job: 'scavenge', region: 99 });
    expect([p.job, told(sim.s, 'people.why.region')]).toEqual(['rest', true]);
    tell(sim, { type: 'job', person: p.id, job: 'scavenge' });
    expect([p.job, told(sim.s, 'people.why.place')]).toEqual(['rest', true]);
    p.hurt = true;
    tell(sim, { type: 'job', person: p.id, job: 'guard' });
    expect([p.job, told(sim.s, 'people.why.hurt')]).toEqual(['rest', true]);
    p.hurt = false;
    p.bite = Bite.Shut;
    tell(sim, { type: 'job', person: p.id, job: 'guard' });
    expect([p.job, told(sim.s, 'people.why.backRoom')]).toEqual(['rest', true]);
  });

  it('chooses the most useful piece, and nothing without the material', () => {
    const sim = start();
    chest(sim, { cloth: 2 });
    expect(nextPiece(sim.s)?.id).toBe('bandage');
    const empty = start();
    chest(empty, {});
    expect(nextPiece(empty.s)).toBeNull();
  });

  it('goes twice as fast with a mechanic in the house', () => {
    const work = (who: number): number => {
      const sim = start();
      const w = place(sim, 'reinforced', 103, 97);
      w.hp = 1;
      resident(sim, who, 'repair');
      until(sim, 4000);
      return w.hp - 1;
    };
    const alone = work(13);
    expect(alone).toBeGreaterThan(60);
    expect(work(2)).toBeGreaterThan(Math.min(STRUCTURES.reinforced.hp - 1, alone * 1.7) - 1);
    // And there is twice as much of it in a day.
    const sim = start();
    expect(handsFor(sim.s)).toBeCloseTo(PEOPLE.repairPerDay, 0);
    resident(sim, 2, 'repair');
    expect(handsFor(sim.s)).toBeCloseTo(PEOPLE.repairPerDay * PEOPLE.mechanicRepair, 0);
  });
});

describe('guards', () => {
  /** One guard at the southern window at night, and a walker standing in the street before it. */
  function post(who: number, away: number, lamp: boolean): { sim: Sim; hp: () => number } {
    const sim = start();
    sim.s.player.x = at(20);
    sim.s.player.y = at(20);
    const p = resident(sim, who, 'guard');
    shut(sim);
    nightfall(sim);
    const x = at(105);
    const y = at(105) + away;
    if (lamp) sim.s.patches.push({ kind: 'candle', x, y: y + 6, radius: 4, t: 900, total: 900 });
    const i = spawnZombie(sim, x, y, 'giant', ZState.Wander);
    const z = sim.s.zombies;
    // It stands still like a target on a range.
    const hold = (): void => {
      z.x[i] = x;
      z.y[i] = y;
      z.state[i] = ZState.Wander;
    };
    for (let k = 0; k < 600; k++) {
      hold();
      tick(sim, 1);
    }
    expect(p.y).toBeGreaterThan(at(104));
    return { sim, hp: () => z.hp[i] };
  }
  const LIFE = post(8, 100, false).hp();

  it('see nothing in the dark, unless it stands close or in the light', () => {
    const dark = post(8, 100, false);
    expect(lightAt(dark.sim, at(105), at(105) + 100)).toBeLessThan(0.15);
    expect(dark.sim.s.zombies.hp[0]).toBe(LIFE);
    expect(post(8, 50, false).hp()).toBeLessThan(LIFE);
    const lit = post(8, 100, true);
    expect(lit.hp()).toBeLessThan(LIFE);
  });

  it('do nine points of damage a second, the marksman eighteen from further away', () => {
    const plain = (LIFE - post(8, 100, true).hp()) / 10;
    expect(plain).toBeGreaterThan(PEOPLE.guardDamage * 0.75);
    expect(plain).toBeLessThan(PEOPLE.guardDamage * 1.1);
    const best = (LIFE - post(4, 135, true).hp()) / 10;
    expect(best).toBeGreaterThan(PEOPLE.marksmanDamage * 0.75);
    expect(best).toBeLessThan(PEOPLE.marksmanDamage * 1.1);
    expect(post(8, 135, true).hp()).toBe(LIFE);
  });

  it('are heard at most once a second', () => {
    const { sim } = post(8, 60, true);
    sim.bus.clear();
    tick(sim, 300);
    let shots = 0;
    let loud = 0;
    for (let e = 0; e < sim.bus.n; e++) {
      if (sim.bus.type[e] === Ev.Shot) shots++;
      if (sim.bus.type[e] === Ev.Noise) loud++;
    }
    expect(shots).toBeGreaterThan(4);
    expect(loud).toBeGreaterThan(2);
    expect(loud).toBeLessThanOrEqual(6);
  });
});

describe('a game that is saved and loaded', () => {
  it('goes on as if nothing had happened', () => {
    const build = (): Sim => {
      const sim = start();
      chest(sim, { food: 20, water: 20, cloth: 20 });
      place(sim, 'reinforced', 103, 97).hp = 10;
      resident(sim, 0, 'rest');
      resident(sim, 13, 'repair');
      const p = resident(sim, 6, 'rest');
      tell(sim, { type: 'job', person: p.id, job: 'scavenge', region: HOUSES });
      until(sim, 9000);
      return sim;
    };
    const a = build();
    const b = build();
    expect(JSON.stringify(a.s.people)).toBe(JSON.stringify(b.s.people));
    const saved = structuredClone(sealState(a));
    const c = openSim(saved, testWorld(), SYSTEMS, false);
    nextDawn(c);
    const scout = c.s.people[2];
    expect([scout.state, fact(c.s, scout, 'back')]).toEqual(['base', 1]);
    expect(c.s.people.map(p => p.state)).toEqual(['base', 'base', 'base']);
    expect(c.s.people.length).toBe(3);
  });

  it('does not wake people from the dead or invite the six twice', () => {
    const w = meadow({ cook: [60, 60] });
    const sim = start(w);
    const saved = structuredClone(sealState(sim));
    const again = openSim(saved, w, SYSTEMS, false);
    expect(again.s.people.length).toBe(1);
  });
});
