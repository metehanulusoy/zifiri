import { describe, expect, it } from 'vitest';
import { LIGHTS } from '../../src/data/player.ts';
import { LIGHT_RULE } from '../../src/data/zombies.ts';
import { ruleFall } from '../../src/render/lightmap.ts';

const lamps = Object.entries(LIGHTS).map(([kind, def]) => ({ kind, peak: def.peak }));

describe('what the light of a lamp looks like', () => {
  it.each(lamps)('$kind fades from its middle to its end', ({ peak }) => {
    const fall = ruleFall(peak);
    for (let i = 1; i < fall.length; i++) expect(fall[i]).toBeLessThanOrEqual(fall[i - 1]);
    expect(fall[fall.length - 1]).toBeCloseTo(0, 5);
  });

  it.each(lamps.filter(l => l.peak > LIGHT_RULE.bright))(
    '$kind has a step exactly where the dead stop being slow',
    ({ peak }) => {
      const fall = ruleFall(peak);
      const end = fall.length - 1;
      // The rule: level = peak * (1 - 0.85 * q), with q as the square of the distance.
      const border = Math.floor(((1 - LIGHT_RULE.bright / peak) / 0.85) * end);
      expect(fall[border] / fall[border + 1]).toBeGreaterThan(1.3);
      expect(fall[0] / fall[border]).toBeGreaterThanOrEqual(1);
    },
  );

  it('keeps even the middle of a floodlight well below daylight', () => {
    for (const { peak } of lamps) expect(ruleFall(peak)[0]).toBeLessThan(0.75);
  });
});
