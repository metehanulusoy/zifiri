import { describe, expect, it } from 'vitest';
import { Placer } from '../../src/app/placer.ts';
import type { Plan } from '../../src/render/ghost.ts';
import type { StructureKind } from '../../src/data/structures.ts';
import { CHEST, TILT } from '../../src/input/math.ts';
import { siteMiddle } from '../../src/sim/economy/site.ts';
import { Btn, idleInput } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { Edge, MAP, TILE } from '../../src/world/grid.ts';
import { HOUSE, place, run, testSim, testWorld } from '../helpers.ts';

/** Middle of the window in the south wall of the test house. The player inside looks at it with angle 90. */
const WINDOW = { x: 105.5 * TILE, y: 106 * TILE };
const NORTH_WALL = HOUSE.y * TILE;

function room(window: number = Edge.WindowBroken): Sim {
  const w = testWorld();
  w.edgeN[106 * MAP + 105] = window;
  const sim = testSim({}, undefined, w);
  sim.s.player.slots[0] = { id: 'wood', n: 60 } as never;
  sim.s.player.slots[1] = { id: 'metal', n: 60 } as never;
  return sim;
}

function stand(sim: Sim, x: number, y: number): void {
  const { player: p } = sim.s;
  p.x = p.px = x;
  p.y = p.py = y;
}

const ray = (degrees: number): [number, number] => [
  Math.cos((degrees * Math.PI) / 180) * 100,
  Math.sin((degrees * Math.PI) / 180) * 100,
];

/** What the ghost shows to somebody without a mouse who has just taken a structure into the hand. */
function ghost(sim: Sim, kind: StructureKind, degrees: number, placer = new Placer()): Plan {
  if (!placer.kind) placer.start(kind);
  return { ...placer.look(sim, ...ray(degrees), null, 1)! };
}

const middle = (p: Plan): { x: number; y: number } => siteMiddle(p.kind, p.x, p.y, p.rot);

describe('the ghost of a wall without a mouse', () => {
  it('lies on the broken window from every place in front of it', () => {
    const sim = room();
    for (const side of [-14, -7, 0, 7, 14])
      for (let d = 8; d <= 36; d += 4) {
        stand(sim, WINDOW.x + side, WINDOW.y - d);
        const straight = (Math.atan2(d, -side) * 180) / Math.PI;
        const wide = d > 28 ? 25 : 50;
        for (const turned of [-wide, 0, wide]) {
          const plan = ghost(sim, 'barricade', straight + turned);
          expect({ d, side, turned, ...middle(plan) }).toEqual({ d, side, turned, ...WINDOW });
          expect(plan.reason).toBe('');
        }
      }
  });

  it('finds the window beside somebody who walked along the wall', () => {
    const sim = room();
    stand(sim, WINDOW.x, WINDOW.y - 8);
    for (const along of [0, 180]) expect(middle(ghost(sim, 'barricade', along))).toEqual(WINDOW);
  });

  it('prefers what stands open to what is shut', () => {
    const sim = room();
    // A closed door two tiles west of the window; the way is the same to both.
    stand(sim, 104.5 * TILE, WINDOW.y - 14);
    expect(middle(ghost(sim, 'barricade', 90))).toEqual(WINDOW);
    expect(middle(ghost(sim, 'barricade', 140))).toEqual({ x: 103.5 * TILE, y: WINDOW.y });
  });

  it('shows a wall as it is instead of a place behind it', () => {
    const sim = room();
    for (const d of [8, 14, 20, 26]) {
      stand(sim, 104.5 * TILE, NORTH_WALL + d);
      const plan = ghost(sim, 'barricade', 270);
      expect({ d, ...middle(plan), why: plan.reason }).toEqual({
        d,
        x: 104.5 * TILE,
        y: NORTH_WALL,
        why: 'why.wall',
      });
    }
  });

  it('stays an arm away on open ground', () => {
    const sim = room();
    stand(sim, 80.5 * TILE, 80.5 * TILE);
    expect(ghost(sim, 'barricade', 0)).toMatchObject({ x: 83, y: 80, rot: 1, reason: '' });
    expect(ghost(sim, 'barricade', 90)).toMatchObject({ x: 80, y: 83, rot: 0, reason: '' });
  });

  it('can still be turned by hand, and back', () => {
    const sim = room();
    stand(sim, WINDOW.x, WINDOW.y - 14);
    const placer = new Placer();
    const turn = (): void => {
      placer.take(sim, idleInput());
      placer.take(sim, { ...idleInput(), buttons: Btn.Reload });
    };
    expect(ghost(sim, 'barricade', 90, placer).rot).toBe(0);
    turn();
    expect(ghost(sim, 'barricade', 90, placer)).toMatchObject({ rot: 1, y: 105 });
    turn();
    expect(middle(ghost(sim, 'barricade', 90, placer))).toEqual(WINDOW);
  });

  it('puts a gate into the gap of a fence and a better wall over a weaker one', () => {
    const sim = room();
    for (const x of [79, 81]) place(sim, 'barricade', x, 80);
    sim.s.base.x = 80 * TILE;
    sim.s.base.y = 80 * TILE;
    place(sim, 'workbench', 83, 83);
    stand(sim, 80.5 * TILE, 80 * TILE + 12);
    expect(ghost(sim, 'gate', 270)).toMatchObject({ x: 80, y: 80, rot: 0, reason: '' });
    stand(sim, 81.5 * TILE, 80 * TILE + 12);
    expect(ghost(sim, 'reinforced', 270)).toMatchObject({ x: 81, y: 80, rot: 0, reason: '' });
  });

  it('reaches for a gap further off instead of standing just before it', () => {
    const sim = room();
    for (const x of [79, 81]) place(sim, 'barricade', x, 80);
    for (const d of [2, 12, 30, 44, 56]) {
      stand(sim, 80.5 * TILE, 80 * TILE + d);
      expect({ d, ...ghost(sim, 'barricade', 270) }).toMatchObject({ d, x: 80, y: 80, rot: 0 });
    }
    expect(ghost(sim, 'barricade', 270).shuts).toBe('build.shuts.gap');
  });
});

