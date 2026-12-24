import { describe, expect, it } from 'vitest';
import { MORALE, PEOPLE } from '../../src/data/people.ts';
import { REGION_KEYS } from '../../src/data/regions.ts';
import { BITE, HEART } from '../../src/data/who.ts';
import { Bite, fact } from '../../src/sim/people/roster.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { place } from '../helpers.ts';
import { candle, chest, has, nextDawn, resident, start, tick, told, until } from './people-kit.ts';

const HOUSES = REGION_KEYS.indexOf('houses') + 1;
const DUSK = 23400;

describe('hunger', () => {
  it('ends in a quarrel and then in goodbye', () => {
    const sim = start();
    chest(sim, {});
    const p = resident(sim, 6, 'rest');
    const seen: number[] = [];
    for (let day = 1; day < 6 && p.state === 'base'; day++) {
      nextDawn(sim);
      seen.push(Math.round(p.morale));
    }
    // 60, and every day without food, water, light and a bed costs more than two good ones bring.
    expect(seen[0]).toBeLessThan(MORALE.leaveBelow);
    expect(told(sim.s, 'people.noFood')).toBe(true);
    expect(told(sim.s, 'people.noWater')).toBe(true);
    expect(told(sim.s, 'people.quarrel')).toBe(true);
    expect(told(sim.s, 'people.leaves')).toBe(true);
    tick(sim, 60 * 45);
    expect(p.state).toBe('gone');
    expect(sim.s.base.wall).toEqual([]);
  });

  it('is kept away by a full chest, and two plates come out of one tin with a cook', () => {
    const plain = start();
    chest(plain, { food: 10, water: 10 });
    [6, 7, 8].forEach(who => resident(plain, who, 'rest'));
    nextDawn(plain);
    expect([has(plain.s, 'food'), has(plain.s, 'water')]).toEqual([7, 7]);

    const cook = start();
    chest(cook, { food: 10, water: 10 });
    [0, 6, 7].forEach(who => resident(cook, who, 'rest'));
    nextDawn(cook);
    expect([has(cook.s, 'food'), has(cook.s, 'water')]).toEqual([8, 7]);
    // One plate is left in the pot for the next evening.
    nextDawn(cook);
    expect(has(cook.s, 'food')).toBe(7);
    expect(told(cook.s, 'people.supper.warm')).toBe(true);
  });

  it('is announced while there is still time', () => {
    const sim = start();
    chest(sim, { food: 1 });
    [6, 7].forEach(who => resident(sim, who, 'rest'));
    until(sim, DUSK + 5);
    expect(sim.s.news.find(n => n.key === 'people.short.both')?.args).toEqual({ food: 1, water: 2 });
  });
});

describe('spirits', () => {
  /** A single evening and night at home; returns the mood in the morning. */
  function night(who: number, prepare: (sim: Sim) => void): { sim: Sim; mood: number } {
    const sim = start();
    chest(sim, { food: 9, water: 9 });
    prepare(sim);
    const p = resident(sim, who, 'guard');
    nextDawn(sim);
    return { sim, mood: p.morale };
  }
  it('rise with light and a bed, and sink in the dark', () => {
    // Zeynep has no fear of the dark: 60 - 8 - 5.
    expect(night(8, () => {}).mood).toBe(MORALE.start + MORALE.dark + MORALE.noBed);
    expect(night(8, candle).mood).toBe(MORALE.start + MORALE.light + MORALE.noBed);
    const bed = (sim: Sim): void => {
      candle(sim);
      place(sim, 'bed', 101, 104);
      sim.s.base.bed = place(sim, 'bed', 105, 101).id;
    };
    expect(night(8, bed).mood).toBe(MORALE.start + MORALE.light + MORALE.bed);
  });

  it('suffer twice from the dark when somebody is afraid of it', () => {
    const { sim, mood } = night(6, () => {});
    expect(mood).toBe(MORALE.start + MORALE.dark * 2 + MORALE.noBed);
    expect(told(sim.s, 'people.fear.dark')).toBe(true);
  });

  it('are lifted by small wishes: tea for whoever dreams of it', () => {
    const sim = start();
    chest(sim, { food: 9, water: 9, tea: 2 });
    const p = resident(sim, 7, 'guard');
    until(sim, NIGHT_START);
    expect([has(sim.s, 'tea'), has(sim.s, 'water')]).toEqual([1, 9]);
    expect(p.morale).toBe(MORALE.start + HEART.small);
    expect(told(sim.s, 'people.wish.tea')).toBe(true);
  });

  it('are lifted once by a great wish', () => {
    const sim = start();
    chest(sim, { food: 30, water: 30 });
    candle(sim);
    const p = resident(sim, 0, 'guard');
    nextDawn(sim);
    expect(told(sim.s, 'people.wish.soup')).toBe(true);
    expect(fact(sim.s, p, 'wish')).toBe(2);
    const n = sim.s.news.filter(q => q.key === 'people.wish.soup').length;
    nextDawn(sim);
    expect(sim.s.news.filter(q => q.key === 'people.wish.soup').length).toBe(n);
  });

  it('are spared by a calm voice', () => {
    const { mood } = night(8, sim => sim.s.player.skills.push('calmVoice'));
    expect(mood).toBeCloseTo(MORALE.start + (MORALE.dark + MORALE.noBed) * 0.8, 6);
  });
});

describe('the wounded', () => {
  it('heal by themselves, and at once with a doctor', () => {
    const heal = (who: number[]): number => {
      const sim = start();
      chest(sim, { food: 30, water: 30 });
      const [p] = who.map(q => resident(sim, q, 'rest'));
      p.hp = 20;
      p.hurt = true;
      let days = 0;
      while (p.hurt && days < 9) {
        nextDawn(sim);
        p.morale = 80;
        days++;
      }
      return days;
    };
    expect(heal([6, 3])).toBe(1);
    expect(heal([6])).toBeGreaterThan(1);
    expect(heal([6])).toBeLessThan(5);
  });

  it('are found out by the doctor when they hide a bite', () => {
    const sim = start();
    chest(sim, { food: 30, water: 30 });
    resident(sim, 3, 'rest');
    const p = resident(sim, 6, 'rest');
    p.bite = Bite.Hidden;
    p.biteDay = 1;
    nextDawn(sim);
    expect(p.bite).toBe(Bite.Known);
    expect(told(sim.s, 'people.found')).toBe(true);
  });

  it('come from the street with a bite now and then', () => {
    let hurt = 0;
    let bitten = 0;
    const sim = start();
    chest(sim, { food: 400, water: 400 });
    const p = resident(sim, 6, 'rest');
    for (let k = 0; k < 160; k++) {
      p.job = 'scavenge';
      p.region = HOUSES;
      p.state = 'away';
      sim.s.t = DUSK;
      sim.s.story.flags[`p${p.id}.out`] = 1;
      sim.s.story.flags[`p${p.id}.back`] = 0;
      tick(sim, 1);
      if (p.hurt) hurt++;
      if (p.bite !== Bite.None) bitten++;
      p.hurt = false;
      p.hp = PEOPLE.hp;
      p.bite = Bite.None;
    }
    // Danger of the houses is one: five in a hundred.
    expect(hurt / 160).toBeGreaterThan(0.005);
    expect(hurt / 160).toBeLessThan(0.13);
    expect(bitten).toBeLessThanOrEqual(hurt);
    expect(BITE.scavenger).toBeLessThan(1);
  });
});
