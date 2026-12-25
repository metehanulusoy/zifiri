import { describe, expect, it } from 'vitest';
import { FAR, HELPERS, QUEST_IDS, QUESTS, STEP, type QuestId } from '../../src/data/quests.ts';
import { TRUCK } from '../../src/data/vehicles.ts';
import { WHO } from '../../src/data/who.ts';
import { sees } from '../../src/world/cast.ts';
import { MAP, SIZE, TILE } from '../../src/world/grid.ts';
import { countIn, makeStack } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { TILES } from '../../src/sim/gridmap.ts';
import { SYSTEMS } from '../../src/sim/index.ts';
import { Btn } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { createPerson } from '../../src/sim/people/roster.ts';
import { quest } from '../../src/sim/quest.ts';
import { currentQuest, DID, goalList, questView } from '../../src/sim/quest/view.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { dayLength } from '../../src/sim/time.ts';
import { place } from '../helpers.ts';
import { inTown, play, put, reach, SECOND, skipTo, spotIn, tell, use, type Seen } from './story-kit.ts';

const QUEST: readonly System[] = [clock, interact, quest];
const done = (seen: readonly Seen[]): QuestId[] => seen.filter(q => q.type === Ev.Quest).map(q => QUEST_IDS[q.a]);
/** Goals the notebook crosses out as done. */
const crossed = ({ s }: Sim): QuestId[] =>
  goalList(s)
    .filter(g => g.state === 2)
    .map(g => g.id);

/** Puts this goal on the screen, with everything before it done. */
function turn(sim: Sim, id: QuestId): void {
  const { story } = sim.s;
  story.quest = QUEST_IDS.indexOf(id);
  story.flags[DID] = (1 << story.quest) - 1;
}

/** Middle of the house a piece of furniture stands in. */
function insideOf(sim: Sim, prop: number): { x: number; y: number } {
  const b = sim.world.buildings.find(q => q.id === sim.world.props[prop].building)!;
  return { x: (b.x + b.w / 2) * TILE, y: (b.y + b.l / 2) * TILE };
}

const giftBox = (sim: Sim, id: string): number =>
  [...sim.world.gifts].find(([, found]) => found.some(g => g.id === id))![0];

