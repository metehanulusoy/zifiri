import type { Rng } from '../../core/rng.ts';
import { Edge, EDGE_IS_DOOR, Ground, MAP, Side, type Building, type SideId } from '../grid.ts';
import { scatter } from './garden.ts';
import { build, openingsFor, sizeOf, type Plan } from './shell.ts';
import {
  claim,
  eachTile,
  fenceSide,
  fits,
  isVacant,
  On,
  put,
  regionId,
  Use,
  type Rect,
  type Site,
} from './site.ts';
import { styleOf, type StyleId } from './styles.ts';
import { LAKE } from './terrain.ts';

const { N, E, S, W } = Side;

/** Forest and lake: cabins in clearings, the mill, the hydro plant, a boathouse and two camps. */
export function layWilds(s: Site): void {
  const rng = s.rng('wilds');
  mill(s, rng);
  const plant = settle(s, 'hydro', N, [177, 178], rng, 'hydro');
  if (plant) powerHouse(s, plant, rng);
  for (const [name, front, x, y] of [
    ['forester', N, 166, 173],
    ['hunter', S, 176, 218],
    ['fisher', N, 214, 209],
    ['oldCabin', S, 168, 208],
  ] as const) {
    const b = settle(s, 'cabin', front, [x + rng.between(-2, 2), y + rng.between(-2, 2)], rng, name);
    if (b) clearing(s, b, front, rng);
  }
  shore(s, rng);
  camp(s, [174, 196], 'camp', rng);
  camp(s, [236, 169], 'eastCamp', rng);
}

type Spot = readonly [number, number];

/** Free place nearest to a wish, searched in growing squares; `w` and `l` include the margin. */
function freePlace(s: Site, [cx, cy]: Spot, w: number, l: number, reach: number): Spot | null {
  for (let r = 0; r <= reach; r++)
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++)
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) === r && isVacant(s, { x, y, w, l })) return [x, y];
  return null;
}

/** Puts a building near a wish, with a margin for its yard. */
export function settle(
  s: Site,
  style: StyleId,
  front: SideId,
  wish: Spot,
  rng: Rng,
  name: string,
): Building | null {
  const size = sizeOf(style, front, rng);
  const at = freePlace(s, [wish[0] - 1, wish[1] - 1], size.w + 2, size.l + 2, 9);
  if (!at) return null;
  return build(s, { style, region: regionId('forest'), x: at[0] + 1, y: at[1] + 1, ...size, front, name }, rng);
}

/** Trampled ground, firewood and a table: someone lived well here. */
function clearing(s: Site, b: Building, front: SideId, rng: Rng): void {
  const up = front === N;
  const yard: Rect = { x: b.x - 3, y: up ? b.y - 5 : b.y - 2, w: b.w + 6, l: b.l + 7 };
  claim(s, yard, Use.Lot, Ground.Grass);
  claim(s, { x: b.x + 1, y: up ? b.y - 3 : b.y + b.l, w: b.w - 2, l: 3 }, Use.Lot, Ground.Dirt);
  const line = up ? b.y - 2.4 : b.y + b.l + 2.4;
  put(s, 'woodpile', b.x - 0.8, b.y + b.l / 2, { variant: rng.int(6), rot: 2 });
  put(s, 'stump', b.x - 2.2, line, { variant: rng.int(3) });
  put(s, 'logs', b.x + b.w + 1.4, b.y + 2.5, { rot: 1, variant: rng.int(3) });
  put(s, rng.pick(['cafeTable', 'campTent', 'washLine'] as const), b.x + b.w + 1, line, {
    rot: rng.int(4) as SideId,
    variant: rng.int(6),
  });
  put(s, rng.pick(['well', 'hives', 'coop', 'barrel'] as const), b.x - 1.6, up ? b.y - 4 : b.y + b.l + 3.6, {
    variant: rng.int(2),
  });
  if (rng.chance(0.5)) fenceSide(s, yard, up ? S : N, Edge.Fence, () => rng.chance(0.25));
  if (rng.chance(0.5)) fenceSide(s, yard, W, Edge.Fence, () => rng.chance(0.25));
  scatter(s, yard, ['fern', 'bush', 'mushrooms', 'flowers', 'stump'], 0.06, rng);
}

