import { TICKS } from '../data/game.ts';
import { GLARE, LIGHTS } from '../data/player.ts';
import { collectLamps, isIndoors } from './light.ts';
import { addHeat } from './noise.ts';
import type { Sim, System } from './sim.ts';
import { ZFlag, type GameState } from './state.ts';
import { daylight } from './time.ts';

/**
 * True while no wave has been announced and nobody of the horde is near the walls: light serves no one then, it only
 * tells the valley where somebody lives.
 */
export function yardIsEmpty(s: GameState): boolean {
  const { night, zombies: z, base } = s;
  if (night.queue.length > 0) return false;
  for (const w of night.waves) if (w.state === 1) return false;
  for (let i = 0; i < z.n; i++) {
    // Whoever still waits in the dark for the others gives nothing away yet.
    if (z.alive[i] === 0 || (z.flags[i] & (ZFlag.Wave | ZFlag.Gathering)) !== ZFlag.Wave) continue;
    const dx = z.x[i] - base.x;
    const dy = z.y[i] - base.y;
    if (dx * dx + dy * dy < GLARE.near * GLARE.near) return false;
  }
  return true;
}

/**
 * Glare: every lamp that burns over an empty yard in the dark makes the next wave bigger, second by second. With the
 * horde at the wall light is free. Light at home is paid for here and nowhere else; a lamp further out leaves heat
 * where it stands instead.
 */
function shine(sim: Sim): void {
  const { s } = sim;
  if (s.tick % TICKS !== 0) return;
  const { base } = s;
  const { list, n } = collectLamps(sim);
  let now = 0;
  let inside = 0;
  let street = false;
  for (let k = 0; k < n; k++) {
    const l = list[k];
    const dx = l.x - base.x;
    const dy = l.y - base.y;
    if (dx * dx + dy * dy > GLARE.radius * GLARE.radius) {
      // A flare gave all its heat when it was lit.
      if (l.kind !== 'flare') addHeat(sim, l.x, l.y, LIGHTS[l.kind].heat);
      continue;
    }
    if (l.kind === 'street') {
      if (!street) now += GLARE.points.street;
      street = true;
    } else if (isIndoors(sim, l.x, l.y)) inside += GLARE.indoors;
    else now += GLARE.points[l.kind];
  }
  base.glow = now + Math.min(1, inside);
  base.traceT = yardIsEmpty(s) ? base.traceT + 1 : 0;
  if (isWasted(s)) base.trace += (base.glow - GLARE.free) * (1 - daylight(s));
}

/** A flare gives off all its heat when it is lit, but not at home, where its light is paid for as glare. */
export function flareHeat(sim: Sim, x: number, y: number): void {
  const { base } = sim.s;
  if ((x - base.x) ** 2 + (y - base.y) ** 2 > GLARE.radius ** 2) addHeat(sim, x, y, LIGHTS.flare.heat);
}

/** True while light is being wasted: the next wave grows with every second of it. By day nobody sees a lamp. */
export function isWasted(s: GameState): boolean {
  return s.base.traceT > GLARE.grace && s.base.glow > GLARE.free && daylight(s) < 1;
}

/** What the wasted light does to the next wave: 1 is no change. */
export function glareFactor(s: GameState): number {
  return Math.min(GLARE.cap, 1 + s.base.trace * GLARE.share);
}

export const glare: System = { name: 'glare', step: shine };
