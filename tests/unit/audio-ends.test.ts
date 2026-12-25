import { describe, expect, it } from 'vitest';
import { def, SOUND_IDS } from '../../src/audio/bank.ts';
import { Rng } from '../../src/core/rng.ts';

describe('the end of a sound', () => {
  it('has faded before the recipe stops', () => {
    for (const id of SOUND_IDS) {
      const d = def(id);
      if (d.loop) continue;
      for (let take = 0; take < d.takes; take++) {
        const sr = d.khz * 1000;
        const x = d.make(sr, new Rng(take, id), take);
        let peak = 0;
        for (const v of x) peak = Math.max(peak, Math.abs(v));
        const last = x.slice(-Math.round(sr * 0.003));
        const level = Math.sqrt(last.reduce((sum, v) => sum + v * v, 0) / last.length) / peak;
        expect(20 * Math.log10(level + 1e-9), `${id} ${take}`).toBeLessThan(-26);
      }
    }
  });
});
