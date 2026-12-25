import { describe, expect, it } from 'vitest';
import { DAY, TICKS } from '../../src/data/game.ts';
import { shine, skyColor } from '../../src/render/mood.ts';
import type { GameState } from '../../src/sim/state.ts';
import { clockMinutes, daylight, dayLength } from '../../src/sim/time.ts';
import { testSim } from '../helpers.ts';

const bright = ([r, g, b]: number[]): number => (r * 0.3 + g * 0.59 + b * 0.11) / 255;

/** The day of the state at this time of the clock. */
function at(s: GameState, hour: number, minute = 0): GameState {
  for (let t = DAY.dawn; t < dayLength(s); t += TICKS / 10)
    if (clockMinutes({ ...s, t }) >= hour * 60 + minute) return { ...s, t };
  throw new Error('no such hour');
}

describe('the evening', () => {
  // An ordinary day, a red one and the last.
  it.each([2, 3, 10])('turns the light before the words come, day %i', day => {
    const { s } = testSim({ day });
    const noon = bright(skyColor(at(s, 12)));
    const share = (hour: number, minute = 0): number => bright(skyColor(at(s, hour, minute))) / noon;
    expect(share(14)).toBe(1);
    // Warmer from about a quarter past five on.
    const [r, , b] = skyColor(at(s, 17, 15));
    expect(r - b).toBeGreaterThan(15);
    // Dimmer at six, when the words say so, and clearly dim half an hour later.
    expect(share(18)).toBeLessThan(0.82);
    expect(share(18, 30)).toBeLessThan(0.66);
    expect(share(18, 30)).toBeGreaterThan(0.45);
    expect(shine(at(s, 18, 30))).toBeLessThan(0.5);
  });

  it.each([2, 3, 10])('never jumps and never grows brighter again, day %i', day => {
    const { s } = testSim({ day });
    let last = skyColor(at(s, 14));
    let left = 1;
    for (let { t } = at(s, 14); t < at(s, 23).t; t += TICKS / 4) {
      const now = { ...s, t };
      const sky = skyColor(now);
      sky.forEach((v, i) => expect(Math.abs(v - last[i]), `${clockMinutes(now) / 60}`).toBeLessThan(3));
      expect(bright(sky)).toBeLessThanOrEqual(bright(last) + 1e-9);
      expect(shine(now)).toBeLessThanOrEqual(left);
      expect(left - shine(now)).toBeLessThan(0.03);
      last = sky;
      left = shine(now);
    }
  });

  it('is only for the eye: by the rules the day lasts until six', () => {
    const { s } = testSim({ day: 2 });
    expect(daylight(at(s, 17, 55))).toBe(1);
  });
});
