import type { Rng } from '../../core/rng.ts';
import type { PropKind } from '../../data/props.ts';
import { Edge, EDGE_IS_DOOR, Ground, Side, type Building, type SideId } from '../grid.ts';
import { facing } from './frame.ts';
import { strew } from './industry.ts';
import { fillRow } from './row.ts';
import { build, sideLength, sizeOf } from './shell.ts';
import { claim, frontOf, On, put, regionId, Use, type Site } from './site.ts';
import type { StyleId } from './styles.ts';

/** The square opens to the southern street; the town hall closes it to the north. */
export const SQUARE = { x: 167, y: 125, w: 19, l: 16 } as const;

export function layMarket(s: Site): void {
  const rng = s.rng('market');
  const region = regionId('market');
  const { E, N, S, W } = Side;
  // Shopkeepers' ground: slabs between the houses and the kerb.
  claim(s, { x: 151, y: 117, w: 46, l: 24 }, Use.Lot, Ground.Yard);
  claim(s, { x: 151, y: 101, w: 49, l: 10 }, Use.Lot, Ground.Yard);
  claim(s, { x: 151, y: 147, w: 51, l: 2 }, Use.Lot, Ground.Yard);
  claim(s, { x: 151, y: 149, w: 51, l: 9 }, Use.Lot);
  claim(s, SQUARE, Use.Lot, Ground.Sidewalk);

  // The grocery looks straight at the fire station.
  build(
    s,
    { style: 'grocery', region, x: 153, y: 129, ...sizeOf('grocery', W, rng, 9, 8), front: W, name: 'grocery' },
    rng,
  );
  const near: StyleId[] = rng.shuffle(['bakery', 'butcher']);
  fillRow(s, { front: W, line: 152, from: 118, to: 128, deep: 8, region, styles: [near[0]] }, rng);

  const north = rng.shuffle<StyleId>(['pharmacy', 'hardware', 'tailor', near[1], 'stationer']);
  fillRow(s, { front: S, line: 110, from: 151, to: 199, deep: 8, region, styles: north }, rng);

  const size = sizeOf('townhall', S, rng);
  const hall = build(
    s,
    { style: 'townhall', region, x: 169, y: 125 - size.l, ...size, front: S, name: 'townhall' },
    rng,
  );
  fillRow(
    s,
    {
      front: W,
      line: 187,
      from: 117,
      to: 140,
      deep: 8,
      region,
      styles: rng.shuffle<StyleId>(['restaurant', 'greengrocer']),
    },
    rng,
  );

  const south = rng.shuffle<StyleId>(['post', 'hunting', 'draper', 'pide']);
  fillRow(s, { front: N, line: 147, from: 151, to: 200, deep: 8, region, styles: [...south, 'teahouse'] }, rng);

  // Western side of the main street, from the school corner down to the first gardens.
  const west = rng.shuffle<StyleId>(['barber', 'cafe', 'pastry']);
  fillRow(s, { front: W, line: 151, from: 87, to: 100, deep: 10, region, styles: ['hotel'] }, rng);
  fillRow(s, { front: E, line: 144, from: 87, to: 99, deep: 8, region, styles: [west[0]] }, rng);
  fillRow(s, { front: E, line: 144, from: 103, to: 113, deep: 8, region, styles: [west[1]] }, rng);
  claim(s, { x: 137, y: 147, w: 8, l: 25 }, Use.Lot, Ground.Grass);
  fillRow(
    s,
    {
      front: E,
      line: 145,
      from: 148,
      to: 170,
      deep: 7,
      region,
      styles: rng.chance(0.5) ? [west[2], 'shoes'] : ['shoes', west[2]],
    },
    rng,
  );

  square(s, hall, rng);
  for (const [kind, things] of Object.entries(WARES)) {
    const b = s.named.get(kind);
    if (b) outside(s, b, things, rng);
  }
  yards(s, rng);
}

/** What each shopkeeper has carried out to the street. */
const WARES: Record<string, readonly PropKind[]> = {
  grocery: ['fruitCrates', 'crate', 'fruitCrates'],
  bakery: ['cafeTable', 'planter'],
  pastry: ['cafeTable', 'cafeTable', 'planter'],
  cafe: ['cafeTable', 'cafeTable', 'cafeTable'],
  teahouse: ['cafeTable', 'cafeTable', 'cafeTable'],
  restaurant: ['cafeTable', 'planter', 'cafeTable'],
  pide: ['cafeTable', 'planter'],
  greengrocer: ['fruitCrates', 'fruitCrates', 'fruitCrates'],
  hardware: ['barrel', 'wheelbarrow', 'crates'],
  tailor: ['planter'],
  stationer: ['planter', 'bench'],
  barber: ['bench', 'planter'],
  butcher: ['planter'],
  pharmacy: ['planter', 'bench'],
  post: ['bench', 'crate'],
  hotel: ['planter', 'planter', 'bench'],
  draper: ['planter'],
  shoes: ['bench'],
};

