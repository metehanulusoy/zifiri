import { describe, expect, it } from 'vitest';
import { pack, unpack } from '../../src/core/save.ts';
import { HAPPENING, HAPPENINGS, LAB, SAFE, type Happening } from '../../src/data/happenings.ts';
import { WHO } from '../../src/data/who.ts';
import { generateTown } from '../../src/world/town.ts';
import { achievements } from '../../src/sim/achievements.ts';
import { clock } from '../../src/sim/clock.ts';
import { openSim, sealState } from '../../src/sim/create.ts';
import { fields } from '../../src/sim/fields.ts';
import { happenings } from '../../src/sim/happenings.ts';
import { entry, Stage } from '../../src/sim/happenings/plan.ts';
import { safeCode } from '../../src/sim/happenings/safe.ts';
import { interact } from '../../src/sim/interact.ts';
import { createPerson } from '../../src/sim/people/roster.ts';
import { quest } from '../../src/sim/quest.ts';
import { lastDawn } from '../../src/sim/quest/endings.ts';
import { sky } from '../../src/sim/sky.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { isRed } from '../../src/sim/time.ts';
import {
  dayOf,
  inTown,
  news,
  only,
  play,
  power,
  put,
  reach,
  SECOND,
  skipTo,
  spotIn,
  tell,
  until,
  use,
} from './story-kit.ts';

const ALL: readonly System[] = [clock, sky, interact, fields, happenings, quest, achievements];

/** Through the real container and into a fresh town, as the title screen does it. */
function reload(sim: Sim): Sim {
  const saved = unpack(pack(sealState(sim)));
  if (typeof saved === 'string') throw new Error(`The saved game is ${saved}`);
  const next = openSim(saved, generateTown(saved.seed), ALL, false);
  next.debug.god = true;
  return next;
}

describe('a saved game', () => {
  const firstDay = (kind: Happening): number => {
    const { days, calmOnly } = HAPPENING[kind];
    return calmOnly && isRed(days[0]) ? days[0] + 1 : days[0];
  };

  it.each(HAPPENINGS)('goes on with %s, whether it was announced or already there', kind => {
    const run = (load: boolean): unknown => {
      let { sim } = dayOf(kind, firstDay(kind), ALL);
      if (kind === 'fuse') power(sim);
      for (const stage of [Stage.Told, Stage.Acting]) {
        until(sim, entry(sim.s, kind)!, stage, ALL);
        if (load) sim = reload(sim);
        play(sim, 4 * SECOND, ALL);
      }
      const { s } = sim;
      return { events: s.story.events, news: s.news, flags: s.story.flags, weather: s.sky.now, fuse: s.base.fuse };
    };
    expect(run(true)).toEqual(run(false));
  });

  it('keeps the page that is open, the safe and the last question', () => {
    let sim = inTown(ALL, { day: 2 }, s => only(s, 2));
    skipTo(sim, 60);
    const read = sim.world.spots.filter(q => q.kind === 'note').find(q => q.n === SAFE.notes[0])!;
    put(sim, read.x + 3, read.y);
    play(sim, 5, ALL);
    use(sim, 0.05, ALL);
    expect(sim.s.dialog?.kind).toBe('note');
    const page = structuredClone(sim.s.dialog);
    sim = reload(sim);
    expect(sim.s.dialog).toEqual(page);
    tell(sim, { type: 'answer', choice: 0 }, ALL);
    expect(sim.s.dialog).toBeNull();

    reach(sim, 'safe', spotIn(sim.world, 'safe'), ALL, 18);
    use(sim, SAFE.hold, ALL);
    sim = reload(sim);
    expect(sim.s.dialog).toMatchObject({ kind: 'safe', data: { d0: Number(String(safeCode(sim.s))[0]), d1: -1 } });
    tell(sim, { type: 'answer', choice: safeCode(sim.s) }, ALL);
    expect(sim.s.story.flags.safe).toBe(1);
    sim = reload(sim);
    play(sim, 5, ALL);
    // An open safe stays open.
    expect(sim.s.player.focus?.kind).not.toBe('safe');

    sim.s.story.flags.antidote = sim.s.story.flags.tower = 1;
    const operator = WHO.findIndex(w => w.role === 'radio');
    createPerson(sim, operator, sim.s.base.x, sim.s.base.y)!.state = 'base';
    lastDawn(sim, 10);
    sim = reload(sim);
    expect(sim.s.dialog).toMatchObject({ kind: 'ending', data: { o0: 'evacuation', o1: 'cure' } });
    tell(sim, { type: 'answer', choice: 0 }, ALL);
    expect(sim.s.ending).toBe('evacuation');
  });

  it('remembers what was collected and what has been said', () => {
    let sim = inTown(ALL, { day: 8 }, s => only(s, 8));
    skipTo(sim, 60);
    sim.s.player.slots.fill(null);
    reach(sim, 'sample', spotIn(sim.world, 'sample', 1), ALL, 14);
    use(sim, LAB.sampleHold, ALL);
    sim.s.story.flags.dog = 1;
    play(sim, 2 * SECOND, ALL);
    const before = { story: structuredClone(sim.s.story), told: news(sim), won: [...sim.s.achievements] };
    expect(before.won).toEqual(['dog']);
    sim = reload(sim);
    expect({ story: sim.s.story, told: news(sim), won: sim.s.achievements }).toEqual(before);
    reach(sim, 'sample', spotIn(sim.world, 'sample', 0), ALL, 14);
    play(sim, 10 * SECOND, ALL);
    // Nothing is announced twice.
    expect(news(sim).filter(k => k === 'ach.got')).toHaveLength(1);
  });
});
