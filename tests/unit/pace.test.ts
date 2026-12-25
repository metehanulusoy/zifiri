import { describe, expect, it } from 'vitest';
import { pace } from '../../src/app/pace.ts';
import { DAY, DIFFICULTY, type Difficulty } from '../../src/data/game.ts';
import { createState } from '../../src/sim/create.ts';
import type { GameState } from '../../src/sim/state.ts';

const game = (difficulty: Difficulty): GameState => createState({ seed: 1, mode: 'story', difficulty });

describe('the pace of the game', () => {
  it('gives an easy game time while the hands are full', () => {
    const s = game('easy');
    const slow = DIFFICULTY.easy.buildSpeed;
    expect(slow).toBeLessThan(0.5);
    expect(pace(s, 1, 'bag', false)).toBe(slow);
    expect(pace(s, 1, 'build', false)).toBe(slow);
    expect(pace(s, 1, null, true)).toBe(slow);
    expect(pace(s, 0.8, 'bag', false)).toBeCloseTo(0.8 * slow);
  });

  it('goes on as usual behind every other page and on every other difficulty', () => {
    for (const page of [null, 'map', 'notebook', 'switches', 'radio', 'trade'])
      expect(pace(game('easy'), 1, page, false)).toBe(1);
    for (const level of ['normal', 'hard', 'nightmare'] as const)
      for (const page of ['bag', 'build', null]) expect(pace(game(level), 1, page, true)).toBe(1);
  });

  it('runs faster only for somebody in bed', () => {
    const s = game('normal');
    s.player.mode = 'sleep';
    expect(pace(s, 1, null, false)).toBe(DAY.sleepSpeed);
  });
});
