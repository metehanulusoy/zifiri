import { datan2, dcos, dsin } from '../../core/dmath.ts';
import { PROPS, type PropDef } from '../../data/props.ts';
import type { World } from '../../world/grid.ts';
import { withinReach } from '../interact.ts';
import { propsNear } from '../near.ts';
import { strikes } from '../reach.ts';
import type { Sim } from '../sim.ts';

/** Point where the hand rests and its distance; reused so that nothing is allocated. */
export const hand = { x: 0, y: 0, d: 0 };

const defs = PROPS as Record<string, PropDef | undefined>;

/** Nearest point of a prop's footprint. */
export function handOn(w: World, prop: number, x: number, y: number): void {
  const p = w.props[prop];
  const [a, b] = defs[p.kind]?.foot ?? [0, 0];
  const fw = p.rot & 1 ? b : a;
  const fl = p.rot & 1 ? a : b;
  hand.x = Math.max(p.x - fw / 2, Math.min(p.x + fw / 2, x));
  hand.y = Math.max(p.y - fl / 2, Math.min(p.y + fl / 2, y));
  hand.d = Math.sqrt((hand.x - x) ** 2 + (hand.y - y) ** 2);
}

/** Can the hand get there? Over a garden fence yes, through a house wall no, however close it is. */
export function handReaches(sim: Sim): boolean {
  const { player: p } = sim.s;
  return withinReach(sim, hand.x, hand.y) && strikes(sim, p.x, p.y, hand.x, hand.y);
}

/** Eyes on the work: otherwise the body turns with the mouse and swings the axe into thin air. */
export function watchWork(sim: Sim, x: number, y: number): true {
  const { player: p } = sim.s;
  if ((x - p.x) ** 2 + (y - p.y) ** 2 > 1) p.angle = datan2(y - p.y, x - p.x);
  return true;
}

/** The same for everything that is done right where the hand rests. */
export function watchHands(sim: Sim): true {
  const { focus } = sim.s.player;
  return focus ? watchWork(sim, focus.x, focus.y) : true;
}

/** Half the length of the longest thing that nature deeds care about. */
const LONGEST = 20;

/** The best prop in reach that is wanted, or -1. What the player faces wins over what lies behind him. */
export function bestProp(sim: Sim, x: number, y: number, near: number, wants: (prop: number) => boolean): number {
  const { angle } = sim.s.player;
  const fx = dcos(angle);
  const fy = dsin(angle);
  let best = -1;
  let score = Infinity;
  propsNear(sim, x, y, near + LONGEST, i => {
    if (sim.world.props[i].z !== 0 || !wants(i)) return;
    handOn(sim.world, i, x, y);
    if (hand.d > near) return;
    const dx = hand.x - x;
    const dy = hand.y - y;
    const v = hand.d + 9 * (1 - (dx * fx + dy * fy) / Math.max(1, hand.d));
    if (v >= score || !handReaches(sim)) return;
    score = v;
    best = i;
  });
  if (best >= 0) handOn(sim.world, best, x, y);
  return best;
}
