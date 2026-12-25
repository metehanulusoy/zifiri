import { describe, expect, it } from 'vitest';
import { defaultSettings, type ActionId } from '../../src/app/settings.ts';
import { DAY } from '../../src/data/game.ts';
import { LESSON, LESSON_IDS, LESSONS, type LessonId } from '../../src/data/lessons.ts';
import { QUEST_IDS } from '../../src/data/quests.ts';
import { story as en } from '../../src/i18n/en/story.ts';
import { story as tr } from '../../src/i18n/tr/story.ts';
import { nameFor } from '../../src/input/names.ts';
import { Btn } from '../../src/sim/input.ts';
import { quest } from '../../src/sim/quest.ts';
import { lessonNow, questView } from '../../src/sim/quest/view.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { ZState } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { TILE } from '../../src/world/grid.ts';
import { HOUSE, place, run, testSim } from '../helpers.ts';

const SYSTEMS = [quest];
const NIGHT = QUEST_IDS.indexOf('night');
const NOON = 200 * 60;

/** A player at home on the first day, past the lessons of the garage. */
function atHome(): Sim {
  const sim = testSim({}, SYSTEMS);
  sim.debug.god = true;
  sim.s.story.quest = NIGHT;
  sim.s.t = NOON;
  // Said first of all in this house and in the yard.
  sim.s.story.seen.push('tip.bench', 'tip.turn');
  return sim;
}

/** Somebody who is after the player, so many pixels away. */
function hunter(sim: Sim, dx: number, dy = 0): number {
  const { player: p, zombies: z } = sim.s;
  const i = spawnZombie(sim, p.x + dx, p.y + dy, 'walker', ZState.Chase);
  z.prey[i] = 0;
  return i;
}

const look = (sim: Sim, buttons = 0): LessonId | null => {
  run(sim, 6, { buttons }, SYSTEMS);
  return lessonNow(sim.s);
};
const seconds = (sim: Sim, n: number): void => run(sim, n * 60, {}, SYSTEMS);

