import { describe, expect, it } from 'vitest';
import { TICKS } from '../../src/data/game.ts';
import { XP } from '../../src/data/player.ts';
import { ICON_INKS, SKILL_ICONS, SKILL_ICON_SIZE } from '../../src/data/skill-icons.ts';
import { BASE } from '../../src/data/palette.ts';
import { BAG } from '../../src/data/items.ts';
import { QUEST_IDS, QUESTS } from '../../src/data/quests.ts';
import { SKILL_IDS, SKILLS, SPARE_GIFTS, xpForLevel, type SkillId } from '../../src/data/skills.ts';
import { CARDS } from '../../src/data/who.ts';
import { ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { Cause, Ev } from '../../src/sim/bus.ts';
import { By, hurtPlayer } from '../../src/sim/hurt.ts';
import { Btn } from '../../src/sim/input.ts';
import { createPerson } from '../../src/sim/people/roster.ts';
import { addXp, levelShare, skills, skillValue } from '../../src/sim/skills.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { people as en } from '../../src/i18n/en/people.ts';
import { people as tr } from '../../src/i18n/tr/people.ts';
import { order, run, testSim } from '../helpers.ts';

const SYSTEMS = [skills];
const ALL = [...SKILL_IDS, ...SPARE_GIFTS];
const start = (): Sim => testSim({}, SYSTEMS);

/** Long enough for the next look at the table. */
const wait = (sim: Sim): void => run(sim, 16, {}, SYSTEMS);

/** Points a level number asks for, all levels before it included. */
function sumTo(level: number): number {
  let sum = 0;
  for (let n = 1; n <= level; n++) sum += xpForLevel(n);
  return sum;
}

describe('levels', () => {
  it('rise as the brief says and reach about twenty in ten days', () => {
    const sim = start();
    const p = sim.s.player;
    addXp(sim, 119);
    expect(p.level).toBe(0);
    addXp(sim, 1);
    expect([p.level, p.xp]).toEqual([1, 0]);
    // 9,600 points are what an average player collects in the story, whether in one piece or in many.
    for (let k = 0; k < 948; k++) addXp(sim, 10);
    expect(p.stats.xp).toBeCloseTo(9600, 6);
    expect(p.level).toBe(19);
    expect(levelShare(sim.s)).toBeGreaterThan(0.5);
    expect(sumTo(20)).toBe(10000);
  });

  it('jump over several levels at once and announce each', () => {
    const sim = start();
    sim.bus.clear();
    addXp(sim, sumTo(3) + 5);
    expect([sim.s.player.level, sim.s.player.xp]).toEqual([3, 5]);
    const told = [];
    for (let e = 0; e < sim.bus.n; e++) if (sim.bus.type[e] === Ev.LevelUp) told.push(sim.bus.a(e));
    expect(told).toEqual([1, 2, 3]);
  });

  it('bring a choice every time', () => {
    const sim = start();
    addXp(sim, sumTo(19));
    expect(sim.s.player.picks).toBe(19);
  });
});

describe('points', () => {
  it('come from kills, whoever made them, and from everything else worth doing', () => {
    const sim = start();
    const { stats } = sim.s.player;
    const giant = ZOMBIE_KINDS.indexOf('giant');
    const walker = ZOMBIE_KINDS.indexOf('walker');
    const total = (work: () => void): number => {
      const before = stats.xp ?? 0;
      work();
      run(sim, 1, {}, SYSTEMS);
      return (stats.xp ?? 0) - before;
    };
    expect(total(() => sim.bus.emit(Ev.Killed, 0, 0, 0, walker, By.Player))).toBe(2.5);
    expect(total(() => sim.bus.emit(Ev.Killed, 0, 0, 0, giant, By.Turret))).toBeGreaterThan(20);
    expect(total(() => sim.bus.emit(Ev.SearchDone, 0, 0, 3))).toBe(2);
    expect(total(() => sim.bus.emit(Ev.NightWon, 0, 0, 1))).toBe(50);
    expect(total(() => sim.bus.emit(Ev.Joined, 0, 0, 0))).toBe(60);
    expect(total(() => (sim.s.base.level = 3))).toBe(160);
    expect(total(() => {})).toBe(0);
  });

  it('count a quest step only once, a lesson of the first day less than a step of the story', () => {
    const sim = start();
    const { stats } = sim.s.player;
    const story = QUEST_IDS.indexOf('tower');
    for (const step of [1, 1, story, 2, 1, story]) {
      sim.bus.emit(Ev.Quest, 0, 0, step);
      run(sim, 1, {}, SYSTEMS);
    }
    expect(stats.xp).toBe(2 * XP.lesson + XP.step);
  });

  it('open one card for all lessons of the first day together', () => {
    const lessons = QUEST_IDS.filter(id => QUESTS[id].part === 'first').length;
    expect(lessons * XP.lesson).toBe(xpForLevel(1));
  });
});

describe('the offer', () => {
  it('shows three different skills and never one the player owns', () => {
    const sim = start();
    const p = sim.s.player;
    const seen = new Set<string>();
    for (let round = 0; round < 24; round++) {
      p.picks = 1;
      wait(sim);
      expect(p.offer.length).toBe(Math.min(3, 24 - round));
      expect(new Set(p.offer).size).toBe(p.offer.length);
      for (const id of p.offer) expect(p.skills).not.toContain(id);
      const id = p.offer[round % p.offer.length];
      order(sim, { type: 'skill', pick: p.offer.indexOf(id) }, SYSTEMS);
      expect(p.skills).toContain(id);
      expect([p.picks, p.offer.length]).toEqual([0, 0]);
      seen.add(id);
    }
    expect(seen.size).toBe(24);
  });

  it('shows whoever lives alone at most one skill that needs other people', () => {
    const lead = (id: string): boolean => SKILLS[id as SkillId].tree === 'lead';
    let two = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const sim = testSim({ seed }, SYSTEMS);
      const p = sim.s.player;
      p.picks = 1;
      wait(sim);
      expect(p.offer.length).toBe(CARDS.offer);
      expect(p.offer.filter(lead).length).toBeLessThanOrEqual(1);
      const full = testSim({ seed }, SYSTEMS);
      createPerson(full, 0, 0, 0)!.state = 'base';
      full.s.player.picks = 1;
      wait(full);
      if (full.s.player.offer.filter(lead).length > 1) two++;
    }
    expect(two).toBeGreaterThan(0);
  });

  it('turns to small gifts once everything is learned', () => {
    const sim = start();
    const p = sim.s.player;
    p.skills = [...SKILL_IDS];
    p.picks = 2;
    p.hp = 60;
    wait(sim);
    expect(p.offer).toEqual([...SPARE_GIFTS]);
    order(sim, { type: 'skill', pick: 0 }, SYSTEMS);
    expect(p.gifts).toEqual([1, 0, 0]);
    expect(p.hp).toBe(65);
    p.gifts = [CARDS.gifts, 2, CARDS.gifts];
    wait(sim);
    expect(p.offer).toEqual(['steady']);
    p.offer = [];
    p.gifts = [CARDS.gifts, CARDS.gifts, CARDS.gifts];
    wait(sim);
    expect([p.picks, p.offer.length]).toEqual([0, 0]);
  });

  it('waits until nobody is close behind the player', () => {
    const sim = start();
    const p = sim.s.player;
    const i = spawnZombie(sim, p.x + 60, p.y, 'walker', ZState.Chase);
    p.picks = 1;
    wait(sim);
    expect(p.offer).toEqual([]);
    sim.s.zombies.x[i] = p.x + 400;
    wait(sim);
    expect(p.offer).toEqual([]);
    run(sim, CARDS.quiet * TICKS, {}, SYSTEMS);
    expect(p.offer.length).toBe(3);
  });

  it('waits until the hand that was fighting has come to rest', () => {
    const sim = start();
    const p = sim.s.player;
    p.picks = 1;
    for (let k = 0; k < 6; k++) {
      run(sim, 3, { buttons: k % 2 === 0 ? Btn.Fire : Btn.Alt }, SYSTEMS);
      run(sim, 50, {}, SYSTEMS);
    }
    expect(p.offer).toEqual([]);
    run(sim, CARDS.quiet * TICKS, {}, SYSTEMS);
    expect(p.offer.length).toBe(3);
  });

  it('waits while acid, fire or a wound eats his health', () => {
    const sim = start();
    const p = sim.s.player;
    p.picks = 1;
    for (let k = 0; k < 6; k++) {
      hurtPlayer(sim, 1, Cause.Acid);
      run(sim, 60, {}, SYSTEMS);
    }
    expect(p.offer).toEqual([]);
    run(sim, CARDS.quiet * TICKS, {}, SYSTEMS);
    expect(p.offer.length).toBe(3);
  });

  it('waits for the end of a wave, not for the end of the night', () => {
    const sim = testSim({ day: 3 }, SYSTEMS);
    const { s } = sim;
    s.t = NIGHT_START + 60;
    s.player.picks = 1;
    s.night.queue = [0];
    const still = (seconds: number): void => {
      for (let k = 0; k < seconds * TICKS; k++) {
        // Nobody appears in this test, the night only knows that somebody will.
        run(sim, 1, {}, [skills]);
      }
    };
    still(6);
    expect(s.player.offer).toEqual([]);
    s.night.queue = [];
    s.night.left = 0;
    still(4);
    expect(s.player.offer.length).toBe(3);
  });

  it('ignores choices that are not on the table', () => {
    const sim = start();
    const p = sim.s.player;
    order(sim, { type: 'skill', pick: 0 }, SYSTEMS);
    p.picks = 1;
    wait(sim);
    order(sim, { type: 'skill', pick: 7 }, SYSTEMS);
    order(sim, { type: 'skill', pick: -1 }, SYSTEMS);
    expect(p.skills).toEqual([]);
    expect(p.picks).toBe(1);
  });

  it('is the same for the same seed', () => {
    const cards = (): string[] => {
      const sim = testSim({ seed: 77 }, SYSTEMS);
      sim.s.player.picks = 1;
      wait(sim);
      return sim.s.player.offer;
    };
    expect(cards()).toEqual(cards());
  });
});

