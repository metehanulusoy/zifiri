import { ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { Who } from '../../src/sim/gridmap.ts';
import { openLine } from '../../src/sim/reach.ts';
import type { Sim } from '../../src/sim/sim.ts';

/** How far a roll carries. */
const FAR = 52;
/** Whoever is nearer than this reaches out for the player, a giant from a little further. */
const ARM = { common: 30, big: 40 } as const;

const isBig = (sim: Sim, i: number): boolean => {
  const kind = ZOMBIE_KINDS[sim.s.zombies.kind[i]];
  return kind === 'giant' || kind === 'shepherd';
};

/** Three of the common dead at arm's length, or one giant. */
export function isPressed(sim: Sim): boolean {
  const { player: p, zombies: z } = sim.s;
  let press = 0;
  for (let i = 0; i < z.n && press < 3; i++) {
    if (z.alive[i] === 0) continue;
    const big = isBig(sim, i);
    const arm = big ? ARM.big : ARM.common;
    if ((z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 > arm * arm) continue;
    if (openLine(sim, p.x, p.y, z.x[i], z.y[i], Who.Zombie, 1)) press += big ? 3 : 1;
  }
  return press >= 3;
}

/** The direction with the fewest of them where a roll ends, null without any. `cost` is what a place is worth itself. */
export function gap(sim: Sim, cost: (x: number, y: number) => number): [number, number] | null {
  const { player: p, zombies: z } = sim.s;
  let best: [number, number] | null = null;
  let least = Infinity;
  for (let k = 0; k < 16; k++) {
    const way: [number, number] = [Math.cos((k / 8) * Math.PI), Math.sin((k / 8) * Math.PI)];
    const x = p.x + way[0] * FAR;
    const y = p.y + way[1] * FAR;
    let v = cost(x, y);
    if (v >= least || !openLine(sim, p.x, p.y, x, y, Who.Friend)) continue;
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0) continue;
      const d = Math.sqrt((z.x[i] - x) ** 2 + (z.y[i] - y) ** 2);
      if (d < 60) v += (1 - d / 60) * (isBig(sim, i) ? 4 : 1);
    }
    if (v >= least) continue;
    least = v;
    best = way;
  }
  return best;
}
