import { describe, expect, it } from 'vitest';
import { LAB, SAFE, TOWER } from '../../src/data/happenings.ts';
import { Edge, TILE } from '../../src/world/grid.ts';
import { countIn, makeStack } from '../../src/sim/bag.ts';
import { Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { edgeKind } from '../../src/sim/gridmap.ts';
import { digitOf } from '../../src/sim/happenings/safe.ts';
import { interact } from '../../src/sim/interact.ts';
import { quest } from '../../src/sim/quest.ts';
import { samplesFound } from '../../src/sim/quest/tower.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { dayLength } from '../../src/sim/time.ts';
import { place } from '../helpers.ts';
import { inTown, news, play, put, reach, spotIn, tell, use } from './story-kit.ts';

const QUEST: readonly System[] = [clock, interact, quest];

describe('notes', () => {
  it('lie in every town, all twenty, and are read by pressing the key once', () => {
    for (const seed of [1, 2, 3]) {
      const { world } = inTown(QUEST, { seed });
      const found = world.spots.filter(q => q.kind === 'note').map(q => q.n);
      expect([...found].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, k) => k + 1));
    }
    const sim = inTown(QUEST);
    const { s } = sim;
    const q = spotIn(sim.world, 'note');
    put(sim, q.x + 4, q.y + 4);
    play(sim, 5, QUEST);
    expect(s.player.focus?.kind).toBe('note');
    const seen = use(sim, 0.05, QUEST);
    expect(seen.find(e => e.type === Ev.Note)?.a).toBe(q.n);
    expect(s.dialog).toMatchObject({ kind: 'note', id: q.n });
    expect(s.story.notes).toEqual([q.n]);
    tell(sim, { type: 'answer', choice: 0 }, QUEST);
    expect(s.dialog).toBeNull();
    play(sim, 5, QUEST);
    expect(s.player.focus?.kind).not.toBe('note');
  });

  it('three of them hold the number of the safe', () => {
    const sim = inTown(QUEST);
    const { s, world } = sim;
    for (const q of world.spots.filter(k => k.kind === 'note')) {
      put(sim, q.x + 3, q.y);
      play(sim, 5, QUEST);
      use(sim, 0.05, QUEST);
      const k = (SAFE.notes as readonly number[]).indexOf(q.n);
      expect(s.dialog?.data, `note ${q.n}`).toEqual(k < 0 ? {} : { digit: digitOf(s, k) });
      s.dialog = null;
    }
    expect(s.story.notes).toHaveLength(20);
    expect(s.player.stats.notes).toBe(20);
  });
});

describe('radio, tower and lab', () => {
  const near = (sim: Sim, kind: string, n = 0): void => reach(sim, kind, spotIn(sim.world, kind, n), QUEST, 14);

  it('has news and the weather for every day, and nothing to say without power', () => {
    const sim = inTown(QUEST);
    const { s } = sim;
    tell(sim, { type: 'radio' }, QUEST);
    expect(news(sim).at(-1)).toBe('event.radio.none');
    const st = place(sim, 'radio', Math.floor(s.base.x / TILE) + 1, Math.floor(s.base.y / TILE));
    tell(sim, { type: 'radio' }, QUEST);
    expect(news(sim).at(-1)).toBe('event.radio.off');
    st.powered = true;
    for (let day = 1; day <= 14; day++) {
      s.day = day;
      s.mode = day > 10 ? 'endless' : 'story';
      tell(sim, { type: 'radio' }, QUEST);
      expect(s.dialog?.kind).toBe('radio');
      expect(s.dialog?.data.day).toMatch(day > 10 ? /^event\.radio\.more\.[0-5]$/ : `event.radio.day.${day}`);
      expect(s.dialog?.data.sky).toBe(s.sky.tomorrow);
      expect(s.story.flags.heard).toBe(day);
      tell(sim, { type: 'answer', choice: 0 }, QUEST);
      expect(s.dialog).toBeNull();
    }
  });

  it('the tower costs twenty metal and eight parts and is repaired once', () => {
    expect(TOWER.cost).toEqual({ metal: 20, parts: 8 });
    const sim = inTown(QUEST, { day: 5 });
    const { s } = sim;
    near(sim, 'tower');
    use(sim, TOWER.hold, QUEST);
    expect(news(sim).at(-1)).toBe('event.do.towerNeed');
    expect(s.story.flags.tower).toBeUndefined();
    s.player.slots[1] = makeStack('metal', 30);
    s.player.slots[2] = makeStack('parts', 9);
    play(sim, 5, QUEST);
    use(sim, TOWER.hold / 2, QUEST);
    expect(s.story.flags.tower).toBeUndefined();
    // What was done before a blow counts.
    const seen = use(sim, TOWER.hold / 2 + 0.1, QUEST);
    expect(s.story.flags.tower).toBe(1);
    expect(countIn(s.player.slots, 'metal')).toBe(10);
    expect(countIn(s.player.slots, 'parts')).toBe(1);
    expect(seen.some(q => q.type === Ev.Noise)).toBe(true);
    play(sim, 5, QUEST);
    expect(s.player.focus?.kind).not.toBe('tower');
  });

  it('three samples make one cure, and a lost one comes back the next morning', () => {
    const sim = inTown(QUEST, { day: 8 });
    const { s } = sim;
    s.player.slots.fill(null);
    for (let n = 0; n < 3; n++) {
      near(sim, 'sample', n);
      use(sim, LAB.sampleHold, QUEST);
      expect(samplesFound(s)).toBe(n + 1);
    }
    near(sim, 'lab');
    const lost = s.player.slots.findIndex(q => q?.id === 'sample2');
    s.player.slots[lost] = null;
    play(sim, 5, QUEST);
    use(sim, 0.05, QUEST);
    expect(news(sim).at(-1)).toBe('event.do.labNeed');
    s.t = dayLength(s) - 2;
    play(sim, 6, QUEST);
    expect(samplesFound(s)).toBe(2);
    near(
      sim,
      'sample',
      sim.world.spots.filter(q => q.kind === 'sample').findIndex(q => q.n === 2),
    );
    use(sim, LAB.sampleHold, QUEST);
    near(sim, 'lab');
    use(sim, LAB.hold, QUEST);
    expect(s.story.flags.antidote).toBe(1);
    expect(countIn(s.player.slots, 'cure')).toBe(1);
    for (const id of ['sample1', 'sample2', 'sample3'] as const) expect(countIn(s.player.slots, id)).toBe(0);
    s.t = dayLength(s) - 2;
    play(sim, 6, QUEST);
    expect(samplesFound(s)).toBe(3);
  });

  it('the lab stays shut until the eighth day', () => {
    for (const day of [7, 8]) {
      const sim = inTown(QUEST, { day });
      const doors = sim.world.spots.filter(q => q.kind === 'labDoor').map(q => edgeKind(sim.world, q.n));
      expect(doors.length).toBeGreaterThan(0);
      for (const kind of doors) expect(kind === Edge.Door, `day ${day}`).toBe(day === 8);
      if (day === 8) continue;
      sim.s.t = dayLength(sim.s) - 2;
      play(sim, 6, QUEST);
      expect(news(sim)).toContain('event.lab.open');
      expect(edgeKind(sim.world, spotIn(sim.world, 'labDoor').n)).toBe(Edge.Door);
    }
  });
});
