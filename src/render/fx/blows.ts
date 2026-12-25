import { Cause, CAUSE_KIND, Ev } from '../../sim/bus.ts';
import type { Sim } from '../../sim/sim.ts';
import type { Shot } from '../../sim/state.ts';
import { BLOW_TIME, type Camera } from '../camera.ts';

interface Place {
  x: number;
  y: number;
}

/** Blows from nearly the same side are one: the cosine of the angle between them. */
const SAME = 0.94;
/** Seconds a gob may fly at the most; its clock starts there. */
const FLIGHT = 5;

/** Where a gob was spat. It flies straight on, so the way back leads to the mouth it came from. */
function mouth(q: Shot): Place {
  const flown = FLIGHT - q.t;
  return { x: q.x - q.vx * flown, y: q.y - q.vy * flown };
}

/**
 * Finds out who hit the player from outside the picture. Hands and teeth reach him only from close by, where he
 * sees them; gobs and blasts come from further away. The display shows the side at its rim.
 */
export class Blows {
  /** The gobs of the last picture: once it has landed, nobody knows any more who spat it. */
  private gobs: { from: Place; z: number }[] = [];

  follow(sim: Sim, cam: Camera, dt: number): void {
    const { bus, s } = sim;
    const { player: p } = s;
    // One that was renewed outlives those that came after it, so every one is asked for itself.
    for (let k = cam.blows.length - 1; k >= 0; k--) if ((cam.blows[k].t -= dt) <= 0) cam.blows.splice(k, 1);
    for (let e = 0; e < bus.n; e++) {
      if (bus.type[e] !== Ev.Hurt) continue;
      const from = this.source(sim, bus.c(e));
      if (!from || cam.sees(from.x, from.y, -4, -14)) continue;
      const d = Math.hypot(from.x - p.x, from.y - p.y) || 1;
      const [x, y] = [(from.x - p.x) / d, (from.y - p.y) / d];
      const old = cam.blows.find(b => b.x * x + b.y * y > SAME);
      if (old) Object.assign(old, { x, y, t: BLOW_TIME });
      else cam.blows.push({ x, y, t: BLOW_TIME });
    }
    if (this.gobs.length > 0) this.gobs = [];
    for (const q of s.shots) if (q.kind === 'acid') this.gobs.push({ from: mouth(q), z: q.z });
  }

  private source(sim: Sim, why: number): Place | null {
    const { bus } = sim;
    const { player: p } = sim.s;
    const cause = why % CAUSE_KIND;
    // Without a kind it is only the puddle under his feet.
    if (cause === Cause.Acid && why >= CAUSE_KIND)
      return this.gobs.reduce((low, q) => (q.z < low.z ? q : low), this.gobs[0])?.from ?? null;
    if (cause !== Cause.Blast) return null;
    let best: Place | null = null;
    let near = Infinity;
    for (let e = 0; e < bus.n; e++) {
      if (bus.type[e] !== Ev.Explosion) continue;
      const d = Math.hypot(bus.x(e) - p.x, bus.y(e) - p.y);
      if (d < near) [near, best] = [d, { x: bus.x(e), y: bus.y(e) }];
    }
    return best;
  }
}
