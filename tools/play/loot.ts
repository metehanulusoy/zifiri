import { LOOT } from '../../src/data/loot.ts';
import { countIn } from '../../src/sim/bag.ts';
import { containerOf } from '../../src/sim/loot.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { sees } from '../../src/world/cast.ts';
import { EDGE_BLOCKS } from '../../src/world/grid.ts';

const AROUND = 900;

export interface Box {
  id: number;
  x: number;
  y: number;
}

/** Remembers which cupboards are worth a visit. */
export class Loot {
  private readonly left = new Set<number>();
  private last: Box | null = null;

  skip(id: number): void {
    this.left.add(id);
  }

  /** The nearest cupboard nobody has opened, not too far from home. The one with the pistol goes first. */
  next(sim: Sim): Box | null {
    const { s, world } = sim;
    const { player: p, base } = s;
    const known = (id: number): boolean => (s.boxes.get(id)?.day ?? 0) > 0;
    if (this.last && !known(this.last.id) && !this.left.has(this.last.id)) return this.last;
    const armed = countIn(p.slots, 'pistol') > 0;
    let best: Box | null = null;
    let score = Infinity;
    world.props.forEach((q, id) => {
      const kind = containerOf(world, id);
      if (!kind || LOOT[kind].time > 6 || known(id) || this.left.has(id)) return;
      if ((q.x - base.x) ** 2 + (q.y - base.y) ** 2 > AROUND ** 2) return;
      const gift = !armed && (world.gifts.get(id)?.some(g => g.id === 'pistol') ?? false);
      const d = Math.sqrt((q.x - p.x) ** 2 + (q.y - p.y) ** 2) - (gift ? 5000 : 0);
      if (d >= score) return;
      score = d;
      best = { id, x: q.x, y: q.y };
    });
    this.last = best;
    return best;
  }

  /** Can somebody who stands there lay hands on it? */
  reaches(sim: Sim, id: number, x: number, y: number): boolean {
    const q = sim.world.props[id];
    const d = Math.sqrt((q.x - x) ** 2 + (q.y - y) ** 2);
    if (d > 26) return false;
    return d < 10 || sees(sim.world, x, y, q.x, q.y, EDGE_BLOCKS);
  }
}
