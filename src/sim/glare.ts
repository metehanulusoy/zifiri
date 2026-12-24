import { clamp } from '../core/dmath.ts';
import { TICKS } from '../data/game.ts';
import { GLARE, LIGHTS } from '../data/player.ts';
import { collectLamps, isIndoors } from './light.ts';
import { addHeat } from './noise.ts';
import type { Sim, System } from './sim.ts';
import type { GameState } from './state.ts';

/**
 * Glare: how brightly the base shines into the valley right now, and its average since the last wave.
 * A lamp that was just switched off lingers for some seconds, so flicking switches at the right instant gains nothing.
 * Light at home is paid for here and nowhere else; a lamp further out leaves heat where it stands instead.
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
  now += Math.min(1, inside);
  base.glow = now >= base.glow ? now : Math.max(now, base.glow - Math.max(0.35, (base.glow - now) / GLARE.linger));
  base.traceT++;
  base.trace += (base.glow - base.trace) / base.traceT;
}

/** What the average glare does to the next wave: 1 is no change. */
export function glareFactor(s: GameState): number {
  return clamp(1 + (s.base.trace - GLARE.free) * GLARE.share, 1, GLARE.cap);
}

export const glare: System = { name: 'glare', step: shine };
