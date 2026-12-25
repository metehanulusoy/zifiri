import { describe, expect, it } from 'vitest';
import { doors } from '../../src/sim/doors.ts';
import { interact } from '../../src/sim/interact.ts';
import { loot } from '../../src/sim/loot.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState, type Focus } from '../../src/sim/state.ts';
import { addProp } from '../../src/world/builder.ts';
import { Edge, setEdge, Side, TILE, type World } from '../../src/world/grid.ts';
import { HOUSE, run, testSim, testWorld } from '../helpers.ts';

const LIST = [interact, doors, loot];
/** Tiles: just inside the door in the south wall of the test house. */
const IN = { x: HOUSE.x + 3.5, y: HOUSE.y + HOUSE.l - 0.8 };

/** What is offered to somebody who stands in one place and looks at another one. All in tiles. */
function offered(sim: Sim, x: number, y: number, toX: number, toY: number): Focus | null {
  const { player: p } = sim.s;
  Object.assign(p, { x: x * TILE, y: y * TILE, px: x * TILE, py: y * TILE, angle: Math.atan2(toY - y, toX - x) });
  run(sim, 5, { ax: (toX - x) * TILE, ay: (toY - y) * TILE }, LIST);
  return p.focus;
}

const crate = (w: World, x: number, y: number): number => {
  addProp(w, 'crate', x * TILE, y * TILE);
  return w.props.length - 1;
};

describe('the thing at hand', () => {
  it('is the crate the player looks at, not the nearest one', () => {
    const w = testWorld();
    const [near, far] = [crate(w, 110, 112), crate(w, 112.6, 112)];
    const sim = testSim({}, LIST, w);
    expect(offered(sim, 111.1, 112, 110, 112)?.id).toBe(near);
    expect(offered(sim, 111.1, 112, 112.6, 112)?.id).toBe(far);
  });

  it('is what lies in front, not the door behind the back', () => {
    const w = testWorld();
    crate(w, IN.x, IN.y - 1.2);
    const sim = testSim({}, LIST, w);
    expect(offered(sim, IN.x, IN.y, IN.x, IN.y - 3)?.kind).toBe('search');
    expect(offered(sim, IN.x, IN.y, IN.x, IN.y + 3)?.kind).toBe('door');
  });

  it('is still there for somebody who looks somewhere else', () => {
    const sim = testSim({}, LIST);
    expect(offered(sim, IN.x, IN.y, IN.x + 3, IN.y)?.kind).toBe('door');
  });

  it('is the door while one of the dead is coming, whatever else lies about', () => {
    const w = testWorld();
    crate(w, IN.x, IN.y - 1.2);
    const sim = testSim({}, LIST, w);
    const i = spawnZombie(sim, IN.x * TILE, (IN.y + 4) * TILE, 'walker', ZState.Chase);
    expect(offered(sim, IN.x, IN.y, IN.x, IN.y - 3)?.kind).toBe('door');
    // Asleep, or too far away to matter, he leaves the choice to the player.
    sim.s.zombies.state[i] = ZState.Sleep;
    expect(offered(sim, IN.x, IN.y, IN.x, IN.y - 3)?.kind).toBe('search');
    sim.s.zombies.state[i] = ZState.Chase;
    sim.s.zombies.y[i] = (IN.y + 7) * TILE;
    expect(offered(sim, IN.x, IN.y, IN.x, IN.y - 3)?.kind).toBe('search');
    // Without a door at hand the crate is still offered.
    sim.s.zombies.y[i] = (IN.y - 5) * TILE;
    expect(offered(sim, IN.x, IN.y - 2.4, IN.x, IN.y - 1.2)?.kind).toBe('search');
  });

  it('is a pane to break only when nothing else lies in front', () => {
    const w = testWorld();
    setEdge(w, HOUSE.x + 3, HOUSE.y + HOUSE.l, Side.N, Edge.Window);
    const sim = testSim({}, LIST, w);
    expect(offered(sim, IN.x, IN.y, IN.x, IN.y + 1)?.kind).toBe('smash');
    const lies = { x: IN.x * TILE, y: (IN.y + 0.4) * TILE };
    sim.s.bodies.push({ ...lies, kind: 0, look: 0, angle: 0, t: 0, searched: false });
    expect(offered(sim, IN.x, IN.y, IN.x, IN.y + 1)?.kind).toBe('body');
  });

  it('is no door on the other side of a wall', () => {
    const w = testWorld();
    // A partition ends beside the door, so that it belongs to one of the two rooms only.
    for (let y = HOUSE.y; y < HOUSE.y + HOUSE.l; y++) setEdge(w, HOUSE.x + 3, y, Side.W, Edge.Wall);
    const sim = testSim({}, LIST, w);
    expect(offered(sim, IN.x, IN.y, IN.x, IN.y + 1)?.kind).toBe('door');
    expect(offered(sim, IN.x - 0.9, IN.y, IN.x, IN.y + 1)).toBeNull();
  });
});
