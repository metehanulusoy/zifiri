import { describe, expect, it } from 'vitest';
import { DAY } from '../../src/data/game.ts';
import { LAB, TOWER } from '../../src/data/happenings.ts';
import { ROLES } from '../../src/data/people.ts';
import { HELPERS } from '../../src/data/quests.ts';
import { NAMED, WHO } from '../../src/data/who.ts';
import { hasText, setLang, t, type Lang } from '../../src/i18n/index.ts';
import { TILE } from '../../src/world/grid.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { Cause, Ev } from '../../src/sim/bus.ts';
import { household } from '../../src/sim/economy/places.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import { SYSTEMS } from '../../src/sim/index.ts';
import { bringHome } from '../../src/sim/people/roster.ts';
import { ENDING_IDS, epilogue, possibleEndings, type EndingId } from '../../src/sim/quest/endings.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { dayLength } from '../../src/sim/time.ts';
import { place } from '../helpers.ts';
import { inTown, play, put, reach, SECOND, skipTo, spotIn, tell, use, type Seen } from './story-kit.ts';

/** A game with every system of the real one, but nobody in the streets who could spoil the walk. */
function game(options: Parameters<typeof inTown>[1]): Sim {
  const sim = inTown(SYSTEMS, options);
  sim.s.zombies.alive.fill(0);
  for (const r of sim.s.regions) r.asleep = r.awake = 0;
  return sim;
}

/** Lives through the tenth night at home, or through another one. */
function night(sim: Sim, day: number = DAY.storyDays): Seen[] {
  const { s } = sim;
  put(sim, s.base.x + 12, s.base.y);
  skipTo(sim, 451, day);
  play(sim, 10, SYSTEMS);
  expect(s.night.waves.length).toBeGreaterThan(0);
  s.night.home = 999;
  s.t = dayLength(s) - 3;
  return play(sim, 8, SYSTEMS);
}

const home = (sim: Sim, who: number): void => {
  const p = bringHome(sim, who, sim.s.base.x + 6 * (who - 2), sim.s.base.y + 10);
  if (!p) throw new Error('nobody came');
};
const OPERATOR = WHO.findIndex(w => w.role === 'radio');

function repairTower(sim: Sim): void {
  const { slots } = sim.s.player;
  slots[1] = makeStack('metal', TOWER.cost.metal);
  slots[2] = makeStack('parts', TOWER.cost.parts);
  reach(sim, 'tower', spotIn(sim.world, 'tower'), SYSTEMS, 14);
  use(sim, TOWER.hold, SYSTEMS);
}

function makeCure(sim: Sim): void {
  sim.s.player.slots.fill(null);
  for (let n = 0; n < HELPERS.samples; n++) {
    reach(sim, 'sample', spotIn(sim.world, 'sample', n), SYSTEMS, 14);
    use(sim, LAB.sampleHold, SYSTEMS);
  }
  reach(sim, 'lab', spotIn(sim.world, 'lab'), SYSTEMS, 14);
  use(sim, LAB.hold, SYSTEMS);
}

/** Everything the five levels of the base ask for. */
function growBase(sim: Sim): void {
  const { s } = sim;
  const [x, y] = [Math.floor(s.base.x / TILE), Math.floor(s.base.y / TILE)];
  for (let who = 0; who < NAMED; who++) home(sim, who);
  place(sim, 'infirmary', x + 3, y + 8);
  place(sim, 'steelWall', x + 4, y + 9);
  place(sim, 'turret', x + 5, y + 8);
  place(sim, 'garden', x + 7, y + 8);
  place(sim, 'garden', x + 8, y + 8);
  const engine = s.structures.find(st => st?.kind === 'generator')!;
  engine.on = true;
  engine.fuel = 1000;
  play(sim, 20 * SECOND, SYSTEMS);
}

function expectEnding(sim: Sim, seen: readonly Seen[], id: EndingId): void {
  const { s } = sim;
  expect(s.over).toBe('won');
  expect(s.ending).toBe(id);
  expect(s.dialog).toBeNull();
  expect(seen.filter(q => q.type === Ev.Ending).map(q => ENDING_IDS[q.a])).toEqual([id]);
}

