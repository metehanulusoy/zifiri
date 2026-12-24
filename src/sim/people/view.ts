import type { Sim } from '../sim.ts';
import type { Person } from '../state.ts';
import { gunOf } from './guard.ts';
import { hearthOf, mindOf, type Doing } from './mind.ts';
import { fact } from './roster.ts';

/** How somebody looks right now, for the picture. */
export interface PersonView {
  /** Not to be drawn: away, on the player's back, in the truck, or no longer there. */
  hidden: boolean;
  /** `stand` includes walking; `hammer` and `craft` have busy hands, `guard` holds a gun up. */
  doing: Doing;
  /** Index of the weapon in hand, or -1. */
  gun: number;
  /** Ticks since the last shot or stroke of the hammer. */
  since: number;
  /** Middle of the body between two steps, `k` is the share of the step. In bed it lies on the mattress. */
  x: number;
  y: number;
  angle: number;
  lift: number;
}

const view: PersonView = { hidden: false, doing: 'stand', gun: -1, since: 0, x: 0, y: 0, angle: 0, lift: 0 };

/** Reads one person for the picture. The same object comes back every time. */
export function showPerson(sim: Sim, p: Person, k = 1): PersonView {
  const h = hearthOf(sim);
  const m = mindOf(h, p);
  view.hidden = p.state === 'gone' || p.state === 'away' || p.state === 'carried';
  view.doing = m.doing;
  view.gun = m.doing === 'guard' ? gunOf(p) : -1;
  view.since = sim.s.tick - m.struck;
  view.x = p.px + (p.x - p.px) * k;
  view.y = p.py + (p.y - p.py) * k;
  view.angle = p.angle;
  view.lift = 0;
  if (p.state === 'dead') {
    // The body is carried out at dawn.
    view.hidden = fact(sim.s, p, 'lies') !== sim.s.day;
    view.doing = 'lie';
    return view;
  }
  const bed = m.asleep ? h.beds[m.bed] : undefined;
  if (bed) {
    view.x = bed.x;
    view.y = bed.y;
    view.angle = bed.angle;
    view.lift = bed.lift;
  }
  return view;
}
