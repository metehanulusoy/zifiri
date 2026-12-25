import { describe, expect, it } from 'vitest';
import { QUEST_IDS, type QuestId } from '../../src/data/quests.ts';
import { clock } from '../../src/sim/clock.ts';
import { interact } from '../../src/sim/interact.ts';
import { containerOf, loot } from '../../src/sim/loot.ts';
import { quest } from '../../src/sim/quest.ts';
import { currentQuest, goalList, questView } from '../../src/sim/quest/view.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { MAP, TILE } from '../../src/world/grid.ts';
import { inTown, play, put, SECOND, spotIn } from './story-kit.ts';

const SYSTEMS = [clock, interact, loot, quest];

const crossed = ({ s }: Sim): QuestId[] =>
  goalList(s)
    .filter(g => g.state === 2)
    .map(g => g.id);

const houseAt = (sim: Sim, x: number, y: number): number =>
  sim.world.building[Math.floor(y / TILE) * MAP + Math.floor(x / TILE)];

/** Under the open sky, a few steps from the bed. */
function yard(sim: Sim): { x: number; y: number } {
  const { x, y } = spotIn(sim.world, 'start');
  for (let r = 1; r < 30; r++)
    for (let a = 0; a < 16; a++) {
      const at = {
        x: x + Math.cos((a * Math.PI) / 8) * r * TILE,
        y: y + Math.sin((a * Math.PI) / 8) * r * TILE,
      };
      if (houseAt(sim, at.x, at.y) === 0) return at;
    }
  throw new Error('no way out');
}

/** The first day, with this step on the screen. */
function on(id: QuestId): Sim {
  const sim = inTown(SYSTEMS);
  sim.s.story.quest = QUEST_IDS.indexOf(id);
  return sim;
}

describe('a goal is crossed out by what was done and by nothing else', () => {
  it('does not take a drawer at home for the shelves of the shop', () => {
    const sim = on('grocery');
    const { s, world } = sim;
    const home = houseAt(sim, s.base.x, s.base.y);
    const drawer = world.props.findIndex((p, i) => p.building === home && containerOf(world, i) !== null);
    expect(drawer).toBeGreaterThanOrEqual(0);
    s.boxes.set(drawer, { items: [], day: 1 });
    s.player.stats.searched = 3;
    play(sim, 30, SYSTEMS);
    expect(currentQuest(s)).toBe('grocery');
    s.story.quest = QUEST_IDS.indexOf('search');
    play(sim, 30, SYSTEMS);
    expect(currentQuest(s)).toBe('search');
    expect(crossed(sim)).toEqual([]);
  });

  it('tells beside the way how to pass a sleeper, and still asks for the shop', () => {
    const sim = on('grocery');
    const { s } = sim;
    const at = yard(sim);
    put(sim, at.x, at.y);
    spawnZombie(sim, at.x + 70, at.y, 'walker', ZState.Sleep);
    play(sim, 12, SYSTEMS);
    expect(currentQuest(s)).toBe('grocery');
    expect([questView(sim).tip, questView(sim).action]).toEqual(['tip.sneak', 'crouch']);
    // Once is enough, and nobody praises him for it before he has done it.
    play(sim, 40 * SECOND, SYSTEMS);
    expect(questView(sim).tip).not.toBe('tip.sneak');
    expect(s.story.seen).toContain('tip.sneak');
    expect(crossed(sim)).toEqual([]);
  });

  it('says nothing about sleepers to somebody who is already creeping past one', () => {
    const sim = on('grocery');
    const at = yard(sim);
    put(sim, at.x, at.y);
    spawnZombie(sim, at.x + 70, at.y, 'walker', ZState.Sleep);
    sim.s.player.crouch = true;
    play(sim, 2 * SECOND, SYSTEMS);
    sim.s.player.crouch = false;
    play(sim, 12, SYSTEMS);
    expect(questView(sim).tip).not.toBe('tip.sneak');
  });

  it('passes over the light for whoever struck in the dark, and over the one he left behind', () => {
    const sim = on('light');
    const { s } = sim;
    s.player.light.on = false;
    // Somebody else came in and died; the one of the garage is still there.
    const garage = spotIn(sim.world, 'firstZombie');
    spawnZombie(sim, garage.x, garage.y, 'walker', ZState.Sleep);
    s.player.stats.kills = 1;
    play(sim, 12, SYSTEMS);
    expect(currentQuest(s)).toBe('hit');
    const { x, y } = questView(sim);
    put(sim, x + 900, y);
    play(sim, 12, SYSTEMS);
    expect(QUEST_IDS.indexOf(currentQuest(s))).toBeGreaterThan(QUEST_IDS.indexOf('hit'));
    expect(crossed(sim)).not.toContain('light');
    expect(crossed(sim)).not.toContain('hit');
  });

  it('asks for quiet in the shop only while somebody sleeps there', () => {
    const sim = on('grocery');
    const { x, y } = questView(sim);
    put(sim, x, y);
    play(sim, 30, SYSTEMS);
    expect(currentQuest(sim.s)).toBe('search');
    expect(crossed(sim)).toEqual(['grocery']);
  });
});
