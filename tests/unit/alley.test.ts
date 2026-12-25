import { describe, expect, it } from 'vitest';
import type { ZombieKind } from '../../src/data/zombies.ts';
import { fields } from '../../src/sim/fields.ts';
import { FAR, FlowField } from '../../src/sim/flow.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import { source } from '../../src/sim/zombie/steer.ts';
import { zombies } from '../../src/sim/zombies.ts';
import { Edge, MAP, setEdge, Side, SUBS, TILE, type World } from '../../src/world/grid.ts';
import { run, testSim, testWorld } from '../helpers.ts';

const SYSTEMS = [fields, zombies];
/** Column of the only way through a wall that crosses the whole map; the base lies south of it. */
const GAP = 110;
const ROW = 80;

function divided(alley = 0): World {
  const w = testWorld();
  for (let x = 0; x < MAP; x++) if (x !== GAP) setEdge(w, x, ROW, Side.N, Edge.Wall);
  for (let y = ROW; y < ROW + alley; y++) for (const x of [GAP, GAP + 1]) setEdge(w, x, y, Side.W, Edge.Wall);
  return w;
}

function march(world: World, x: number, y: number, kinds: ZombieKind[]): Sim {
  const sim = testSim({}, SYSTEMS, world);
  sim.s.player.mode = 'dead';
  kinds.forEach((k, n) => spawnZombie(sim, x * TILE, (y - n * 2) * TILE, k, ZState.Wander, ZFlag.Wave));
  return sim;
}

describe('narrow places', () => {
  it('lets the big ones through an alley one tile wide, and everybody behind them', () => {
    const sim = march(divided(5), GAP + 0.5, ROW - 2, ['boomer', 'giant', 'shepherd', 'walker', 'walker']);
    run(sim, 60 * 20, {}, SYSTEMS);
    const { zombies: z } = sim.s;
    for (let i = 0; i < 5; i++) expect(z.y[i]).toBeGreaterThan((ROW + 5) * TILE);
  });

  it('lets a walker through where something fills half of the gap', () => {
    const w = divided();
    w.solid[ROW * 2 * SUBS + GAP * 2] = 1;
    const sim = march(w, GAP + 0.3, ROW - 2, ['walker']);
    run(sim, 60 * 12, {}, SYSTEMS);
    expect(sim.s.zombies.y[0]).toBeGreaterThan((ROW + 2) * TILE);
  });

  it('goes the long way round instead of through a gap no body fits through', () => {
    const west = ROW * 2 * SUBS + GAP * 2;
    const narrow: ((w: World) => void)[] = [
      // A crate in one half of the gap, and beside the other half the end of a wall.
      w => {
        w.solid[west] = 1;
        setEdge(w, GAP + 1, ROW, Side.W, Edge.Wall);
      },
      // Two crates corner to corner, one on either side.
      w => {
        w.solid[west] = w.solid[west + 1 - SUBS] = 1;
      },
    ];
    for (const block of narrow) {
      const w = divided();
      block(w);
      const field = march(w, GAP, ROW - 2, []).flow.base;
      // It is still better than no way at all.
      expect(field.at(GAP, ROW - 1)).toBeLessThan(FAR);
      setEdge(w, GAP + 12, ROW, Side.N, Edge.None);
      const sim = march(w, GAP + 0.5, ROW - 2, ['walker', 'walker', 'runner']);
      run(sim, 60 * 25, {}, SYSTEMS);
      for (let i = 0; i < 3; i++) expect(sim.s.zombies.y[i]).toBeGreaterThan((ROW + 2) * TILE);
    }
  });

  it('knows a way out for somebody who was pushed beside a piece of furniture', () => {
    const w = testWorld();
    // Nobody plans to stand where a bed takes half of the tile, but there is room for a body.
    for (const x of [0, 1]) w.solid[140 * 2 * SUBS + 61 * 2 + x] = 1;
    const sim = testSim({}, SYSTEMS, w);
    const field = new FlowField(96, 96);
    field.aim(source(sim), 80.5 * TILE, 140.5 * TILE);
    field.run(1e9);
    expect(field.at(61, 140)).toBe(FAR);
    expect(field.next(source(sim), 61, 140)).toBe(140 * MAP + 62);
  });
});
