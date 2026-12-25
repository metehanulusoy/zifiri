import type { Rng } from '../../src/core/rng.ts';
import type { InputFrame } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';

/** Ticks without getting on after which somebody steps aside, and how long that step is. */
const CAUGHT = 18;
const ASIDE = 16;

/** Caught on a corner or on the arm of a chair everybody steps aside without thinking about it. */
export class Feet {
  private readonly sim: Sim;
  private readonly rng: Rng;
  private x = 0;
  private y = 0;
  private since = 0;
  private until = 0;
  private side = 1;

  constructor(sim: Sim, rng: Rng) {
    this.sim = sim;
    this.rng = rng;
  }

  free(f: InputFrame): void {
    const { player: p, tick } = this.sim.s;
    const goes = (f.mx !== 0 || f.my !== 0) && p.mode === 'free' && !p.action;
    if (goes && tick < this.until) {
      [f.mx, f.my] = [-f.my * this.side, f.mx * this.side];
      return;
    }
    if (!goes || (p.x - this.x) ** 2 + (p.y - this.y) ** 2 > 9) {
      this.x = p.x;
      this.y = p.y;
      this.since = tick;
    } else if (tick - this.since >= CAUGHT) {
      this.side = this.rng.chance(0.5) ? 1 : -1;
      this.until = tick + ASIDE;
      this.since = this.until;
    }
  }
}