describe('effects', () => {
  it('give the value to owners and the fallback to others', () => {
    const { s } = start();
    expect(skillValue(s, 'softStep', 1)).toBe(1);
    s.player.skills.push('softStep');
    expect(skillValue(s, 'softStep', 1)).toBe(0.6);
  });

  it('make the bag bigger at once', () => {
    const sim = start();
    const p = sim.s.player;
    const before = p.slots.length;
    p.picks = 1;
    p.offer = ['packMule', 'shove', 'coldEye'];
    order(sim, { type: 'skill', pick: 0 }, SYSTEMS);
    expect(p.slots.length).toBe(before + BAG.skillSlots);
  });
});

describe('cards', () => {
  it('have a name and an effect in both languages and a picture of their own', () => {
    const drawn = new Set<string>();
    for (const id of ALL) {
      for (const texts of [tr, en] as Record<string, string>[]) {
        expect(texts[`skill.${id}`], id).toBeTruthy();
        expect(texts[`skill.${id}`].length, id).toBeLessThanOrEqual(18);
        expect(texts[`skill.${id}.d`], id).toBeTruthy();
        expect(texts[`skill.${id}.d`].length, id).toBeLessThanOrEqual(80);
      }
      const rows = SKILL_ICONS[id].trim().split('\n');
      expect(rows.length, id).toBe(SKILL_ICON_SIZE);
      for (const row of rows) {
        expect(row.length, id).toBe(SKILL_ICON_SIZE);
        for (const ch of row) expect(ch === '.' || ICON_INKS[ch] in BASE, `${id} ${ch}`).toBe(true);
      }
      drawn.add(SKILL_ICONS[id]);
    }
    expect(drawn.size).toBe(ALL.length);
  });
});
