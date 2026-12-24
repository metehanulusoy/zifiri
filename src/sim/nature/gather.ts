import { dcos, dsin, TAU } from '../../core/dmath.ts';
import { hash2f } from '../../core/rng.ts';
import { FORAGE, TEA, type ForageKind } from '../../data/nature.ts';
import { makeStack } from '../bag.ts';
import { handOver } from '../economy/drops.ts';
import { withinReach } from '../interact.ts';
import { isIndoors } from '../light.ts';
import { propsNear } from '../near.ts';
import { say, tally } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import { bestProp, hand, watchHands } from './hand.ts';
import { daysSince, mark, timesToday } from './marks.ts';

export const tea: Deed = {
  kind: 'tea',
  find(sim, x, y) {
    const { s, world } = sim;
    if (timesToday(s, 'tea') >= TEA.perDay) return null;
    const fresh = (i: number): boolean => world.props[i].kind === 'tea' && daysSince(s, `tea${i}`) >= TEA.rest;
    const i = bestProp(sim, x, y, TEA.near, fresh);
    if (i < 0) return null;
    return { kind: 'tea', id: i, x: hand.x, y: hand.y, label: 'act.tea', arg: '', hold: TEA.time, rank: 5.6 };
  },
  during: watchHands,
  done(sim, id) {
    const { s } = sim;
    mark(s, `tea${id}`);
    if (!sim.rng.loot.chance(TEA.chance)) {
      say(sim, 'say.teaNone');
      return;
    }
    mark(s, 'tea');
    handOver(sim, makeStack('tea'));
    say(sim, 'say.tea');
  },
};

/** Where the find of a plant lies; reused so that nothing is allocated. */
const lies = { x: 0, y: 0 };

/** Does this plant have something ripe today that nobody has taken yet? Then `lies` holds the place. */
function ripe(sim: Sim, prop: number): boolean {
  const { s, world } = sim;
  const p = world.props[prop];
  const chance = (FORAGE.chance as Partial<Record<string, number>>)[p.kind];
  if (!chance || p.z !== 0 || hash2f(prop, s.day, s.seed) >= chance) return false;
  if (daysSince(s, `find${prop}`) === 0) return false;
  // Chestnuts lie on the ground around the trunk, but in no house; everything else hangs on the plant itself.
  const a = hash2f(prop, s.day, s.seed + 1) * TAU;
  const r = p.kind === 'tree' ? FORAGE.aside : 0;
  lies.x = p.x + dcos(a) * r;
  lies.y = p.y + dsin(a) * r;
  return !isIndoors(sim, lies.x, lies.y);
}

/** Calls `visit` for every small find around a point, so that the picture can show chestnuts in the grass. */
export function findsNear(
  sim: Sim,
  x: number,
  y: number,
  r: number,
  visit: (x: number, y: number, kind: ForageKind) => void,
): void {
  if (timesToday(sim.s, 'finds') >= FORAGE.perDay) return;
  propsNear(sim, x, y, r, i => {
    if (ripe(sim, i)) visit(lies.x, lies.y, sim.world.props[i].kind as ForageKind);
  });
}

export const forage: Deed = {
  kind: 'forage',
  find(sim, x, y) {
    const { s, world } = sim;
    if (timesToday(s, 'finds') >= FORAGE.perDay) return null;
    let best = -1;
    let least = FORAGE.near * FORAGE.near;
    let bx = 0;
    let by = 0;
    propsNear(sim, x, y, FORAGE.near + FORAGE.aside, i => {
      if (!ripe(sim, i)) return;
      const d2 = (lies.x - x) ** 2 + (lies.y - y) ** 2;
      if (d2 >= least || !withinReach(sim, lies.x, lies.y)) return;
      least = d2;
      best = i;
      bx = lies.x;
      by = lies.y;
    });
    if (best < 0) return null;
    const label = `act.pick.${world.props[best].kind}`;
    return { kind: 'forage', id: best, x: bx, y: by, label, arg: '', hold: FORAGE.time, rank: 4.5 };
  },
  during: watchHands,
  done(sim, id) {
    const { s, world } = sim;
    mark(s, `find${id}`);
    mark(s, 'finds');
    tally(sim, 'foraged');
    handOver(sim, makeStack('food'));
    say(sim, `say.pick.${world.props[id].kind}`);
  },
};
