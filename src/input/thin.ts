import type { AimContext } from '../app/contracts.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../data/zombies.ts';
import type { Sim } from '../sim/sim.ts';
import { ZState } from '../sim/state.ts';
import { isSeen } from './assist.ts';
import { CORNER, FIGHT, type ButtonId, type Rect, type TouchLayout } from './layout.ts';
import { CHEST, length, TILT } from './math.ts';

/** A button, or the ring round one of the thumbs. */
export type Control = ButtonId | 'move' | 'aim';

/** The words of the context button have to be read whoever stands behind them. */
const BUTTONS: readonly ButtonId[] = [...FIGHT.filter(id => id !== 'context'), ...CORNER];
/** A control stays thin for so long after the last one has left it, or a crowd would make it flicker. */
export const STAYS_MS = 400;
/** The ring is round: its box, without the corners. */
const ROUND = 0.8;

/**
 * Lying down, the thumbs and their buttons cover the very side one aims at. What lies over somebody who is awake and
 * can be seen gets thin, so that he does not vanish under it.
 */
export class Thin {
  private readonly until = new Map<Control, number>();

  is(id: Control, now: number): boolean {
    return (this.until.get(id) ?? 0) > now;
  }

  /** Once per drawn frame. `ctx` says where the chest of the player stands on the page. */
  look(sim: Sim, ctx: AimContext, layout: TouchLayout, now: number): void {
    if (layout.portrait) return;
    const { player: p, zombies: z } = sim.s;
    const cos = Math.cos(ctx.angle);
    const sin = Math.sin(ctx.angle);
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] !== 1 || z.state[i] === ZState.Sleep) continue;
      const dx = z.x[i] - p.x;
      const dy = z.y[i] - p.y;
      const { radius, height } = ZOMBIES[ZOMBIE_KINDS[z.kind[i]]];
      const x = ctx.px + (dx * cos - dy * sin) * ctx.scale;
      const feet = ctx.py + ((dx * sin + dy * cos) * TILT + CHEST) * ctx.scale;
      const half = radius * ctx.scale;
      const box: Rect = { x: x - half, y: feet - height * ctx.scale, w: 2 * half, h: height * ctx.scale };
      const over = controlsAt(layout, box);
      if (over.length > 0 && isSeen(sim, i, length(dx, dy)))
        for (const id of over) this.until.set(id, now + STAYS_MS);
    }
  }
}

const meet = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** All controls that this figure stands under, at least in part. */
function controlsAt(layout: TouchLayout, box: Rect): Control[] {
  const found: Control[] = BUTTONS.filter(id => meet(layout.spots[id], box));
  const r = layout.radius * ROUND;
  for (const id of ['move', 'aim'] as const) {
    const { x, y } = layout[id];
    if (meet({ x: x - r, y: y - r, w: 2 * r, h: 2 * r }, box)) found.push(id);
  }
  return found;
}
