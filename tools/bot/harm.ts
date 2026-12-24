import { SPECIAL, ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { ZFlag } from '../../src/sim/state.ts';
import { GRAVITY } from '../../src/sim/throw.ts';

/** Where it hurts to stand, now or in a moment. */
export class Harm {
  /** x, y, radius. */
  private readonly hot: [number, number, number][] = [];

  get any(): boolean {
    return this.hot.length > 0;
  }

  at(x: number, y: number, more: number): boolean {
    return this.hot.some(([sx, sy, r]) => (sx - x) ** 2 + (sy - y) ** 2 < (r + more) ** 2);
  }

  /** `grade`: a good player sees acid coming a little earlier. */
  look(sim: Sim, grade: number): void {
    const { shots, patches, zombies: z, player: p } = sim.s;
    this.hot.length = 0;
    for (const q of shots) {
      if (q.kind !== 'acid') continue;
      const left = (q.vz + Math.sqrt(Math.max(0, q.vz * q.vz + 2 * GRAVITY * q.z))) / GRAVITY;
      if (left < 0.75 * grade) this.hot.push([q.x + q.vx * left, q.y + q.vy * left, SPECIAL.acidRadius + 6]);
    }
    for (const q of patches) if (q.kind === 'acid' || q.kind === 'fire') this.hot.push([q.x, q.y, q.radius + 4]);
    // Nobody stays next to a boomer, and nobody who has seen a giant charge waits for it in its way.
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0) continue;
      const kind = ZOMBIE_KINDS[z.kind[i]];
      if (kind !== 'boomer' && kind !== 'giant') continue;
      const far = Math.sqrt((z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2);
      if (kind === 'boomer') {
        if (far < 90) this.hot.push([z.x[i], z.y[i], SPECIAL.boomRadius + 4]);
        continue;
      }
      if ((z.flags[i] & (ZFlag.Preparing | ZFlag.Charging)) === 0 || far >= 170) continue;
      for (let k = 0; k <= far + 30; k += 14)
        this.hot.push([z.x[i] + ((p.x - z.x[i]) / far) * k, z.y[i] + ((p.y - z.y[i]) / far) * k, 16]);
    }
  }
}
