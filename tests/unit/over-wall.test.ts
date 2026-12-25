import { describe, expect, it } from 'vitest';
import type { WeaponId } from '../../src/data/weapons.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { combat } from '../../src/sim/combat.ts';
import { edgeKind } from '../../src/sim/gridmap.ts';
import { Btn, idleInput } from '../../src/sim/input.ts';
import { strikes } from '../../src/sim/reach.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { Edge, MAP, TILE } from '../../src/world/grid.ts';
import { HOUSE, place, run, testSim, testWorld } from '../helpers.ts';

/** Middle of a hole in the south wall of the test house. */
const X = 105.5 * TILE;
const LINE = 106 * TILE;
const KEY = 106 * MAP + 105;

/** Before the hole, looking out. */
function stand({ s }: Sim): void {
  Object.assign(s.player, {
    x: X,
    y: LINE - 12,
    px: X,
    py: LINE - 12,
    vx: 0,
    vy: 0,
    angle: Math.PI / 2,
    mode: 'free',
  });
}

function house(kind: number = Edge.DoorBroken): Sim {
  const w = testWorld();
  w.edgeN[106 * MAP + 105] = kind;
  return testSim({}, undefined, w);
}

/** Does one blow from here reach a walker who stands there? */
function hits(sim: Sim, from: [number, number], to: [number, number], id: WeaponId = 'crowbar'): boolean {
  const { player: p, zombies: z } = sim.s;
  p.slots.fill(null);
  p.slots[0] = { id, n: 1, hp: 1 } as never;
  p.hot = 0;
  Object.assign(p, { cool: 0, swing: 1, stamina: 100, hp: 100 });
  [p.x, p.y] = [p.px, p.py] = from;
  const i = spawnZombie(sim, ...to, 'walker');
  z.hp[i] = 500;
  const f = { ...idleInput(), ax: to[0] - from[0], ay: to[1] - from[1] };
  p.angle = Math.atan2(f.ay, f.ax);
  for (let k = 0; k < 20; k++) {
    [p.x, p.y] = from;
    [z.x[i], z.y[i]] = to;
    run(sim, 1, { ...f, buttons: k < 2 ? Btn.Fire : 0 });
  }
  const hurt = z.hp[i] < 500;
  z.alive[i] = 0;
  return hurt;
}

describe('a blow over a wall of one’s own', () => {
  it('reaches whoever beats at it from a whole tile behind', () => {
    const sim = house();
    place(sim, 'barricade', 105, 106);
    for (const near of [8, 12, 16, 20, 22])
      for (const far of [7.5, 10.4])
        for (const side of [-5, 0, 5])
          expect(hits(sim, [X, LINE - near], [X + side, LINE + far]), `${near} ${far} ${side}`).toBe(true);
  });

  it('goes no further where nothing of his own stands between, and through no wall of the house', () => {
    const sim = house();
    expect(hits(sim, [X, LINE - 20], [X, LINE + 10.4])).toBe(false);
    place(sim, 'barricade', 105, 106);
    expect(hits(sim, [104.5 * TILE, LINE - 8], [104.5 * TILE, LINE + 8])).toBe(false);
    const shut = house(Edge.Door);
    place(shut, 'barricade', 105, 106);
    expect(hits(shut, [X, LINE - 8], [X, LINE + 8])).toBe(false);
  });

  it('is kept in by a shut door behind the boards, is told so, and gets out once that door is open', () => {
    for (const id of ['crowbar', 'pistol'] as const) {
      const sim = house(Edge.Door);
      const { s } = sim;
      place(sim, 'barricade', 105, 106);
      const said = (): number => s.news.filter(n => n.key === 'say.shut').length;
      const blow = (): boolean => {
        const [i, p] = [spawnZombie(sim, X, LINE + 9, 'walker'), s.player];
        s.zombies.hp[i] = 500;
        p.slots.fill(null);
        p.slots[0] = id === 'pistol' ? { ...makeStack(id), mag: 12 } : makeStack(id);
        stand(sim);
        Object.assign(p, { hot: 0, cool: 0, swing: 1, stamina: 100 });
        run(sim, 20, { ay: 40, buttons: Btn.Fire }, [combat]);
        s.zombies.alive[i] = 0;
        return s.zombies.hp[i] < 500;
      };
      expect(blow(), id).toBe(false);
      expect(blow(), id).toBe(false);
      expect(said(), id).toBe(1);
      // The door may be opened with the boards still there, and he cannot climb through it before.
      stand(sim);
      run(sim, 8, { ay: 40 });
      expect(s.player.focus).toMatchObject({ kind: 'door', label: 'act.open' });
      run(sim, 1, { ay: 40, buttons: Btn.Interact });
      run(sim, 8, { ay: 40 });
      expect(edgeKind(sim.world, KEY)).toBe(Edge.DoorOpen);
      expect(s.structures.some(st => st?.kind === 'barricade')).toBe(true);
      expect(blow(), id).toBe(true);
      expect(said(), id).toBe(1);
      expect(s.player.focus?.label, 'with the boards in it nobody can shut it, but climb over them').toBe(
        'act.climb',
      );
    }
  });

  it('breaks the pane behind the boards first', () => {
    const sim = house(Edge.Window);
    place(sim, 'barricade', 105, 106);
    const { player: p } = sim.s;
    p.slots.fill(null);
    p.slots[0] = makeStack('crowbar');
    p.hot = 0;
    stand(sim);
    run(sim, 8, { ay: 40 });
    expect(p.focus?.label, 'nobody climbs through glass').toBe('act.smash');
    run(sim, 120, { ay: 40, buttons: Btn.Fire }, [combat]);
    expect(edgeKind(sim.world, KEY)).toBe(Edge.WindowBroken);
  });

  it('gets round a corner from both ends or from neither', () => {
    const sim = house();
    place(sim, 'barricade', 105, 106);
    const near = (k: number, by: number): number => ((k * by) % 1000) / 1000;
    for (let k = 1; k < 4000; k++) {
      const x = (HOUSE.x + 1 + near(k, 617) * 7) * TILE;
      const y = LINE + (near(k, 389) - 0.5) * 48;
      const a = near(k, 733) * Math.PI * 2;
      const [u, v] = [x + Math.cos(a) * 26, y + Math.sin(a) * 26];
      expect(strikes(sim, x, y, u, v), `${x} ${y} ${a}`).toBe(strikes(sim, u, v, x, y));
    }
  });
});
