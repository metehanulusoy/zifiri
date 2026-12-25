import { describe, expect, it } from 'vitest';
import { infect } from '../../src/sim/people/bite.ts';
import { Bite } from '../../src/sim/people/roster.ts';
import { talkTo } from '../../src/sim/people/talk.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Person } from '../../src/sim/state.ts';
import { chest, nextDawn, resident, shut, spoken, start, tell, tick, whoIs } from './people-kit.ts';

/** Somebody at home with fresh teeth marks, and one pill in the chest. */
function bitten(hides: boolean): { sim: Sim; p: Person } {
  const sim = start();
  shut(sim);
  chest(sim, { antibiotic: 1, food: 9, water: 9 });
  const p = resident(sim, whoIs('cook'));
  tick(sim, 2);
  infect(sim, p, hides);
  return { sim, p };
}

/** Asks and gives the pill. What is said then is the last thing anybody says. */
function treat(sim: Sim, p: Person): string {
  for (let k = 0; k < 5 && sim.s.dialog?.kind !== 'bitten'; k++) {
    talkTo(sim, p);
    tick(sim, 1);
  }
  expect(sim.s.dialog?.data.c0).toBe('treat');
  tell(sim, { type: 'answer', choice: 0 });
  expect(p.bite).toBe(Bite.None);
  return spoken(sim.s).at(-1)!;
}

describe('thanks for the pill', () => {
  it('are plain when the bite was told at once', () => {
    const { sim, p } = bitten(false);
    expect(treat(sim, p)).toBe('people.thanks.0');
  });

  it('come with a word of regret after an excuse', () => {
    const { sim, p } = bitten(true);
    expect(treat(sim, p)).toBe('people.thanks.1');
    expect(spoken(sim.s).some(k => k.startsWith('people.sign.'))).toBe(true);
  });

  it('and after the doctor has found it under a bandage', () => {
    const { sim, p } = bitten(true);
    resident(sim, whoIs('doctor'));
    nextDawn(sim);
    tick(sim, 2);
    expect(p.bite).toBe(Bite.Known);
    expect(treat(sim, p)).toBe('people.thanks.1');
  });
});