describe('the tenth dawn', () => {
  it('evacuation: the tower is repaired and the operator lives in the base', () => {
    const sim = game({ day: 9 });
    repairTower(sim);
    expect(sim.s.story.flags.tower).toBe(1);
    // The mast alone calls nobody.
    expect(possibleEndings(sim.s)).toEqual(['lonely']);
    home(sim, OPERATOR);
    expectEnding(sim, night(sim), 'evacuation');
  });

  it('cure: three samples and the lab', () => {
    const sim = game({ day: 8 });
    makeCure(sim);
    expect(sim.s.story.flags.antidote).toBe(1);
    expectEnding(sim, night(sim), 'cure');
  });

  it('staying: a base of the fifth level with six people', () => {
    const sim = game({ day: 9 });
    growBase(sim);
    expect(sim.s.base.level).toBe(HELPERS.base);
    expect(household(sim.s)).toBe(HELPERS.people);
    // The operator is one of the six, but there is no tower for him.
    expectEnding(sim, night(sim), 'stay');
  });

  it('lonely dawn: none of it', () => {
    const sim = game({ day: 10 });
    expectEnding(sim, night(sim), 'lonely');
  });

  it('lets the player choose when there is more than one way', () => {
    const sim = game({ day: 8 });
    const { s } = sim;
    makeCure(sim);
    repairTower(sim);
    home(sim, OPERATOR);
    const seen = night(sim);
    expect(seen.some(q => q.type === Ev.Ending)).toBe(false);
    expect(s.over).toBe('');
    expect(s.dialog).toMatchObject({ kind: 'ending', options: 2, data: { o0: 'evacuation', o1: 'cure' } });
    tell(sim, { type: 'answer', choice: 5 }, SYSTEMS);
    expect(s.over).toBe('');
    expect(s.dialog?.kind).toBe('ending');
    expectEnding(sim, tell(sim, { type: 'answer', choice: 1 }, SYSTEMS), 'cure');
  });

  it('does not come for the dead, not before its time and never in the endless mode', () => {
    const early = game({ day: 5 });
    night(early, 5);
    expect(early.s.day).toBe(6);
    expect(early.s.over).toBe('');

    const endless = game({ day: 10, mode: 'endless' });
    endless.s.story.flags.antidote = 1;
    night(endless);
    expect(endless.s.day).toBe(11);
    expect(endless.s.over).toBe('');
    expect(endless.s.dialog).toBeNull();

    const dead = game({ day: 10 });
    put(dead, dead.s.base.x + 12, dead.s.base.y);
    skipTo(dead, 460);
    play(dead, 10, SYSTEMS);
    dead.debug.god = false;
    hurtPlayer(dead, 999, Cause.Blast);
    play(dead, 10 * SECOND, SYSTEMS);
    expect(dead.s.over).toBe('dead');
    expect(dead.s.ending).toBe('');
  });
});

describe('epilogue', () => {
  it('has a line for everybody who lives, for the dead and for the dog, in every ending', () => {
    const sim = game({ day: 10 });
    const { s } = sim;
    for (const role of ROLES)
      home(
        sim,
        WHO.findIndex(w => w.role === role),
      );
    s.people[0].state = 'away';
    s.people[1].state = 'gone';
    s.base.wall.push({ who: NAMED + 1, role: 'stranger', day: 4 });
    s.story.flags.dog = 1;
    for (const lang of ['tr', 'en'] as Lang[]) {
      setLang(lang);
      for (const id of ENDING_IDS) {
        s.ending = id;
        const lines = epilogue(s);
        // Whoever left is not told about; the dead come after the living and the dog is last.
        expect(lines).toHaveLength(ROLES.length - 1 + 1 + 1);
        expect(lines.map(l => l.dead).indexOf(true)).toBe(ROLES.length - 1);
        expect(lines.at(-1)?.who).toBe(-1);
        const texts = lines.map(l => t(l.key, l.args));
        for (const [k, l] of lines.entries()) {
          expect(hasText(l.key), l.key).toBe(true);
          expect(texts[k]).not.toMatch(/[{}@]|undefined/);
          if (l.who >= 0) expect(texts[k]).toContain(t(`who.${l.who}.name`));
        }
        expect(new Set(texts).size).toBe(texts.length);
      }
    }
    setLang('tr');
  });
});