/** Sets things along the front of a shop, one tile away from the glass and never beside the door. */
function outside(s: Site, b: Building, things: readonly PropKind[], rng: Rng): void {
  const { w } = s;
  const front = b.signs[0]?.side ?? Side.S;
  const n = sideLength(b, front);
  const list = rng.shuffle([...things]);
  let at = 1 + rng.int(2);
  for (const kind of list) {
    for (; at < n - 1; at++) {
      const [x, y] = frontOf(b, front, at);
      const doorNear = [-1, 0, 1].some(k => {
        const [dx, dy] = frontOf(b, front, at + k);
        const i = dy * 256 + dx;
        const edge =
          front === Side.N
            ? w.edgeN[i + 256]
            : front === Side.S
              ? w.edgeN[i]
              : front === Side.W
                ? w.edgeW[i + 1]
                : w.edgeW[i];
        return EDGE_IS_DOOR[edge] === 1 || edge === Edge.None;
      });
      if (doorNear) continue;
      const out = kind === 'bench' || kind === 'planter' ? 0.9 : 1.5;
      const px = x + 0.5 + [0, 1, 0, -1][front] * (out - 0.5);
      const py = y + 0.5 + [-1, 0, 1, 0][front] * (out - 0.5);
      const any = On.pave | (1 << Use.Way);
      if (put(s, kind, px, py, { rot: facing(front), variant: rng.int(12), on: any }) < 0) continue;
      at += 2 + rng.int(2);
      break;
    }
  }
}

/** Fountain, café tables and what is left of the last market day. */
function square(s: Site, hall: Building, rng: Rng): void {
  const cx = SQUARE.x + 9.5;
  const cy = SQUARE.y + 8.5;
  put(s, 'fountain', cx, cy);
  for (const [dx, dy, rot] of [
    [-3.2, 0, 2],
    [3.2, 0, 0],
    [0, -3.2, 3],
    [0, 3.2, 1],
  ] as const)
    if (rng.chance(0.85)) put(s, 'bench', cx + dx, cy + dy, { rot });
  put(s, 'clockPost', cx + 4.6, cy + 4.2);
  for (const [dx, dy] of [
    [-6.5, -5.4],
    [6.5, -5.4],
    [-6.5, 5.4],
    [6.8, 5.2],
  ] as const)
    put(s, 'tree', cx + dx, cy + dy, { variant: rng.int(8) });
  for (let k = 0; k < 8; k++) {
    const row = k < 4 ? 0 : 1;
    const x = SQUARE.x + 1.6 + (k % 4) * 2.6 + (row ? 0 : 7.4);
    const y = SQUARE.y + (row ? 12.2 : 3.4);
    if (rng.chance(0.62)) put(s, 'stall', x, y, { rot: row ? 3 : 1, variant: rng.int(4) });
    else if (rng.chance(0.5))
      put(s, rng.pick(['crate', 'fruitCrates', 'crates'] as const), x, y, { variant: rng.int(6) });
  }
  for (let k = 0; k < 4; k++)
    put(s, 'planter', hall.x + 1.5 + k * ((hall.w - 3) / 3), hall.y + hall.l + 1.4, {
      rot: 1,
      variant: rng.int(4),
    });
}

/** Back yards: deliveries, rubbish and the baker's van. */
function yards(s: Site, rng: Rng): void {
  const behind: readonly PropKind[] = [
    'crates',
    'bin',
    'barrel',
    'pallets',
    'crate',
    'bin',
    'fruitCrates',
    'barrel',
  ];
  strew(s, { x: 161, y: 118, w: 6, l: 21 }, behind, rng);
  strew(
    s,
    { x: 151, y: 101, w: 47, l: 2 },
    ['bin', 'crate', 'barrel', 'pallets', 'woodpile', 'bin', 'crates', 'bush', 'bush', 'crate'],
    rng,
  );
  strew(
    s,
    { x: 151, y: 155, w: 49, l: 3 },
    ['bin', 'crates', 'barrel', 'woodpile', 'bin', 'pallets', 'bush', 'fruitTree', 'bush', 'washLine'],
    rng,
  );
  strew(s, { x: 137, y: 149, w: 8, l: 22 }, ['bush', 'flowers', 'bin', 'barrel', 'bush'], rng);
  put(s, 'minibus', 164 + rng.int(2), 131 + rng.int(4), { rot: rng.pick([1, 3] as const), variant: rng.int(6) });
  if (rng.chance(0.7)) put(s, 'car', 185.4, 119, { rot: rng.int(4) as SideId, variant: rng.int(14) });
}
