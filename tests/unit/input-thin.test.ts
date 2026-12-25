import { describe, expect, it } from 'vitest';
import type { AimContext } from '../../src/app/contracts.ts';
import { touchLayout, type TouchLayout } from '../../src/input/layout.ts';
import { CHEST, TILT } from '../../src/input/math.ts';
import { STAYS_MS, Thin, type Control } from '../../src/input/thin.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { TILE } from '../../src/world/grid.ts';
import { HOUSE, testSim } from '../helpers.ts';

const inset = { top: 0, right: 0, bottom: 0, left: 0 };
const LYING = touchLayout({ w: 844, h: 390, dpr: 3, dot: 2, inset }, 1, false);
const UPRIGHT = touchLayout({ w: 390, h: 844, dpr: 3, dot: 2, inset }, 1, false);
/** The camera looks north, the chest of the player is in the middle of the screen. */
const CTX: AimContext = { angle: 0, px: 422, py: 195, scale: 2, inVehicle: false };

/** The player in the open by day, and one of the dead whose feet stand at this point of the screen. */
function meet(x: number, y: number, state: number = ZState.Chase): { sim: Sim; i: number } {
  const sim = testSim();
  const { player: p } = sim.s;
  const dx = (x - CTX.px) / CTX.scale;
  const dy = ((y - CTX.py) / CTX.scale - CHEST) / TILT;
  return { sim, i: spawnZombie(sim, p.x + dx, p.y + dy, 'walker', state) };
}

function thin(sim: Sim, layout: TouchLayout, id: Control, later = 0): boolean {
  const t = new Thin();
  t.look(sim, CTX, layout, 1000);
  return t.is(id, 1000 + later);
}

describe('a control over one of the dead', () => {
  const { roll, context, bag } = LYING.spots;
  const at = (r: { x: number; y: number; w: number; h: number }): [number, number] => [
    r.x + r.w / 2,
    r.y + r.h / 2 + 10,
  ];

  it('gets thin while somebody awake stands under it, and for a moment longer', () => {
    const { sim } = meet(...at(roll));
    expect(thin(sim, LYING, 'roll')).toBe(true);
    expect(thin(sim, LYING, 'roll', STAYS_MS - 1)).toBe(true);
    expect(thin(sim, LYING, 'roll', STAYS_MS)).toBe(false);
    expect(thin(sim, LYING, 'move')).toBe(false);
    expect(thin(sim, LYING, 'bag')).toBe(false);
  });

  it('goes for the small buttons and for the rings of both thumbs', () => {
    expect(thin(meet(...at(bag)).sim, LYING, 'bag')).toBe(true);
    expect(thin(meet(LYING.aim.x, LYING.aim.y).sim, LYING, 'aim')).toBe(true);
    expect(thin(meet(LYING.move.x, LYING.move.y).sim, LYING, 'move')).toBe(true);
  });

  it('keeps the words that say what a touch does', () => {
    expect(thin(meet(...at(context)).sim, LYING, 'context')).toBe(false);
  });

  it('says nothing about a sleeper, a dead body or somebody behind a wall', () => {
    expect(thin(meet(...at(roll), ZState.Sleep).sim, LYING, 'roll')).toBe(false);
    const fallen = meet(...at(roll));
    fallen.sim.s.zombies.alive[fallen.i] = 0;
    expect(thin(fallen.sim, LYING, 'roll')).toBe(false);
    const hidden = meet(...at(roll));
    const { zombies: z, player: p } = hidden.sim.s;
    const [dx, dy] = [z.x[hidden.i] - p.x, z.y[hidden.i] - p.y];
    z.x[hidden.i] = (HOUSE.x + HOUSE.w / 2) * TILE;
    z.y[hidden.i] = (HOUSE.y + HOUSE.l / 2) * TILE;
    Object.assign(p, { x: z.x[hidden.i] - dx, y: z.y[hidden.i] - dy });
    expect(thin(hidden.sim, LYING, 'roll')).toBe(false);
  });

  it('is left alone standing up, where the thumbs cover nothing', () => {
    const { x, y } = UPRIGHT.spots.roll;
    expect(thin(meet(x + 20, y + 30).sim, UPRIGHT, 'roll')).toBe(false);
  });
});
