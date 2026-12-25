import { describe, expect, it } from 'vitest';
import { Placer } from '../../src/app/placer.ts';
import type { StructureKind } from '../../src/data/structures.ts';
import { Btn, idleInput } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { TILE } from '../../src/world/grid.ts';
import { HOUSE, place, run, testSim } from '../helpers.ts';

function stand(sim: Sim, x: number, y: number): void {
  const { player: p } = sim.s;
  p.x = p.px = x;
  p.y = p.py = y;
}

describe('what a wall in the hand shuts', () => {
  /** The word about a barricade that lies this way from the player. */
  const word = (sim: Sim, degrees: number): string => {
    const placer = new Placer();
    placer.start('barricade');
    const a = (degrees * Math.PI) / 180;
    return placer.look(sim, Math.cos(a) * 100, Math.sin(a) * 100, null, 1)!.shuts;
  };

  it('says so in the middle of a room or a field, where everybody walks round it', () => {
    const sim = testSim();
    sim.s.player.slots[0] = { id: 'wood', n: 60 };
    stand(sim, (HOUSE.x + 3.5) * TILE, (HOUSE.y + 3.5) * TILE);
    expect(word(sim, 270)).toBe('build.shuts.none');
    stand(sim, 80.5 * TILE, 80.5 * TILE);
    for (const way of [0, 90, 180, 270]) expect(word(sim, way), String(way)).toBe('build.shuts.none');
  });

  it('leads along a row until the last gap is shut', () => {
    const sim = testSim();
    sim.s.player.slots[0] = { id: 'wood', n: 60 };
    stand(sim, 80.5 * TILE, 82.1 * TILE);
    expect(word(sim, 270)).toBe('build.shuts.none');
    place(sim, 'barricade', 79, 80);
    expect(word(sim, 270)).toBe('build.shuts.half');
    // A wall that comes round the corner holds the other end as well as one in the same line.
    place(sim, 'barricade', 81, 80, 1);
    expect(word(sim, 270)).toBe('build.shuts.gap');
  });
});

describe('the hands with a structure in them', () => {
  const after = (kind: StructureKind): StructureKind | null => {
    const sim = testSim();
    const { player: p } = sim.s;
    (['wood', 'metal', 'cloth', 'parts'] as const).forEach((id, i) => (p.slots[i] = { id, n: 90 }));
    stand(sim, (HOUSE.x + 3.5) * TILE, (HOUSE.y + 3.5) * TILE);
    if (kind === 'spikes' || kind === 'barbed') stand(sim, 80.5 * TILE, 80.5 * TILE);
    const placer = new Placer();
    placer.start(kind);
    placer.take(sim, idleInput());
    for (let tick = 0; tick < 200; tick++) {
      placer.look(sim, 0, -100, null, 1 / 60);
      const f = { ...idleInput(), buttons: tick < 3 ? Btn.Fire : 0 };
      placer.take(sim, f);
      run(sim, 1, f);
    }
    expect(sim.s.structures.filter(st => st?.kind === kind).length, kind).toBe(1);
    return placer.kind;
  };

  it('keep what stands in rows, and are free after a bed', () => {
    for (const kind of ['barricade', 'spikes', 'barbed'] as const) expect(after(kind)).toBe(kind);
    for (const kind of ['bed', 'torchStand', 'campfire'] as const) expect(after(kind), kind).toBe(null);
  });

  it('open a door and do nothing else beside it', () => {
    const sim = testSim();
    const placer = new Placer();
    placer.start('barricade');
    const pressed = (kind: string): number => {
      sim.s.player.focus = { kind, id: 0, x: 0, y: 0, label: 'do.sleep', arg: '', hold: 0 };
      const f = { ...idleInput(), buttons: Btn.Interact };
      placer.take(sim, f);
      return f.buttons & Btn.Interact;
    };
    expect(pressed('sleep')).toBe(0);
    expect(pressed('door')).toBe(Btn.Interact);
    placer.start(null);
    expect(pressed('sleep')).toBe(Btn.Interact);
  });
});
