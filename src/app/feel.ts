import { rumble } from '../input/index.ts';
import { WEAPONS, WEAPON_IDS } from '../data/weapons.ts';
import type { StageView } from '../render/stage.ts';
import { Ev } from '../sim/bus.ts';
import type { InputFrame } from '../sim/input.ts';
import type { Sim } from '../sim/sim.ts';
import { ZState } from '../sim/state.ts';

/** The picture leans this far towards the aim, world pixels. */
const LEAN = { mouse: 48, touch: 26, share: 0.22 } as const;

/** Shows more of the side the player aims at. */
export function lean(view: StageView, f: InputFrame, touch: boolean): void {
  const far = Math.sqrt(f.ax * f.ax + f.ay * f.ay) || 1;
  const by = Math.min(touch ? LEAN.touch : LEAN.mouse, far * LEAN.share) / far;
  view.leadX = f.ax * by;
  view.leadY = f.ay * by;
}

/** Whoever is closer than this and coming will be there before the hands have found their places. */
const CLOSE = 260;

/** Is somebody after the player right now? */
export function isHunted({ s }: Sim): boolean {
  const { zombies: z, player: p } = s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || (z.state[i] !== ZState.Chase && z.state[i] !== ZState.Attack)) continue;
    if ((z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 < CLOSE * CLOSE) return true;
  }
  return false;
}

/** The strongest thing of a frame wins; the motors cannot play two at once. */
const now = { strong: 0, weak: 0, ms: 0 };

function feel(strong: number, weak: number, ms: number): void {
  now.strong = Math.max(now.strong, strong);
  now.weak = Math.max(now.weak, weak);
  now.ms = Math.max(now.ms, ms);
}

/** What the hands notice: own shots and wounds, blasts and blows close by. Call it before the bus is cleared. */
export function shakeHands(sim: Sim): void {
  const { bus } = sim;
  const { player: p } = sim.s;
  now.strong = now.weak = now.ms = 0;
  for (let e = 0; e < bus.n; e++) {
    const a = bus.a(e);
    const far = Math.hypot(bus.x(e) - p.x, bus.y(e) - p.y);
    switch (bus.type[e]) {
      case Ev.Hurt:
        // Hunger and thirst nibble all the time; the pad would never be still.
        if (a >= 4) feel(Math.min(1, 0.3 + a / 40), 0.4, 170);
        break;
      case Ev.Shot: {
        if (far > 20) break;
        const w = WEAPONS[WEAPON_IDS[a]];
        const push = w.type === 'gun' ? Math.min(1, (w.damage * w.pellets) / 110) : 0;
        feel(push * 0.6, 0.15 + push * 0.5, 45 + push * 60);
        break;
      }
      case Ev.HitZombie:
        if (far < 40) feel(0, 0.25, 40);
        break;
      case Ev.Explosion:
        if (far < 420) feel(1 - far / 420, 0.6 * (1 - far / 420), 320);
        break;
      case Ev.Crash:
        if (far < 40) feel(0.3 + a * 0.7, 0.5, 160);
        break;
      case Ev.StructureBroken:
        if (far < 200) feel(0.35, 0.35, 140);
        break;
      case Ev.Died:
        feel(1, 1, 500);
        break;
    }
  }
  if (now.ms > 0) rumble(now.strong, now.weak, now.ms);
}