describe('what is told only once', () => {
  it('has a short sentence in both languages, and a control on every device', () => {
    for (const id of LESSON_IDS) {
      for (const text of [tr, en] as Record<string, string>[]) {
        expect(text['tip.' + id], id).toBeTruthy();
        for (const key of ['tip.' + id, `tip.${id}.touch`])
          if (text[key]) expect(text[key].split(/\s+/).length, `${key}: ${text[key]}`).toBeLessThanOrEqual(8);
      }
      const { key } = LESSONS[id];
      if (!key) continue;
      for (const device of ['keyboard', 'pad', 'touch'] as const)
        expect(nameFor(device, key as ActionId, defaultSettings('tr'), false, 'Xbox 360 Controller'), id).not.toBe(
          '',
        );
    }
  });

  it('comes at the first moment in which it helps, stays to be read and never comes back', () => {
    const sim = atHome();
    expect(look(sim)).toBe(null);
    sim.s.player.infection = 10;
    expect(look(sim)).toBe('bite');
    expect(questView(sim).tip).toBe('tip.bite');
    seconds(sim, LESSON.shows - 1);
    expect(lessonNow(sim.s)).toBe('bite');
    seconds(sim, 2);
    expect(lessonNow(sim.s)).toBe(null);
    seconds(sim, LESSON.pause * 2);
    expect(lessonNow(sim.s)).toBe(null);
  });

  it('leaves a silence before the next one, except in danger', () => {
    const sim = atHome();
    sim.s.player.infection = 10;
    look(sim);
    seconds(sim, LESSON.shows + 1);
    // An eye at the rim of the picture can wait a little.
    const i = hunter(sim, 220);
    expect(look(sim)).toBe(null);
    seconds(sim, LESSON.pause);
    expect(lessonNow(sim.s)).toBe('eyes');
    // Two at arm's length cannot.
    sim.s.zombies.x[i] = sim.s.player.x + 18;
    hunter(sim, -18);
    seconds(sim, LESSON.shows);
    expect(look(sim)).toBe('shove');
    expect(questView(sim).action).toBe('alt');
  });

  it('takes the words of a fight away with its reason, once they could be read', () => {
    const sim = atHome();
    sim.s.story.seen.push('tip.run');
    for (const [dx, dy] of [
      [18, 0],
      [-18, 0],
      [0, 20],
    ])
      hunter(sim, dx, dy);
    expect(look(sim)).toBe('roll');
    sim.s.zombies.n = 0;
    expect(look(sim)).toBe('roll');
    seconds(sim, LESSON.read + 0.5);
    expect(lessonNow(sim.s)).toBe(null);
  });

  it('says nothing to whoever does it without being told', () => {
    const sim = atHome();
    sim.s.story.seen.push('tip.run');
    hunter(sim, 18);
    look(sim, Btn.Alt);
    hunter(sim, -18);
    expect(look(sim)).toBe(null);
    // A third one: now it is about getting out.
    hunter(sim, 0, 20);
    expect(look(sim)).toBe('roll');
  });

  it('surrounds nobody who stands behind his own walls', () => {
    const sim = atHome();
    const { player: p } = sim.s;
    Object.assign(p, { x: (HOUSE.x + 3.5) * TILE, y: (HOUSE.y + HOUSE.l) * TILE - 9 });
    place(sim, 'barricade', HOUSE.x + 3, HOUSE.y + HOUSE.l);
    for (const dx of [-6, 0, 6]) hunter(sim, dx, 18);
    expect(look(sim)).toBe(null);
    for (const dx of [-14, 14]) hunter(sim, dx, 0);
    hunter(sim, 0, -14);
    expect(look(sim)).toBe('roll');
  });

  it('does not tell a driver what only feet can do, nor take his brake for a roll', () => {
    const sim = atHome();
    sim.s.player.mode = 'drive';
    for (const dx of [15, -15, 20]) hunter(sim, dx);
    expect(look(sim, Btn.Roll)).toBe(null);
    sim.s.player.mode = 'free';
    expect(look(sim)).toBe('roll');
  });

  it('reminds of the switch when the horde comes and the lamps still rest', () => {
    const sim = atHome();
    const { s } = sim;
    Object.assign(s.player, { x: s.base.x, y: s.base.y });
    place(sim, 'generator', HOUSE.x + 1, HOUSE.y + 9, 0, { fuel: 20, on: true });
    s.t = NIGHT_START + 60;
    s.base.resting = [1];
    s.night.waves = [{ at: 0, budget: 1, ways: [0], state: 2 }];
    // The yard is empty: dark is right.
    seconds(sim, 5);
    expect(lessonNow(s)).not.toBe('lampsOn');
    s.night.waves.push({ at: 0, budget: 1, ways: [0], state: 1 });
    expect(look(sim)).toBe('lampsOn');
    expect(questView(sim).action).toBe('master');
    // It stays until it is done.
    seconds(sim, LESSON.shows * 2);
    expect(lessonNow(s)).toBe('lampsOn');
    s.base.resting = [];
    look(sim);
    expect(lessonNow(s)).toBe(null);
  });

  it('does not talk over the hint of the goal, but over it when three stand around the player', () => {
    const sim = atHome();
    // The goal has something to say about the night.
    sim.s.t = NIGHT_START + 60;
    seconds(sim, 5);
    expect(questView(sim).tip).toBe('tip.night');
    sim.s.player.infection = 10;
    look(sim);
    expect(questView(sim).tip).toBe('tip.night');
    for (const x of [18, -18, 24]) hunter(sim, x);
    look(sim);
    expect(questView(sim).tip).toBe('tip.roll');
  });

  it('speaks of a sleeper only when the player can see him', () => {
    const sim = atHome();
    const { player: p, zombies: z } = sim.s;
    sim.s.story.quest = QUEST_IDS.indexOf('grocery');
    sim.s.story.seen.push('tip.eyes');
    // Beyond the wall of the house, and as far away inside of it.
    const wall = (HOUSE.x + HOUSE.w) * TILE;
    [p.x, p.y] = [wall - 24, (HOUSE.y + HOUSE.l / 2) * TILE + 8];
    const i = spawnZombie(sim, wall + 24, p.y, 'walker', ZState.Sleep);
    expect(look(sim), 'behind the wall').not.toBe('sneak');
    z.x[i] = p.x - 48;
    expect(look(sim), 'in sight').toBe('sneak');
  });

  it('tells on a quiet way by day how to look behind a wall', () => {
    const sim = atHome();
    const { s } = sim;
    s.story.seen = ['tip.bench', 'tip.map'];
    // Not while somebody is after him.
    const i = hunter(sim, 200);
    expect(look(sim)).toBe('eyes');
    s.zombies.alive[i] = 0;
    seconds(sim, LESSON.shows + LESSON.pause + 1);
    expect(lessonNow(s)).toBe('turn');
    expect(questView(sim).action).toBe('turnRight');
  });

  it('tells by day when the first night falls, and the clock agrees', () => {
    const sim = atHome();
    expect(questView(sim).key).toBe('quest.night.day');
    for (const text of [tr, en] as Record<string, string>[])
      expect(text['quest.night.day']).toMatch(new RegExp(`${DAY.hours[3]}[.:]00`));
    sim.s.t = NIGHT_START;
    expect(questView(sim).key).toBe('quest.night');
  });
});