/** The old mill stands where the bank is, with its wheel in the current. */
function mill(s: Site, rng: Rng): void {
  const size = sizeOf('mill', N, rng);
  for (const x of [161, 163, 159, 165]) {
    const cx = x + (size.w >> 1);
    let bank = 180;
    while (bank < 200 && s.use[bank * MAP + cx] !== Use.Water) bank++;
    const y = bank - 1 - size.l;
    if (bank === 200 || !isVacant(s, { x, y: y - 2, w: size.w, l: size.l + 2 })) continue;
    const plan: Plan = { style: 'mill', region: regionId('forest'), x, y, ...size, front: N, name: 'mill' };
    // Behind the house is the stream, so the second way out is on the side.
    plan.openings = [
      ...openingsFor(styleOf('mill'), plan, rng).filter(
        o => o.side !== E && !(o.side === S && EDGE_IS_DOOR[o.kind]),
      ),
      { side: E, at: 1, kind: Edge.Window },
      { side: E, at: 3, kind: Edge.Door },
    ];
    const b = build(s, plan, rng);
    // Taken now, so that no cabin is put on top of the hay.
    claim(s, { x: b.x - 3, y: b.y - 4, w: b.w + 6, l: b.l + 5 }, Use.Lot);
    put(s, 'waterWheel', cx + 0.5, bank + 0.4, { rot: 1, on: On.any, variant: 0 });
    put(s, 'crates', b.x + b.w + 1, b.y + 0.6, { variant: rng.int(3) });
    put(s, 'wheelbarrow', b.x + 1, b.y - 1.6, { rot: rng.int(4) as SideId, variant: rng.int(3) });
    put(s, 'haystack', b.x - 1.6, b.y + 2, { variant: rng.int(3) });
    scatter(s, { x: b.x - 3, y: b.y - 4, w: b.w + 7, l: b.l + 5 }, ['fern', 'bush', 'flowers'], 0.08, rng);
    return;
  }
}

function powerHouse(s: Site, b: Building, rng: Rng): void {
  const yard: Rect = { x: b.x - 3, y: b.y - 5, w: b.w + 7, l: b.l + 7 };
  claim(s, yard, Use.Lot, Ground.Gravel);
  put(s, 'transformer', b.x - 1.6, b.y + 2, { rot: 2, variant: 1 });
  put(s, 'transformer', b.x - 1.6, b.y - 2.2, { rot: 2, variant: 1 });
  put(s, 'pipes', b.x + b.w + 2, b.y + b.l / 2, { rot: 0, variant: 0 });
  put(s, 'spool', b.x + b.w + 1.4, b.y - 2.4, { variant: rng.int(6) });
  put(s, 'barrel', b.x + 1.4, b.y - 3.4, { variant: 0 });
  put(s, 'roofVent', b.x + 2.5, b.y + 2.5, { z: b.height + (b.roof === 'flat' ? 0 : 7), on: On.any, variant: 1 });
  fenceSide(s, yard, N, Edge.Chain, k => k === 4 || k === 5 || rng.chance(0.08));
  fenceSide(s, yard, W, Edge.Chain, k => k === 6 || rng.chance(0.08));
}

interface Berth {
  x: number;
  y: number;
  rot: SideId;
  /** Where the post stands that the boat is tied to. */
  post: Spot;
}

/** Water along dry ground, nearest to a wish. Out on the lake nobody could look into the boat. */
function berth(s: Site, cx: number, cy: number): Berth | null {
  const dry = (i: number): boolean => s.use[i] === Use.Free || s.use[i] === Use.Way;
  for (let r = 0; r < 18; r++)
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        const i = y * MAP + x;
        for (const d of [-1, 1]) {
          if (dry(i + d * MAP) && fits(s, 'boat', x + 1, y + 0.5, 0, On.water))
            return { x: x + 1, y: y + 0.5, rot: 0, post: [x + 0.3, y + 0.5 + d * 0.75] };
          if (dry(i + d) && fits(s, 'boat', x + 0.5, y + 1, 1, On.water))
            return { x: x + 0.5, y: y + 1, rot: 1, post: [x + 0.5 + d * 0.75, y + 0.3] };
        }
      }
  return null;
}

/** Boats, nets, reeds and a jetty on the southern bank. */
function shore(s: Site, rng: Rng): void {
  const { w, use } = s;
  const boathouse = settle(s, 'shed', N, [198, 205], rng, 'boathouse');
  if (boathouse) {
    const { x, y, w: wide } = boathouse;
    // Between the door and the water one has to get past, also where the bank is narrow.
    claim(s, { x: x - 1, y: y - 2, w: wide + 2, l: 2 }, Use.Way);
    put(s, 'barrel', x - 0.6, y + 1.4, { variant: rng.int(4) });
  }
  const boats: Spot[] = [];
  for (const [x, y] of [
    [204, 198],
    [208, 196],
    [226, 190],
    [194, 184],
    [213, 177],
  ] as const) {
    const at = rng.chance(0.85) ? berth(s, x, y) : null;
    if (!at) continue;
    const rot = (at.rot + 2 * rng.int(2)) as SideId;
    put(s, 'boat', at.x, at.y, { rot, variant: rng.int(3), on: On.water });
    put(s, 'mooring', ...at.post, { variant: rng.int(2), on: On.any });
    boats.push([at.x, at.y]);
  }
  let nets = 0;
  for (let y = LAKE.y - 18; y < LAKE.y + 19; y++)
    for (let x = LAKE.x - 33; x < Math.min(MAP - 6, LAKE.x + 33); x++) {
      const i = y * MAP + x;
      const wet = use[i] === Use.Water;
      const near = wet
        ? use[i - 1] !== Use.Water ||
          use[i + 1] !== Use.Water ||
          use[i - MAP] !== Use.Water ||
          use[i + MAP] !== Use.Water
        : false;
      // Reeds grow in the shallows, in thick patches, and leave the jetty alone.
      const clear = boats.every(([bx, by]) => Math.abs(x + 0.5 - bx) > 2 || Math.abs(y + 0.5 - by) > 2);
      if (near && clear && ((x * 7 + y * 3) >> 3) % 3 !== 0 && !(Math.abs(x - 206) < 4 && y > LAKE.y + 3))
        for (let k = 0; k < 2; k++)
          if (rng.chance(0.5))
            put(s, 'reeds', x + rng.float(), y + rng.float(), { variant: rng.int(4), on: On.any });
      if (use[i] !== Use.Free || w.ground[i] !== Ground.Sand) continue;
      if (
        nets < 2 &&
        x > 196 &&
        y > LAKE.y &&
        rng.chance(0.08) &&
        put(s, 'nets', x + 0.5, y + 0.5, { rot: 1, variant: rng.int(2) }) >= 0
      )
        nets++;
      else if (rng.chance(0.03)) put(s, 'rock', x + 0.5, y + 0.5, { variant: rng.int(6) });
      else if (rng.chance(0.012))
        put(s, 'boat', x + 0.5, y + 0.5, { rot: rng.int(4) as SideId, variant: rng.int(3) });
      else if (rng.chance(0.04)) put(s, 'reeds', x + rng.float(), y + rng.float(), { variant: rng.int(4) });
    }
}

