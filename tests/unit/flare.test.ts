import { describe, expect, it } from 'vitest';
import { GLARE, LIGHTS } from '../../src/data/player.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { glare, glareFactor } from '../../src/sim/glare.ts';
import { items } from '../../src/sim/items.ts';
import { heatCell, noise } from '../../src/sim/noise.ts';
import { shots } from '../../src/sim/shots.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { Shot } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { run, testSim } from '../helpers.ts';

const SYSTEMS = [items, shots, glare, noise];

/** Night, and a flare that burns down `far` pixels away from the bed. Returns what it cost. */
function burn(far: number, light: (sim: Sim) => void): { heat: number; glare: number } {
  const sim = testSim({ day: 5 }, SYSTEMS);
  const { s } = sim;
  s.t = NIGHT_START + 600;
  s.player.x = s.base.x + far;
  s.player.y = s.base.y;
  light(sim);
  run(sim, 2, {}, SYSTEMS);
  const heat = s.heat[heatCell(s.player.x, s.player.y)];
  run(sim, 30 * 60, {}, SYSTEMS);
  return { heat, glare: glareFactor(s) };
}

const thrown = (sim: Sim): void => {
  const { x, y } = sim.s.player;
  sim.s.shots.push({
    kind: 'flare',
    x,
    y,
    z: 0.1,
    px: x,
    py: y,
    vx: 0,
    vy: 0,
    vz: 0,
    t: 5,
    damage: 0,
    from: 0,
  } as Shot);
};
const setDown = (sim: Sim): void => {
  sim.s.player.slots[0] = makeStack('flare');
  run(sim, 1, { cmds: [{ type: 'use', i: 0 }] }, SYSTEMS);
};

describe('the light of a flare is paid for once', () => {
  it.each([
    ['thrown', thrown],
    ['set down', setDown],
  ])('%s: with glare at home, with heat further out', (_, light) => {
    const home = burn(100, light);
    // Only the hiss of it is left in the cell.
    expect(home.heat).toBeLessThan(1);
    expect(home.glare).toBeGreaterThan(1.2);
    const away = burn(GLARE.radius + 60, light);
    expect(away.heat).toBeGreaterThan(LIGHTS.flare.heat - 0.5);
    expect(away.glare).toBe(1);
  });
});
