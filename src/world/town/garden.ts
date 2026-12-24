import type { Rng } from '../../core/rng.ts';
import type { PropKind } from '../../data/props.ts';
import { Edge, Ground, Side, type SideId } from '../grid.ts';
import { part, plant, type Frame } from './frame.ts';
import { eachTile, fenceSide, fits, On, put, Use, type Rect, type Site } from './site.ts';

export type Crop = 'kale' | 'corn' | 'pumpkins' | 'beanPoles';
export const CROPS: readonly Crop[] = ['kale', 'kale', 'corn', 'pumpkins', 'beanPoles'];

/** Bed of dug earth with one plant per tile. */
export function patch(s: Site, r: Rect, crop: Crop, rng: Rng, full = 0.85): void {
  eachTile(r, (i, x, y) => {
    if (s.use[i] !== Use.Free && s.use[i] !== Use.Lot) return;
    if (s.w.building[i] !== 0) return;
    s.use[i] = Use.Lot;
    s.w.ground[i] = Ground.Field;
    if (rng.chance(full)) put(s, crop, x + 0.5, y + 0.5, { variant: rng.int(6), rot: rng.int(4) as SideId });
  });
}

/** Fence round a rectangle. Boards are missing here and there, and the listed offsets stay open. */
export function enclose(
  s: Site,
  r: Rect,
  kind: number,
  rng: Rng,
  open: Partial<Record<SideId, readonly number[]>> = {},
  missing = 0.07,
  sides: readonly SideId[] = [Side.N, Side.E, Side.S, Side.W],
): void {
  for (const side of sides) {
    const gaps = open[side] ?? [];
    // Every side can be passed somewhere: a town of dead ends would be no fun to run through.
    const n = side === Side.N || side === Side.S ? r.w : r.l;
    const hole = gaps.length > 0 ? -1 : rng.int(n);
    fenceSide(
      s,
      r,
      side,
      kind,
      at => at === hole || gaps.includes(at) || (kind !== Edge.Hedge && rng.chance(missing)),
    );
  }
}

type Corner = (s: Site, f: Frame, a: number, d: number, rng: Rng) => void;

/** Things that turn a yard into somebody's yard. Each needs about three by two tiles. */
const CORNERS: readonly Corner[] = [
  (s, f, a, d, rng) => void plant(s, f, 'washLine', a + 1.5, d + 1, { variant: rng.int(6) }),
  (s, f, a, d, rng) => {
    plant(s, f, 'woodpile', a + 1, d + 1.5, { variant: rng.int(6), rot: 0 });
    plant(s, f, 'stump', a + 2.4, d + 0.6, { variant: rng.int(3) });
  },
  (s, f, a, d, rng) => void plant(s, f, 'coop', a + 1.2, d + 1.2, { variant: rng.int(2) }),
  (s, f, a, d, rng) => void plant(s, f, 'hives', a + 1.4, d + 1.4, { variant: rng.int(3) }),
  (s, f, a, d, rng) => {
    plant(s, f, 'wheelbarrow', a + 1, d + 0.6, { variant: rng.int(3), rot: rng.int(4) as SideId });
    plant(s, f, 'barrel', a + 2.3, d + 1.4, { variant: rng.int(4) });
  },
  (s, f, a, d, rng) => {
    plant(s, f, 'cafeTable', a + 1.5, d + 1, { variant: rng.int(12) });
    plant(s, f, 'flowers', a + 0.4, d + 0.4, { variant: rng.int(5) });
  },
  (s, f, a, d, rng) => void plant(s, f, 'fruitTree', a + 1.25, d + 1.25, { variant: rng.int(9) }),
  (s, f, a, d, rng) => void plant(s, f, 'fruitTree', a + 1.25, d + 0.75, { variant: rng.int(9) }),
  (s, f, a, d, rng) => void plant(s, f, 'hazel', a + 1.25, d + 1.25, { variant: rng.int(9) }),
  (s, f, a, d, rng) => {
    plant(s, f, 'crate', a + 0.8, d + 0.6, { variant: rng.int(3) });
    plant(s, f, 'teaBaskets', a + 2.2, d + 0.7, { variant: rng.int(2) });
  },
];

/** Fills a strip of yard with corners of life, in a different order every time. */
export function liven(s: Site, f: Frame, a: number, d: number, wide: number, deep: number, rng: Rng): void {
  if (deep < 2) {
    for (let k = 0; k < wide; k++)
      if (rng.chance(0.3))
        plant(s, f, rng.pick(['bush', 'flowers', 'fern'] as const), a + k + 0.5, d + deep / 2, {
          variant: rng.int(8),
        });
    return;
  }
  let at = a + rng.int(2);
  while (at + 3 <= a + wide) {
    const k = rng.float();
    if (deep >= 3 && k < 0.34) {
      const len = Math.min(a + wide - at, rng.between(3, 5));
      patch(s, part(f, at, d + (deep > 3 ? 1 : 0), len, Math.min(deep - 1, 4)), rng.pick(CROPS), rng);
      at += len + 1;
    } else if (k < 0.92) {
      rng.pick(CORNERS)(s, f, at, d + (deep > 3 ? rng.int(deep - 2) : 0), rng);
      at += 3;
    } else at += 2;
  }
}

/** Trees in rows, the way they were planted by somebody's grandfather. */
export function orchard(s: Site, r: Rect, kind: PropKind, rng: Rng, step = 3): void {
  for (let y = r.y + 1; y < r.y + r.l - 1; y += step)
    for (let x = r.x + 1; x < r.x + r.w - 1; x += step) {
      const tx = x + 0.75 + rng.range(-0.3, 0.3);
      const ty = y + 0.75 + rng.range(-0.3, 0.3);
      if (rng.chance(0.88) && fits(s, kind, tx, ty, 0, On.open))
        put(s, kind, tx, ty, { variant: rng.int(9), rot: rng.int(4) as SideId });
    }
}

/** Loose bushes, flowers and stones along a fence or a wall. Between slabs and stones only weeds come up. */
export function scatter(
  s: Site,
  r: Rect,
  kinds: readonly PropKind[],
  share: number,
  rng: Rng,
  on: number = On.open,
): void {
  eachTile(r, (i, x, y) => {
    if (!rng.chance(share)) return;
    const kind = rng.pick(kinds);
    put(
      s,
      HARD.has(s.w.ground[i]) && GREEN.has(kind) ? 'fern' : kind,
      x + rng.range(0.25, 0.75),
      y + rng.range(0.25, 0.75),
      {
        variant: rng.int(9),
        rot: rng.int(4) as SideId,
        on,
      },
    );
  });
}

const HARD = new Set<number>([
  Ground.Asphalt,
  Ground.Concrete,
  Ground.Sidewalk,
  Ground.Yard,
  Ground.Gravel,
  Ground.Sand,
]);
const GREEN = new Set<string>(['bush', 'flowers', 'mushrooms', 'tree', 'hazel']);
