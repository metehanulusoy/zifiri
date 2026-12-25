import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../src/app/settings.ts';
import { DAY } from '../../src/data/game.ts';
import { Stage, type StageView } from '../../src/render/stage.ts';
import { testSim } from '../helpers.ts';

const view: StageView = {
  settings: { ...defaultSettings(), shake: false },
  calm: true,
  leadX: 0,
  leadY: 0,
  quality: 0,
  plan: null,
  key: 'E',
  text: 1,
  menu: null,
  aim: null,
  fire: 0,
};

describe('snow on the ground', () => {
  const sim = testSim();
  sim.s.t = DAY.dawn + DAY.day / 2;
  sim.s.tick = DAY.dawn;
  sim.s.zombies.alive.fill(0);
  const stage = new Stage(sim);
  stage.resize(320, 180);
  const under = (snow: number): Uint32Array => {
    stage.sky.snow = snow;
    stage.draw(view, 1, 0);
    return stage.out.px.slice();
  };

  /** Shares of the ground that lie bare, that show through and that are white. */
  const shares = (snow: number): number[] => {
    const bare = under(0);
    const now = under(snow);
    const full = under(255);
    const n = [0, 0, 0];
    bare.forEach((c, i) => {
      // Red says most on a green meadow.
      const [from, at, to] = [c & 255, now[i] & 255, full[i] & 255];
      if (to - from < 60) return;
      const share = (at - from) / (to - from);
      n[share < 0.15 ? 0 : share < 0.75 ? 1 : 2]++;
    });
    const all = n[0] + n[1] + n[2];
    return n.map(v => v / all);
  };

  it('frays out towards the bare ground, as thin as it may lie', () => {
    under(0);
    for (const snow of [60, 100, 150]) {
      const [, thin, white] = shares(snow);
      // Thin snow is mostly a veil. Only deep snow is mostly white.
      expect(thin / (thin + white), `${snow}`).toBeGreaterThan(snow < 80 ? 0.4 : 0.12);
    }
  });

  it('still covers nearly everything in the end', () => {
    expect(shares(214)[2]).toBeGreaterThan(0.85);
  });
});