describe('first day', () => {
  it('leads from the bed to the first morning, one finished step after the other', () => {
    const sim = inTown(SYSTEMS, { seed: 4 });
    const { s, world } = sim;
    const { player: p, zombies: z } = s;
    const all: QuestId[] = [];
    const go = (ticks: number, input: Parameters<typeof play>[3] = {}): void => {
      all.push(...done(play(sim, ticks, SYSTEMS, input)));
    };
    expect(currentQuest(s)).toBe('move');
    go(40, { mx: 1 });
    if (currentQuest(s) === 'move') go(40, { mx: -1 });
    expect(all).toEqual(['move']);

    // The one asleep in the dark garage, seen in the beam from two metres away.
    const first = spotIn(world, 'firstZombie');
    const i = [...z.alive.slice(0, z.n)].findIndex(
      (on, k) => on === 1 && Math.hypot(z.x[k] - first.x, z.y[k] - first.y) < 20,
    );
    expect(i).toBeGreaterThanOrEqual(0);
    expect(p.light.owned).toBe(true);
    const [dx, dy] = [p.x - z.x[i], p.y - z.y[i]];
    const d = Math.hypot(dx, dy);
    put(sim, z.x[i] + (dx / d) * 40, z.y[i] + (dy / d) * 40);
    const aim = { ax: -dx, ay: -dy };
    p.light.on = false;
    go(6, aim);
    expect(questView(sim).action).toBe('light');
    go(1, { ...aim, buttons: Btn.Light });
    go(20, aim);
    expect(all.at(-1)).toBe('light');
    // Then the crowbar, until it lies still.
    put(sim, z.x[i] + (dx / d) * 18, z.y[i] + (dy / d) * 18);
    for (let k = 0; k < 40 && z.alive[i] === 1; k++) {
      go(15, { ax: z.x[i] - p.x, ay: z.y[i] - p.y, buttons: Btn.Fire });
      p.stamina = 100;
    }
    go(8);
    expect(all.at(-1)).toBe('hit');

    // Out of the door and over to the shop.
    const start = spotIn(world, 'start');
    const [ox, oy] = nearestOutdoors(sim, start.x, start.y);
    put(sim, ox, oy);
    go(8);
    expect(all.at(-1)).toBe('door');
    const prop = giftBox(sim, 'pistol');
    const shop = insideOf(sim, prop);
    expect(questView(sim).x).toBeCloseTo(shop.x);
    const [lx, ly] = [90, 60, 30]
      .flatMap(d => [
        [shop.x + d, shop.y],
        [shop.x - d, shop.y],
        [shop.x, shop.y + d],
        [shop.x, shop.y - d],
      ])
      .find(([x, y]) => sees(world, shop.x, shop.y, x, y))!;
    spawnZombie(sim, lx, ly, 'walker', ZState.Sleep);
    put(sim, shop.x, shop.y);
    go(8);
    expect(all.at(-1)).toBe('grocery');
    go(Math.round((STEP.low + 0.3) * SECOND), { buttons: Btn.Crouch });
    expect(all.at(-1)).toBe('sneak');

    // The real cupboard with the real key.
    reach(sim, 'search', world.props[prop], SYSTEMS, 20);
    all.push(...done(use(sim, p.focus!.hold + 0.2, SYSTEMS)));
    expect(all.at(-1)).toBe('search');
    all.push(...done(tell(sim, { type: 'takeAll' }, SYSTEMS)));
    go(8);
    expect(countIn(p.slots, 'pistol')).toBe(1);
    expect(all.at(-1)).toBe('pistol');

    // Boards on the window, then the machines of the base.
    p.box = null;
    go(2 * SECOND);
    expect(currentQuest(s)).toBe('board');
    const key = spotIn(world, 'brokenWindow').n;
    const at = key < TILES ? key : key - TILES;
    place(sim, 'barricade', at % MAP, Math.floor(at / MAP), key < TILES ? 0 : 1);
    go(8);
    expect(all.at(-1)).toBe('board');
    go(2 * SECOND);
    expect(currentQuest(s)).toBe('power');
    const engine = s.structures.find(st => st?.kind === 'generator')!;
    engine.on = true;
    engine.fuel = 100;
    go(8);
    expect(all.at(-1)).toBe('power');
    go(2 * SECOND);
    expect(currentQuest(s)).toBe('beam');
    const lamp = s.structures.find(st => st?.kind === 'projector')!;
    tell(sim, { type: 'aimAt', id: lamp.id, angle: lamp.angle + 0.8 }, SYSTEMS);
    go(60);
    expect(all.at(-1)).toBe('beam');
    expect(currentQuest(s)).toBe('night');

    // The night itself is somebody else's business; here it only has to be won.
    put(sim, start.x, start.y);
    skipTo(sim, 460);
    go(10);
    s.night.home = 999;
    s.t = dayLength(s) - 3;
    go(12);
    expect(s.day).toBe(2);
    expect(all).toEqual(QUEST_IDS.slice(0, 12));
    expect(crossed(sim)).toEqual(all);
    expect(QUESTS[currentQuest(s)].part).toBe('story');
  });

  /** Next free tile under the sky. */
  function nearestOutdoors(sim: Sim, x: number, y: number): [number, number] {
    for (let r = 1; r < 30; r++)
      for (let a = 0; a < 16; a++) {
        const qx = x + Math.cos((a * Math.PI) / 8) * r * TILE;
        const qy = y + Math.sin((a * Math.PI) / 8) * r * TILE;
        if (sim.world.building[Math.floor(qy / TILE) * MAP + Math.floor(qx / TILE)] === 0) return [qx, qy];
      }
    throw new Error('no way out');
  }

  it('passes over no step for which there is something to do', () => {
    const ready: Partial<Record<QuestId, (sim: Sim) => void>> = {
      sneak: sim => spawnZombie(sim, sim.s.base.x + 60, sim.s.base.y, 'walker', ZState.Sleep),
      drive: ({ s }) => s.player.slots.splice(2, 2, makeStack('carBattery'), makeStack('tyre')),
      lab: ({ s }) => Object.assign(s.story.flags, { labOpen: 1, sample1: 1, sample2: 1, sample3: 1 }),
    };
    for (const id of QUEST_IDS) {
      const { part } = QUESTS[id];
      const sim = inTown(SYSTEMS, {
        seed: 4,
        day: part === 'first' ? 1 : 2,
        mode: id === 'onward' ? 'endless' : 'story',
      });
      turn(sim, id);
      ready[id]?.(sim);
      const seen = play(sim, 14, SYSTEMS);
      expect(currentQuest(sim.s)).toBe(id);
      expect(
        seen.some(e => e.type === Ev.Quest),
        id,
      ).toBe(false);
    }
  }, 30_000);

  it('asks for nothing but the night once the first one falls', () => {
    const sim = inTown(QUEST);
    const { s } = sim;
    s.story.quest = QUEST_IDS.indexOf('board');
    skipTo(sim, 449);
    play(sim, 30, QUEST);
    expect(currentQuest(s)).toBe('board');
    skipTo(sim, 450);
    const seen = play(sim, 30, QUEST);
    expect(currentQuest(s)).toBe('night');
    expect(seen.some(e => e.type === Ev.Quest)).toBe(false);
    // Nobody is told that he did what he never got round to.
    expect(crossed(sim)).toEqual([]);
    play(sim, 6 * SECOND, QUEST);
    expect(questView(sim).tip).toBe('tip.night');
  });

  it('shows a hint only to somebody who hesitates, once, and takes it away again', () => {
    const sim = inTown(QUEST);
    const { s } = sim;
    const tip = (): string => questView(sim).tip;
    play(sim, (QUESTS.move.wait - 0.3) * SECOND, QUEST);
    expect(tip()).toBe('');
    play(sim, SECOND, QUEST);
    expect(tip()).toBe('tip.move');
    expect(questView(sim).action).toBe('up');
    play(sim, STEP.shows * SECOND, QUEST);
    expect(tip()).toBe('');
    expect(s.story.seen).toContain('tip.move');
    play(sim, 60 * SECOND, QUEST);
    expect(tip()).toBe('');
  });

  it('names the way to close the window only to somebody who stands before it', () => {
    const sim = inTown(QUEST);
    const { s } = sim;
    s.story.quest = QUEST_IDS.indexOf('board');
    const shop = insideOf(sim, giftBox(sim, 'pistol'));
    put(sim, shop.x, shop.y);
    play(sim, (QUESTS.board.wait + STEP.shows) * SECOND, QUEST);
    expect([currentQuest(s), questView(sim).tip, s.story.seen]).toEqual(['board', '', []]);
    const { x, y } = questView(sim);
    put(sim, x - 40, y);
    play(sim, (QUESTS.board.wait + 0.5) * SECOND, QUEST);
    expect(questView(sim).tip).toBe('tip.board');
  });

  it('keeps the story out of the night', () => {
    const sim = inTown(QUEST, { day: 4 });
    play(sim, 8, QUEST);
    const id = currentQuest(sim.s);
    expect(QUESTS[id].part).toBe('story');
    skipTo(sim, 460);
    play(sim, 60 * SECOND, QUEST);
    expect(questView(sim).tip).toBe('');
    skipTo(sim, 20, 5);
    play(sim, (QUESTS[id].wait + 1) * SECOND, QUEST);
    expect(questView(sim).tip).toBe('tip.' + id);
  });

  it('shows nothing to somebody who knows what he is doing', () => {
    const sim = inTown(QUEST);
    const start = spotIn(sim.world, 'start');
    play(sim, SECOND, QUEST);
    put(sim, start.x + STEP.moved + 4, start.y);
    const seen = play(sim, 8, QUEST);
    expect(done(seen)).toEqual(['move']);
    expect(sim.s.story.seen).not.toContain('tip.move');
    expect(questView(sim).tip).toBe('');
  });

  it('goes on where it was after loading', () => {
    const sim = inTown(QUEST);
    play(sim, 10 * SECOND, QUEST);
    const copy = structuredClone(sim.s);
    expect(copy.story.quest).toBe(sim.s.story.quest);
    expect(copy.story.flags).toEqual(sim.s.story.flags);
  });

  it('is left behind on the second day, without praise for what was not done', () => {
    const sim = inTown(SYSTEMS, { day: 2 });
    const seen = play(sim, 20, SYSTEMS);
    expect(done(seen)).toEqual([]);
    expect(currentQuest(sim.s)).toBe('battery');
  });
});

