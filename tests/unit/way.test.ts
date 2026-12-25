import { describe, expect, it } from 'vitest';
import { nextDoor, type Door } from '../../src/render/hud/way.ts';
import { createState, openSim } from '../../src/sim/create.ts';
import { edgeBetween, edgeKind, setEdgeKind } from '../../src/sim/gridmap.ts';
import { spotsOf } from '../../src/sim/happenings/place.ts';
import { SYSTEMS } from '../../src/sim/index.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { Edge, EDGE_IS_DOOR, MAP, TILE } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';

const inTown = (seed: number): Sim =>
  openSim(createState({ seed, mode: 'story', difficulty: 'normal', day: 1 }), generateTown(seed), SYSTEMS, true);

const stand = (sim: Sim, tile: number): void => {
  sim.s.player.x = ((tile % MAP) + 0.5) * TILE;
  sim.s.player.y = (Math.floor(tile / MAP) + 0.5) * TILE;
};
const here = ({ s: { player: p } }: Sim): number => Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE);
/** The two tiles beside a doorway. */
const sides = ({ x, y }: Door): [number, number] => {
  const at = Math.floor(y / TILE) * MAP + Math.floor(x / TILE);
  return [at, x % TILE === 0 ? at - 1 : at - MAP];
};

describe('the way out of a house', () => {
  it('leads from the bed through the next door, not to a place behind the wall', () => {
    const sim = inTown(1234);
    const { world: w } = sim;
    const garage = spotsOf(w, 'firstZombie')[0];
    const door = nextDoor(sim, garage.x, garage.y)!;
    expect(door).not.toBeNull();
    const [a, b] = sides(door);
    expect(EDGE_IS_DOOR[edgeKind(w, edgeBetween(a, b))]).toBe(1);
    const mine = w.room[here(sim)];
    expect([w.room[a], w.room[b]]).toContain(mine);
    // Beyond it he is one door further on, or already there.
    stand(sim, w.room[a] === mine ? b : a);
    const next = nextDoor(sim, garage.x, garage.y);
    expect(next === null || next.x !== door.x || next.y !== door.y).toBe(true);
  });

  it('is nothing outdoors and in the same room', () => {
    const sim = inTown(1234);
    const { player: p } = sim.s;
    expect(nextDoor(sim, p.x + 20, p.y)).toBeNull();
    const { x, y, l } = sim.world.buildings.find(q => q.id === sim.world.building[here(sim)])!;
    stand(sim, (y + l + 3) * MAP + x + 2);
    expect(sim.world.building[here(sim)]).toBe(0);
    expect(nextDoor(sim, p.x + 900, p.y)).toBeNull();
  });

  it('goes round a doorway the player has shut with planks', () => {
    const sim = inTown(1234);
    const { base } = sim.s;
    const far = { x: base.x + 2000, y: base.y };
    const hall = sim.world.rooms.find(q => q.kind === 'garage')!;
    stand(sim, (hall.y + 4) * MAP + hall.x + 4);
    const seen = new Set<string>();
    for (let k = 0; k < 6; k++) {
      const door = nextDoor(sim, far.x, far.y);
      if (!door) break;
      seen.add(`${door.x},${door.y}`);
      const [a, b] = sides(door);
      sim.grid.edge[edgeBetween(a, b)] = 1;
      sim.grid.version++;
      sim.s.structures[0] = { ...sim.s.structures.find(q => q)!, id: 0, kind: 'barricade' } as never;
    }
    expect(seen.size, 'every door once, then none is left').toBe(6);
  });

  it('leads out of every room of three towns, door by door', () => {
    let houses = 0;
    for (const seed of [7, 29, 1234]) {
      const sim = inTown(seed);
      const { world: w } = sim;
      const far = { x: 8, y: 8 };
      for (const room of w.rooms) {
        const start = Array.from(
          { length: room.w * room.l },
          (_, i) => (room.y + Math.floor(i / room.w)) * MAP + room.x + (i % room.w),
        ).find(q => w.room[q] === room.id);
        if (start === undefined) continue;
        stand(sim, start);
        const house = w.building[start];
        const passed: string[] = [];
        while (w.building[here(sim)] === house && passed.length < 12) {
          const door = nextDoor(sim, far.x, far.y);
          if (!door) break;
          expect(passed, `round in circles, seed ${seed} room ${room.id}`).not.toContain(`${door.x},${door.y}`);
          passed.push(`${door.x},${door.y}`);
          const [a, b] = sides(door);
          stand(sim, reaches(sim, a) ? b : a);
        }
        if (passed.length > 0) houses++;
        expect(
          w.building[here(sim)] !== house || passed.length === 0,
          `seed ${seed} room ${room.id} ${room.kind}`,
        ).toBe(true);
      }
    }
    expect(houses).toBeGreaterThan(100);
  });

  it('knows that a door has been bricked up since', () => {
    const sim = inTown(1234);
    const { x, y } = sim.s.base;
    const first = nextDoor(sim, x + 3000, y)!;
    const [a, b] = sides(first);
    setEdgeKind(sim, edgeBetween(a, b), Edge.Wall);
    expect(nextDoor(sim, x + 3000, y)).not.toEqual(first);
  });
});

/** Can the player walk to this tile without a door? */
function reaches(sim: Sim, goal: number): boolean {
  const seen = new Set([here(sim)]);
  for (const q of seen)
    for (const n of [q - 1, q + 1, q - MAP, q + MAP]) {
      const kind = edgeKind(sim.world, edgeBetween(q, n));
      if (kind === Edge.None && sim.world.building[n] === sim.world.building[q]) seen.add(n);
    }
  return seen.has(goal);
}
