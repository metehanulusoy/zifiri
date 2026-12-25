import { angleDiff, datan2, dcos, dsin, PI } from '../../core/dmath.ts';
import { WEDGE } from '../../data/nature.ts';
import { isFree } from '../collide.ts';
import { Who } from '../gridmap.ts';
import { noWall } from '../reach.ts';
import type { Sim } from '../sim.ts';
import type { Vehicle } from '../state.ts';
import { DT } from '../time.ts';
import { SHAPES } from './body.ts';
import { turnBy } from './drive.ts';
import type { Mind, Pose } from './mind.ts';

function fits(sim: Sim, x: number, y: number, angle: number): boolean {
  const { at, r } = SHAPES.truck;
  const c = dcos(angle);
  const s = dsin(angle);
  return at.every(k => isFree(sim, x + c * k, y + s * k, r, Who.Wheels));
}

/** Can it get going from here, ahead or back, without touching anything? */
const rolls = (sim: Sim, x: number, y: number, angle: number): boolean =>
  [1, -1].some(way => WEDGE.run.every(d => fits(sim, x + dcos(angle) * d * way, y + dsin(angle) * d * way, angle)));

/**
 * The nearest place with room for the whole truck, at least `far` pixels away and on the same side of all walls.
 * Straight back comes first, then more and more to the sides; the truck is turned as little as possible.
 */
function wayOut(sim: Sim, v: Vehicle, far: number): Pose | null {
  for (let r = far; r < far + WEDGE.look; r += 4)
    for (let k = 0; k < 16; k++) {
      const aside = ((k & 1 ? 1 : -1) * ((k + 1) >> 1) * PI) / 8;
      const x = v.x + dcos(v.angle + PI + aside) * r;
      const y = v.y + dsin(v.angle + PI + aside) * r;
      if (!noWall(sim, v.x, v.y, x, y, Who.Wheels)) continue;
      for (let j = 0; j < 8; j++) {
        const angle = v.angle + ((j & 1 ? 1 : -1) * ((j + 1) >> 1) * PI) / 8;
        if (fits(sim, x, y, angle) && rolls(sim, x, y, angle)) return { x, y, angle };
      }
    }
  return null;
}

/** Slides on towards the free place. Returns false when there is nowhere to go. */
function slide(v: Vehicle, m: Mind): boolean {
  const { out } = m.wedge;
  if (!out) return false;
  const dx = out.x - v.x;
  const dy = out.y - v.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const k = Math.min(1, (WEDGE.pace * DT) / Math.max(d, 1e-6));
  v.x += dx * k;
  v.y += dy * k;
  turnBy(v, angleDiff(v.angle, out.angle) * k);
  v.vx = v.vy = v.speed = 0;
  m.yaw[v.id] = 0;
  if (k === 1) m.wedge.out = null;
  return true;
}

/**
 * Trees and wrecks can hold the truck so fast that no wheel gets it out again. When the driver has pushed in
 * different directions for a while and got nowhere, it comes free. Returns true while it does.
 */
export function comeFree(sim: Sim, v: Vehicle, m: Mind): boolean {
  if (slide(v, m)) return true;
  const { mx, my } = sim.input;
  const w = m.wedge;
  if ((v.x - w.x) ** 2 + (v.y - w.y) ** 2 > WEDGE.play ** 2) {
    Object.assign(w, { x: v.x, y: v.y, t: 0, turned: false });
    return false;
  }
  if (mx * mx + my * my < 0.25 || m.brake > 0 || m.leaving) return false;
  const way = datan2(my, mx);
  if (w.t === 0) w.way = way;
  else if (Math.abs(angleDiff(w.way, way)) > 1) w.turned = true;
  w.t += v.vx * v.vx + v.vy * v.vy < WEDGE.still ** 2 ? DT * 2 : DT;
  if (w.t < WEDGE.after || !w.turned) return false;
  // Caught again near the last place: this time it has to go further.
  const again = (v.x - w.lastX) ** 2 + (v.y - w.lastY) ** 2 < WEDGE.clear ** 2;
  Object.assign(w, { t: 0, turned: false, lastX: v.x, lastY: v.y, times: again ? w.times + 1 : 0 });
  w.out = wayOut(sim, v, WEDGE.near + WEDGE.more * w.times);
  return w.out !== null;
}