describe('story goals', () => {
  /** Moves on to one step and lets the rest of the world stay as it is. */
  const at = (id: QuestId, options: Parameters<typeof inTown>[1] = {}): Sim => {
    const sim = inTown(QUEST, { day: 3, ...options });
    sim.s.story.quest = QUEST_IDS.indexOf(id);
    return sim;
  };
  const truck = (sim: Sim): Sim['s']['vehicles'][number] => sim.s.vehicles.find(v => v.kind === 'truck')!;
  const withTruck = (sim: Sim): Sim => {
    if (!truck(sim))
      sim.s.vehicles.push({
        id: 0,
        kind: 'truck',
        x: 0,
        y: 0,
        fuel: 0,
        hasBattery: false,
        hasTyre: false,
        store: [],
      } as unknown as Sim['s']['vehicles'][number]);
    return sim;
  };

  it('repairs the truck part by part and leads to the houses where the parts are', () => {
    const sim = withTruck(at('battery'));
    const { s, world } = sim;
    const view = questView(sim);
    const house = insideOf(sim, giftBox(sim, 'carBattery'));
    const all = [...world.gifts]
      .filter(([, g]) => g.some(q => q.id === 'carBattery'))
      .map(([p]) => insideOf(sim, p));
    expect(all.some(q => Math.hypot(q.x - view.x, q.y - view.y) < 1)).toBe(true);
    expect(house.x).toBeGreaterThan(0);
    s.player.slots[2] = makeStack('carBattery');
    expect(done(play(sim, 7, QUEST))).toEqual(['battery']);
    s.player.slots[3] = makeStack('tyre');
    expect(done(play(sim, 7, QUEST))).toEqual(['tyre']);
    // Both parts are still in the bag: only what is in the truck counts.
    const counted = (): number[] => [questView(sim).have, questView(sim).need];
    truck(sim).fuel = TRUCK.needsFuel;
    expect(counted()).toEqual([1, 3]);
    Object.assign(truck(sim), { hasBattery: true, hasTyre: true });
    expect(counted()).toEqual([3, 3]);
    s.story.flags.truckRuns = 1;
    expect(done(play(sim, 7, QUEST))).toEqual(['drive']);
  });

  it('asks for people, the radio, the tower and somebody who can use it', () => {
    const sim = at('people');
    const { s, world } = sim;
    const operator = WHO.findIndex(w => w.role === 'radio');
    const p = createPerson(sim, operator, spotIn(world, 'person:radio').x, spotIn(world, 'person:radio').y)!;
    expect(questView(sim).x).toBeCloseTo(p.x);
    const cook = createPerson(sim, 0, s.base.x, s.base.y)!;
    cook.state = 'base';
    expect(done(play(sim, 7, QUEST))).toEqual(['people']);
    const st = place(sim, 'radio', Math.floor(s.base.x / TILE) + 1, Math.floor(s.base.y / TILE));
    expect(done(play(sim, 7, QUEST))).toEqual(['radio']);
    // The tower stands in the worst corner of the town, so it waits for the fifth day.
    s.day = FAR.day;
    play(sim, 7, QUEST);
    expect(questView(sim).x).toBeCloseTo(spotIn(world, 'tower').x);
    s.story.flags.tower = 1;
    expect(done(play(sim, 7, QUEST))).toEqual(['tower']);
    expect(currentQuest(s)).toBe('operator');
    p.state = 'base';
    expect(done(play(sim, 7, QUEST))).toEqual(['operator']);
    expect(st.id).toBeGreaterThanOrEqual(0);
  });

  it('does not ask for somebody who is dead', () => {
    const sim = at('operator');
    play(sim, 8, QUEST);
    expect(currentQuest(sim.s)).not.toBe('operator');
  });

  it('counts the samples and ends at a full house', () => {
    const sim = at('samples', { day: 8 });
    const { s } = sim;
    turn(sim, 'samples');
    s.story.flags.sample2 = 1;
    expect([questView(sim).have, questView(sim).need]).toEqual([1, 3]);
    s.story.flags.sample1 = s.story.flags.sample3 = 1;
    expect(done(play(sim, 7, QUEST))).toEqual(['samples']);
    s.story.flags.antidote = 1;
    expect(done(play(sim, 7, QUEST))).toEqual(['lab']);
    expect(currentQuest(s)).toBe('home');
    s.base.level = HELPERS.base;
    for (let who = 0; who < HELPERS.people; who++) createPerson(sim, who, s.base.x, s.base.y)!.state = 'base';
    expect(done(play(sim, 7, QUEST))).toEqual(['home']);
    expect(currentQuest(s)).toBe('last');
    play(sim, 60, QUEST);
    expect(currentQuest(s)).toBe('last');
  });

  it('knows only one goal on the last day, and none that ends the endless mode', () => {
    const story = inTown(QUEST, { day: 10 });
    play(story, 8, QUEST);
    expect(currentQuest(story.s)).toBe('last');
    expect(crossed(story)).toEqual([]);
    const late = at('battery', { day: 10 });
    late.s.story.flags.tower = 1;
    play(late, 8, QUEST);
    expect(currentQuest(late.s)).toBe('last');
    expect(crossed(late)).toEqual(['tower']);
    const endless = at('last', { mode: 'endless', day: 10 });
    turn(endless, 'last');
    play(endless, 8, QUEST);
    expect(currentQuest(endless.s)).toBe('onward');
    expect(goalList(story.s).map(g => g.id)).not.toContain('onward');
    expect(goalList(endless.s).map(g => g.id)).not.toContain('last');
  });

  it('point to a place on the map or to none at all', () => {
    for (const seed of [1, 4]) {
      const sim = inTown(SYSTEMS, { seed });
      for (let q = 0; q < QUEST_IDS.length; q++) {
        sim.s.story.quest = q;
        const v = questView(sim);
        expect(v.id).toBe(QUEST_IDS[q]);
        if (Number.isNaN(v.x)) continue;
        expect(v.x).toBeGreaterThan(0);
        expect(v.x).toBeLessThan(SIZE);
        expect(v.y).toBeGreaterThan(0);
        expect(v.y).toBeLessThan(SIZE);
      }
    }
  });
});