describe('the ghost of a wall under a mouse', () => {
  /** Points at a place of the ground from afar; the camera looks straight north. */
  function pointed(sim: Sim, x: number, y: number, kind: StructureKind = 'barricade', placer = new Placer()): Plan {
    if (!placer.kind) placer.start(kind);
    const { player: p } = sim.s;
    return { ...placer.look(sim, x - p.x, y - p.y + CHEST / TILT, 0, 1)! };
  }

  it('lies where the pointer is', () => {
    const sim = room();
    stand(sim, 80.5 * TILE, 82.5 * TILE);
    expect(pointed(sim, 81.5 * TILE, 81.5 * TILE, 'campfire')).toMatchObject({ x: 81, y: 81 });
    // Somebody who points at a wall points at its middle, not at the ground behind it.
    expect(pointed(sim, 80.5 * TILE, 81 * TILE - 7 / TILT)).toMatchObject({
      x: 80,
      y: 81,
      rot: 0,
      shuts: 'build.shuts.none',
    });
  });

  it('jumps into a hole right beside the pointer, and not into one further off', () => {
    const sim = room();
    stand(sim, WINDOW.x, WINDOW.y - 24);
    const plan = pointed(sim, WINDOW.x - 11, WINDOW.y - 14);
    expect({ ...middle(plan), shuts: plan.shuts }).toEqual({ ...WINDOW, shuts: 'build.shuts.window' });
    expect(middle(pointed(sim, WINDOW.x - 20, WINDOW.y - 30))).not.toEqual(WINDOW);
  });

  it('stays where it was turned to', () => {
    const sim = room();
    stand(sim, WINDOW.x, WINDOW.y - 24);
    const placer = new Placer();
    const at: [number, number] = [WINDOW.x - 11, WINDOW.y - 14];
    expect(middle(pointed(sim, ...at, 'barricade', placer))).toEqual(WINDOW);
    placer.take(sim, idleInput());
    placer.take(sim, { ...idleInput(), buttons: Btn.Reload });
    expect(pointed(sim, ...at, 'barricade', placer)).toMatchObject({ rot: 1, shuts: 'build.shuts.half' });
  });
});

describe('a structure in the hand', () => {
  /** Builds with the button held down and tells what is still in the hand and what reaches the game afterwards. */
  function build(
    wood: number,
    what: StructureKind = 'barricade',
  ): { kind: StructureKind | null; buttons: number; stands: number } {
    const sim = room();
    sim.s.player.slots[0] = { id: 'wood', n: wood };
    stand(sim, WINDOW.x, WINDOW.y - (what === 'barricade' ? 14 : 60));
    const placer = new Placer();
    ghost(sim, what, 90, placer);
    placer.take(sim, idleInput());
    let buttons = 0;
    for (let tick = 0; tick < 120; tick++) {
      const f = { ...idleInput(), buttons: Btn.Fire };
      placer.take(sim, f);
      buttons |= f.buttons;
      run(sim, 1, f);
    }
    return { kind: placer.kind, buttons, stands: sim.s.structures.filter(st => st?.kind === what).length };
  }

  it('is gone with the last of the material, and the button that built it strikes nobody', () => {
    expect(build(6)).toEqual({ kind: null, buttons: 0, stands: 1 });
  });

  it('stays for the next one while there is enough', () => {
    expect(build(12)).toEqual({ kind: 'barricade', buttons: 0, stands: 1 });
  });

  it('leaves the hand when nobody needs a second one, although there would be enough', () => {
    expect(build(12, 'campfire')).toEqual({ kind: null, buttons: 0, stands: 1 });
  });
});

describe('the ghost of everything else without a mouse', () => {
  it('stays in front of a wall', () => {
    const sim = room();
    stand(sim, 104.5 * TILE, NORTH_WALL + 24);
    expect(ghost(sim, 'chest', 270)).toMatchObject({ x: 104, y: HOUSE.y, reason: '' });
  });
});
