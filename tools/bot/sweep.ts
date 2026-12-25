import { strikes } from '../../src/sim/reach.ts';
import type { Sim } from '../../src/sim/sim.ts';

/** So far a blow reaches, body included, and so many of them it meets at once. */
const REACH = 27;
const MOST = 3;
/** Cosine of half the arc, a little inside of what the crowbar and the machete really cover. */
const ARC = 0.46;
/** Whoever stands on somebody's toes is hit in any direction. */
const TOES = 9;

/** How many of them stand at arm's length with nothing in between. */
export function atArm(sim: Sim): number {
  const { player: p, zombies: z } = sim.s;
  let n = 0;
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 <= REACH * REACH)
      if (strikes(sim, p.x, p.y, z.x[i], z.y[i])) n++;
  return n;
}

/** The direction in which one blow meets the most of them, null when there is no choice. */
export function bestSwing(sim: Sim): [number, number] | null {
  const { player: p, zombies: z } = sim.s;
  const near: { x: number; y: number; d: number }[] = [];
  for (let i = 0; i < z.n && near.length < 12; i++) {
    if (z.alive[i] === 0) continue;
    const dx = z.x[i] - p.x;
    const dy = z.y[i] - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= REACH && strikes(sim, p.x, p.y, z.x[i], z.y[i])) near.push({ x: dx / (d || 1), y: dy / (d || 1), d });
  }
  if (near.length < 2) return null;
  let best: [number, number] | null = null;
  let most = 0;
  // Straight at each of them and in the middle between any two; of equal ones the first, straight before between.
  for (let a = 0; a < near.length; a++)
    for (let b = a; b < near.length; b++) {
      const x = near[a].x + near[b].x;
      const y = near[a].y + near[b].y;
      const l = Math.sqrt(x * x + y * y);
      if (l < 0.1) continue;
      let n = 0;
      for (const q of near) if (q.d <= TOES || (q.x * x + q.y * y) / l >= ARC) n++;
      const v = Math.min(MOST, n) - (a === b ? 0 : 0.5);
      if (v <= most) continue;
      most = v;
      best = [x / l, y / l];
    }
  return best;
}