/** Tents round a cold fire. */
function camp(s: Site, wish: Spot, name: string, rng: Rng): void {
  const at = freePlace(s, [wish[0] - 4, wish[1] - 3], 9, 7, 6);
  if (!at) return;
  const r: Rect = { x: at[0], y: at[1], w: 9, l: 7 };
  const [x, y] = [r.x + 4, r.y + 3];
  claim(s, r, Use.Lot, Ground.Grass);
  claim(s, { x: x - 1, y: y - 1, w: 3, l: 3 }, Use.Lot, Ground.Dirt);
  put(s, 'campTent', x - 2.4, y - 1, { rot: 0, variant: rng.int(4) });
  put(s, 'campTent', x + 3.4, y + 0.6, { rot: 2, variant: rng.int(4) });
  put(s, 'logs', x + 0.6, y + 2.5, { rot: 0, variant: rng.int(3) });
  put(s, 'stump', x + 0.4, y - 1.6, { variant: rng.int(3) });
  s.named.set(name, { ...EMPTY, x, y });
  eachTile(r, (_i, tx, ty) => {
    if (rng.chance(0.06))
      put(s, rng.pick(['fern', 'mushrooms', 'flowers'] as const), tx + 0.5, ty + 0.5, { variant: rng.int(5) });
  });
}

/** A marked place that is not a building. */
const EMPTY: Building = {
  id: 0,
  kind: '',
  region: 0,
  x: 0,
  y: 0,
  w: 1,
  l: 1,
  wall: 'bone',
  trim: 'bone',
  inner: 'bone',
  frame: 'bone',
  pattern: 'plaster',
  roof: 'none',
  roofColor: 'roof',
  height: 0,
  signs: [],
  awnings: [],
  lit: false,
};

/** The slope has come down over the road at the southern end of the valley. */
export function layLandslide(s: Site): void {
  const rng = s.rng('landslide');
  const { w, use } = s;
  eachTile({ x: 140, y: 232, w: 32, l: 20 }, (i, x, y) => {
    const d = y - 240 + Math.abs(x - 156) * 0.35 + rng.range(-1, 1);
    if (d > 0 && use[i] !== Use.Lot && w.building[i] === 0) {
      use[i] = Use.Wall;
      w.mark[i] = 0;
    } else if (d > -5 && rng.chance(0.55 + d * 0.09) && w.building[i] === 0) {
      w.ground[i] = Ground.Mud;
      w.mark[i] = 0;
    }
  });
  const on = On.any;
  for (const [x, y, kind] of [
    [153, 238.6, 'boulder'],
    [158.6, 238, 'boulder'],
    [156.4, 237.4, 'tornPine'],
    [151.4, 236.2, 'tornPine'],
    [160.6, 235.6, 'tornPine'],
    [154.6, 236.4, 'rock'],
    [157.4, 235.4, 'rock'],
    [152.8, 234.4, 'rock'],
    [155.6, 234.6, 'rock'],
    [161.4, 237.6, 'boulder'],
    [149.6, 238.2, 'boulder'],
  ] as const)
    put(s, kind, x, y, { rot: rng.int(4) as SideId, variant: rng.int(6), on });
  put(s, 'car', 155, 231.6, { rot: 1, variant: 7 + rng.int(7), on });
  for (const x of [153.8, 155.2, 156.8, 158.2]) put(s, 'cone', x, 228.6 + rng.float() * 0.6, { on });
  put(s, 'roadBlock', 157.2, 227, { rot: 1, variant: 0, on });
  put(s, 'signPost', 153.4, 226.4, { rot: 3, variant: 0, on });
}
