import type { PropKind } from '../../data/props.ts';
import { Ground, MAP, type SideId } from '../grid.ts';
import { distances } from './edge.ts';
import { noiseMap } from './noise.ts';
import { On, put, Use, type Site } from './site.ts';

/** Most leaves are still green in early October. The wild fruit trees turn first and light up the slopes. */
const LEAFY: readonly PropKind[] = ['tree', 'tree', 'tree', 'hazel', 'fruitTree'];

/** What grows where nobody has built. The density follows the noise that also painted the forest floor. */
export function growWoods(s: Site): void {
  const rng = s.rng('woods');
  const { w, use, woods, town } = s;
  const glade = noiseMap(9, w.seed + 51);
  const mix = noiseMap(24, w.seed + 52);
  // The first tile beside a path stays free, so that nobody has to squeeze past trunks.
  const path = distances(i => use[i] === Use.Way || use[i] === Use.Road);
  const floor: readonly PropKind[] = ['fern', 'fern', 'bush', 'mushrooms', 'fern', 'bush', 'flowers'];
  const bulky: readonly PropKind[] = ['rock', 'stump', 'logs', 'fallenTree', 'boulder', 'rock', 'stump'];
  for (let y = 3; y < MAP - 3; y++)
    for (let x = 3; x < MAP - 3; x++) {
      const i = y * MAP + x;
      if (use[i] !== Use.Free) continue;
      const g = w.ground[i];
      if (g === Ground.Sand || g === Ground.Gravel) continue;
      const open = glade[i] > 0.66 ? 0.12 : 1;
      const near = path[i] < 1.2 ? 0.05 : path[i] < 2.3 ? 0.45 : 1;
      const dense = (0.02 + woods[i] * woods[i] * 0.46) * open * near;
      const tx = x + rng.range(0.22, 0.78);
      const ty = y + rng.range(0.22, 0.78);
      const roll = rng.float();
      if (roll < dense) {
        const leafy = mix[i] * 0.55 + town[i] * 0.5 + (woods[i] < 0.3 ? 0.22 : 0);
        const kind = rng.chance(0.045) ? 'deadTree' : rng.chance(leafy - 0.18) ? rng.pick(LEAFY) : 'pine';
        const variant = kind === 'fruitTree' ? 9 + rng.int(3) : rng.int(8);
        put(s, kind, tx, ty, { variant, rot: rng.int(4) as SideId });
      } else if (roll < dense + 0.012 * near * (0.4 + woods[i])) {
        put(s, rng.pick(bulky), x + 0.5, y + 0.5, { variant: rng.int(9), rot: rng.int(4) as SideId });
      } else if (roll < dense + 0.03 + woods[i] * 0.09) {
        put(s, rng.pick(floor), tx, ty, { variant: rng.int(9), rot: rng.int(4) as SideId, on: On.open });
      }
    }
}
