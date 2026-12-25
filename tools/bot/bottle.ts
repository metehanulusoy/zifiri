import { Btn, type InputFrame } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { ZFlag } from '../../src/sim/state.ts';
import { TILE } from '../../src/world/grid.ts';
import type { Pockets } from './pockets.ts';

/** Nearer than this the thrower would burn as well, further away it takes too long. */
const NEAREST = 66;
const FURTHEST = 165;
/** A bottle is worth more than this many of them. */
const FEW = 6;

/** A bottle for the thickest crowd, as long as nothing of one's own stands in it. */
export class Bottle {
  private readonly sim: Sim;
  private readonly pockets: Pockets;
  private crowd: { x: number; y: number; until: number } | null = null;

  constructor(sim: Sim, pockets: Pockets) {
    this.sim = sim;
    this.pockets = pockets;
  }

  /** True while the hands are busy with it. */
  use(f: InputFrame): boolean {
    const { player: p, tick } = this.sim.s;
    const slot = this.pockets.slotOf('molotov');
    if (slot < 0) {
      this.crowd = null;
      return false;
    }
    if (!this.crowd && tick % 30 === 0) this.crowd = this.thickest();
    if (!this.crowd) return false;
    if (tick > this.crowd.until) {
      this.crowd = null;
      return false;
    }
    f.ax = this.crowd.x - p.x;
    f.ay = this.crowd.y - p.y;
    if (p.hot !== slot) {
      if (tick % 6 === 0) f.cmds.push({ type: 'slot', i: slot });
      return true;
    }
    if (p.cool > 0 || p.action) return true;
    f.buttons |= Btn.Fire;
    this.crowd = null;
    return true;
  }

  private thickest(): { x: number; y: number; until: number } | null {
    const { player: p, zombies: z, structures, tick } = this.sim.s;
    let found: { x: number; y: number; until: number } | null = null;
    let most = FEW;
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0 || (z.flags[i] & ZFlag.Wave) === 0) continue;
      const d = Math.sqrt((z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2);
      if (d < NEAREST || d > FURTHEST) continue;
      let n = 0;
      for (let k = 0; k < z.n; k++)
        if (z.alive[k] === 1 && (z.x[k] - z.x[i]) ** 2 + (z.y[k] - z.y[i]) ** 2 < 34 ** 2) n++;
      if (n <= most) continue;
      if (structures.some(st => st && (st.x * TILE + 8 - z.x[i]) ** 2 + (st.y * TILE + 8 - z.y[i]) ** 2 < 50 ** 2))
        continue;
      most = n;
      found = { x: z.x[i], y: z.y[i], until: tick + 40 };
    }
    return found;
  }
}
