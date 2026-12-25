import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAFE } from '../../src/data/happenings.ts';
import { digitOf } from '../../src/sim/happenings/safe.ts';
import { keyName } from '../../src/ui/keys.ts';
import { spotsOf } from '../../src/sim/happenings/place.ts';
import { testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';

describe('the slip about the safe', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const notes = (flags: Record<string, number>, read: number[] = []): string => {
    const sim = testSim();
    if (spotsOf(sim.world, 'safe').length === 0)
      sim.world.spots.push({ kind: 'safe', x: 1700, y: 1700, n: 0 } as never);
    Object.assign(sim.s.story.flags, flags);
    sim.s.story.notes.push(...read);
    const b = new Booth(sim);
    b.ui.open('notebook');
    b.page.press('tab-notes');
    return b.page.body.textContent;
  };

  it('stays in the notebook from the news until the safe is open', () => {
    expect(notes({})).not.toContain('Kooperatifin kasası');
    expect(notes({ safeNews: 1 })).toContain('Kooperatifin kasası');
    expect(notes({ safeNews: 1, safe: 1 })).not.toContain('Kooperatifin kasası');
  });

  it('adds up the digits that were found', () => {
    const sim = testSim();
    const known = digitOf(sim.s, 1);
    expect(notes({}, [SAFE.notes[1]])).toContain(`_\u00a0${known}\u00a0_`);
  });
});

describe('the names of keys on their page', () => {
  it('tell the two keys apart that carry the same word', () => {
    expect(['ShiftLeft', 'ShiftRight', 'ControlLeft', 'KeyC'].map(keyName)).toEqual([
      'Sol Shift',
      'Sağ Shift',
      'Sol Ctrl',
      'C',
    ]);
  });
});
