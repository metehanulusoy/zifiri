import { describe, expect, it } from 'vitest';
import { WAVES } from '../../src/data/nights.ts';
import { LIGHT_RULE, ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { Ev } from '../../src/sim/bus.ts';
import { lampLight } from '../../src/sim/light.ts';
import { nextWave, nightBudget } from '../../src/sim/waves.ts';
import { place, run } from '../helpers.ts';
import { dusk, NIGHT } from './night-kit.ts';

describe('waves', () => {
  it('warns eight seconds before every wave and shows from where', () => {
    const sim = dusk(1);
    const starts: number[] = [];
    const warns: number[] = [];
    for (let k = 0; k < 215 * 60; k++) {
      run(sim, 1, {}, NIGHT);
      const { bus } = sim;
      for (let e = 0; e < bus.n; e++) {
        if (bus.type[e] === Ev.WaveWarn) warns.push(k);
        if (bus.type[e] === Ev.WaveStart) starts.push(k);
      }
      bus.clear();
    }
    expect(starts).toHaveLength(5);
    expect(warns).toHaveLength(10);
    starts.forEach((t, k) => expect((t - warns[k * 2]) / 60).toBeCloseTo(WAVES.warn, 0));
  });

  it('is expected eight seconds ahead, and earlier with somebody at the radio', () => {
    const sim = dusk(4);
    run(sim, 60, {}, NIGHT);
    const { night, story } = sim.s;
    for (const w of night.waves) w.state = 0;
    story.flags.radioHint = 0;
    expect(nextWave(sim.s)).toBeUndefined();
    story.flags.radioHint = 1;
    expect(nextWave(sim.s)).toBe(night.waves[0]);
    night.waves[0].state = 2;
    expect(nextWave(sim.s)).toBe(night.waves[1]);
    story.flags.radioHint = 0;
    night.waves[1].state = 1;
    expect(nextWave(sim.s)).toBe(night.waves[1]);
  });

  it('sends more when the base shines', () => {
    const size = (lamps: number): number => {
      const sim = dusk(8);
      for (let k = 0; k < lamps; k++) place(sim, 'projector', 96 + k * 3, 112, 0, { powered: true, on: true });
      run(sim, 200 * 60, {}, NIGHT);
      return sim.s.night.waves.reduce((a, w) => a + w.budget, 0) / nightBudget(sim.s);
    };
    const [none, one, five] = [0, 1, 5].map(size);
    expect(none).toBeCloseTo(1, 2);
    expect(one).toBeLessThan(1.2);
    expect(five).toBeGreaterThan(one + 0.1);
  });

  it('nobody appears on the screen or in lamplight', () => {
    const sim = dusk(6);
    for (const [x, y, a] of [
      [96, 112, 0],
      [110, 96, 1.5],
      [104, 114, 1.6],
    ])
      place(sim, 'projector', x, y, 0, { powered: true, on: true, angle: a });
    const { zombies: z, player: p } = sim.s;
    let known = 0;
    for (let k = 0; k < 120 * 60; k++) {
      run(sim, 1, {}, NIGHT);
      for (; known < z.n; known++) {
        expect(Math.hypot(z.x[known] - p.x, z.y[known] - p.y)).toBeGreaterThan(330);
        expect(lampLight(sim, z.x[known], z.y[known])).toBeLessThan(LIGHT_RULE.dark);
      }
    }
    expect(known).toBeGreaterThan(20);
  });

  it('brings the shepherd with the fifth wave of the last night only', () => {
    const boss = ZOMBIE_KINDS.indexOf('shepherd');
    for (const day of [9, 10]) {
      const sim = dusk(day);
      let at = -1;
      for (let k = 0; k < 200 * 60 && at < 0; k++) {
        run(sim, 1, {}, NIGHT);
        const { zombies: z } = sim.s;
        for (let i = 0; i < z.n; i++) if (z.alive[i] === 1 && z.kind[i] === boss) at = sim.s.night.warned;
      }
      expect(at).toBe(day === 10 ? 5 : -1);
    }
  });
});
