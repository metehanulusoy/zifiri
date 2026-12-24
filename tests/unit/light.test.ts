import { describe, expect, it } from 'vitest';
import { FIRELIGHT, LIGHTS } from '../../src/data/player.ts';
import { LIGHT_RULE } from '../../src/data/zombies.ts';
import { canBeLit, lampLight } from '../../src/sim/light.ts';
import { TILE } from '../../src/world/grid.ts';
import { place, testSim } from '../helpers.ts';

const at = (tile: number): number => (tile + 0.5) * TILE;

describe('light', () => {
  it('of fire alone never counts as bright, however many fires burn', () => {
    const sim = testSim();
    for (const x of [109, 111]) for (const y of [109, 111]) place(sim, 'campfire', x, y, 0, { fuel: 200 });
    const here = lampLight(sim, at(110), at(110));
    expect(here).toBeCloseTo(FIRELIGHT.most, 5);
    expect(here).toBeLessThan(LIGHT_RULE.bright);
    expect(here).toBeGreaterThan(LIGHT_RULE.dark);
  });

  it('of fire adds to that of a floodlight', () => {
    const [near, x] = [110, 121];
    const lone = testSim();
    place(lone, 'projector', near, 110, 0, { powered: true, on: true, fuel: 1, angle: 0 });
    const both = testSim();
    place(both, 'projector', near, 110, 0, { powered: true, on: true, fuel: 1, angle: 0 });
    place(both, 'campfire', x, 111, 0, { fuel: 200 });
    expect(lampLight(both, at(x), at(110))).toBeGreaterThan(lampLight(lone, at(x), at(110)) + 0.2);
  });

  it('tells a turret where it would see, with the switches up or down', () => {
    const sim = testSim();
    place(sim, 'projector', 110, 110, 0, { powered: false, on: false, fuel: 0, angle: 0 });
    const reach = Math.floor(LIGHTS.projector.range / TILE) - 2;
    expect(canBeLit(sim, at(110 + 6), at(110))).toBe(true);
    expect(canBeLit(sim, at(110 + reach + 6), at(110))).toBe(false);
    expect(canBeLit(sim, at(110 - 6), at(110))).toBe(false);
    expect(lampLight(sim, at(110 + 6), at(110))).toBe(0);
  });
});
