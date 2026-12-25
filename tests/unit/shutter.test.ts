import { describe, expect, it } from 'vitest';
import { doors } from '../../src/sim/doors.ts';
import { edgeKind } from '../../src/sim/gridmap.ts';
import { Btn } from '../../src/sim/input.ts';
import { interact } from '../../src/sim/interact.ts';
import { bringHome } from '../../src/sim/people/roster.ts';
import { player } from '../../src/sim/player.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { SHAPES } from '../../src/sim/vehicle/body.ts';
import { addVehicle, vehicle } from '../../src/sim/vehicle.ts';
import { Edge, MAP, TILE } from '../../src/world/grid.ts';
import { run, testSim } from '../helpers.ts';
import { plain } from './vehicle-kit.ts';

const LIST = [player, interact, doors, vehicle];
const FIRST = 100 * MAP + 120;
const Y = 100 * TILE;

/** A shutter four tiles wide in a long wall, open, with the player before its right end. */
function garage(): Sim {
  const w = plain(undefined, Edge.Wall);
  for (let k = 0; k < 4; k++) w.edgeN[FIRST + k] = Edge.GarageOpen;
  const sim = testSim({}, LIST, w);
  const { player: p } = sim.s;
  p.x = p.px = 123.5 * TILE;
  p.y = p.py = Y + 14;
  p.angle = -Math.PI / 2;
  return sim;
}

/** Holds the key long enough for a shutter and tells what the four pieces of it are then. */
function pull(sim: Sim): number[] {
  run(sim, 2, { ax: 0, ay: -40 }, LIST);
  run(sim, 60, { ax: 0, ay: -40, buttons: Btn.Interact }, LIST);
  run(sim, 2, { ax: 0, ay: -40 }, LIST);
  return [0, 1, 2, 3].map(k => edgeKind(sim.world, FIRST + k));
}

const OPEN = Array(4).fill(Edge.GarageOpen);
const SHUT = Array(4).fill(Edge.Garage);

describe('a shutter', () => {
  it('comes down when nobody is in its way', () => {
    expect(pull(garage())).toEqual(SHUT);
  });

  it('does not come down on a vehicle, however little of it stands in the doorway', () => {
    for (const [kind, dy] of [
      ['truck', 0],
      ['truck', 18],
      ['truck', -18],
      ['bike', 0],
    ] as const) {
      const sim = garage();
      const v = addVehicle(sim, kind, 120.5 * TILE, Y + dy, Math.PI / 2);
      expect(pull(sim), `${kind} ${dy}`).toEqual(OPEN);
      v.y = v.py = Y + 60;
      expect(pull(sim), `${kind} out of the way`).toEqual(SHUT);
    }
  });

  it('comes down behind a truck that is parked along the wall', () => {
    const sim = garage();
    addVehicle(sim, 'truck', 121 * TILE, Y - SHAPES.truck.wide - 4, 0);
    expect(pull(sim)).toEqual(SHUT);
  });

  it('does not come down on somebody who follows the player', () => {
    const sim = garage();
    const q = bringHome(sim, 0, 120.5 * TILE, Y)!;
    q.state = 'follow';
    expect(pull(sim)).toEqual(OPEN);
  });
});
