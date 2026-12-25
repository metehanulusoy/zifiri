import { afterEach, describe, expect, it, vi } from 'vitest';
import { pack, unpack } from '../../src/core/save.ts';
import type { Difficulty } from '../../src/data/game.ts';
import { Cause } from '../../src/sim/bus.ts';
import { sealState } from '../../src/sim/create.ts';
import { hurtPlayer } from '../../src/sim/hurt.ts';
import { obey } from '../../src/sim/index.ts';
import type { Command } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { nightBudget } from '../../src/sim/waves.ts';
import { order, run, testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';

const ask = (difficulty: Difficulty, harm: number): Command => ({ type: 'ease', difficulty, harm });
const rules = ({ s }: Sim): [Difficulty, number] => [s.difficulty, s.harm];

describe('the rules of a running game', () => {
  it('are changed by the player and count from then on', () => {
    const sim = testSim();
    const before = nightBudget(sim.s);
    order(sim, ask('easy', 0.7));
    expect(rules(sim)).toEqual(['easy', 0.7]);
    expect(nightBudget(sim.s)).toBeCloseTo(before * 0.7);
    // While the game stands still no tick passes, and a save of that moment already has the new rules.
    const { tick } = sim.s;
    obey(sim, [ask('hard', 0.5)]);
    const kept = unpack(pack(sealState(sim)));
    expect(kept).toMatchObject({ tick, difficulty: 'hard', harm: 0.5 });
  });

  it('spare the player a share of every blow, but nothing of what kills for sure', () => {
    for (const cause of [Cause.Zombie, Cause.Fire, Cause.Crash]) {
      const [full, half] = [1, 0.5].map(harm => {
        const sim = testSim();
        sim.s.harm = harm;
        hurtPlayer(sim, 20, cause);
        return 100 - sim.s.player.hp;
      });
      expect([full, half]).toEqual([20, 10]);
    }
    const sim = testSim();
    sim.s.harm = 0.5;
    sim.s.player.infection = 100;
    run(sim, 2);
    expect(sim.s.player.mode).toBe('dead');
  });

  it('stay within what the game knows', () => {
    const sim = testSim();
    const odd: [unknown, number, number][] = [
      ['godly', 0.3, 0.5],
      ['toString', 0.64, 0.6],
      [undefined, 7, 1],
      [2, -1, 0.5],
      ['', NaN, 0.5],
      [null, Infinity, 0.5],
    ];
    for (const [difficulty, harm, share] of odd) {
      order(sim, ask(difficulty as Difficulty, harm));
      expect(rules(sim), `${String(difficulty)} ${harm}`).toEqual(['normal', share]);
    }
    expect(typeof unpack(pack(sealState(sim)))).toBe('object');
  });

  it('stay as they are for a single life and in the town of the day', () => {
    for (const options of [{ oneLife: true }, { mode: 'daily' }] as const) {
      const sim = testSim(options);
      order(sim, ask('easy', 0.5));
      expect(rules(sim)).toEqual(['normal', 1]);
    }
  });
});

describe('the settings of a running game', () => {
  afterEach(() => vi.unstubAllGlobals());

  const open = (sim: Sim | null): Booth => {
    const b = new Booth(sim);
    b.ui.open('settings');
    b.page.press('tab-play');
    return b;
  };

  it('offer the difficulty and the share of the damage', () => {
    const sim = testSim();
    sim.s.harm = 0.8;
    const b = open(sim);
    expect(b.page.find('set.diff-normal')!.getAttribute('aria-checked')).toBe('true');
    b.page.press('set.diff-easy');
    const slide = b.page.find('harm')!;
    expect(slide.value).toBe('0.8');
    slide.value = '0.5';
    slide.dispatchEvent({ type: 'input' });
    expect(b.sent).toEqual([ask('easy', 0.8), ask('easy', 0.5)]);
  });

  it('say why nothing can be changed where nothing can be changed', () => {
    const said = [{ oneLife: true }, { mode: 'daily', oneLife: true }].map(o => {
      const b = open(testSim(o as Parameters<typeof testSim>[0]));
      expect(b.page.find('set.diff-easy')).toBeNull();
      expect(b.page.find('harm')).toBeNull();
      return b.page.html.querySelector('.desk-group .ctl-more')!.textContent;
    });
    expect(said[0]).toContain('Tek Can');
    expect(said[1]).toContain('Günün Tohumu');
  });

  it('do not speak of a game that is not there', () => {
    expect(open(null).page.find('set.diff-easy')).toBeNull();
  });
});
