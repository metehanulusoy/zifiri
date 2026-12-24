import type { Rng } from '../../core/rng.ts';
import { Edge, EDGE_IS_DOOR, Ground, Side, type SideId } from '../grid.ts';
import { frameOf, part, plant, type Frame } from './frame.ts';
import { CROPS, enclose, liven, orchard, patch, scatter } from './garden.ts';
import { build, openingsFor, opposite, type Plan } from './shell.ts';
import { claim, regionId, Use, type Rect, type Site } from './site.ts';
import { styleOf, type StyleId } from './styles.ts';

type Lot = readonly [x: number, y: number, w: number, l: number, front: SideId];
const { N, E, S, W } = Side;

/** Plots of the two quarters along their lanes. Which of them carries a house depends on the seed. */
// prettier-ignore
const LOTS: readonly Lot[] = [
  // West quarter.
  [ 44, 104, 12, 11, E], [ 44, 115, 12, 11, E], [ 44, 126, 12, 11, E], [ 44, 137, 12, 10, E],
  [ 59, 104, 12, 10, W], [ 59, 114, 12, 10, W], [ 59, 127, 12, 10, W], [ 59, 137, 12, 10, W],
  [ 72, 104, 12, 10, E], [ 72, 114, 12, 10, E], [ 72, 127, 12, 10, E], [ 72, 137, 12, 10, E],
  [ 87, 104, 12, 11, W], [ 87, 115, 12, 11, W], [ 87, 126, 12, 11, W], [ 87, 137, 12, 10, W],
  // South-western quarter.
  [ 52, 153, 12, 10, E], [ 52, 163, 12,  9, E], [ 52, 175, 12, 10, E], [ 52, 185, 12, 10, E],
  [ 67, 153, 12, 10, W], [ 67, 163, 12,  9, W], [ 67, 175, 12, 10, W], [ 67, 185, 12, 10, W],
  [ 84, 153, 12, 10, E], [ 84, 163, 12,  9, E], [ 84, 175, 12, 10, E], [ 84, 185, 12, 10, E],
  [ 99, 153, 12, 10, W], [ 99, 163, 12,  9, W], [ 99, 175, 12, 10, W], [ 99, 185, 12, 10, W],
  [112, 147, 10, 12, E], [112, 160, 10, 12, E], [125, 147, 11, 12, W], [125, 160, 11, 12, W],
  [112, 175, 11, 10, N], [124, 175, 10, 10, N], [135, 175, 10, 10, N],
];

/** Lots that always have a house, so that no quarter ever comes out empty. */
const FIXED = new Set([1, 4, 7, 10, 13, 15, 17, 20, 23, 26, 29, 32, 34, 37]);
const FARM = 3;
const HOUSES = 26;

export function layHomes(s: Site): void {
  const rng = s.rng('homes');
  const rest = LOTS.map((_, k) => k).filter(k => !FIXED.has(k) && k !== FARM);
  rng.shuffle(rest);
  const homes = new Set([...FIXED, FARM, ...rest.slice(0, HOUSES - FIXED.size - 1)]);
  const plots = rest.slice(HOUSES - FIXED.size - 1);
  LOTS.forEach(([x, y, w, l, front], k) => {
    const r = { x, y, w, l };
    if (k === FARM) farm(s, r, front, rng);
    else if (homes.has(k)) home(s, r, front, rng.chance(0.2) ? 'timber' : 'house', rng);
    else openLand(s, r, front, plots.indexOf(k), rng);
  });
}

const FENCES = [Edge.Fence, Edge.Fence, Edge.Hedge, Edge.StoneWall, Edge.Fence] as const;

/** House, path, fence and what a family keeps behind it. */
function home(s: Site, r: Rect, front: SideId, style: StyleId, rng: Rng, name = ''): Frame {
  const f = frameOf(r, front);
  const st = styleOf(style);
  const wide = Math.min(f.wide - 2, rng.between(st.wide[0], st.wide[1]));
  const deep = Math.min(f.deep - 4, rng.between(st.deep[0], st.deep[1]));
  const a = rng.between(1, f.wide - wide - 1);
  const d = rng.between(1, Math.min(3, f.deep - deep - 2));
  claim(s, r, Use.Lot, rng.chance(0.16) ? Ground.Dirt : Ground.Grass);
  const plan: Plan = { style, region: regionId('houses'), front, name, ...part(f, a, d, wide, deep) };
  plan.openings = openingsFor(st, plan, rng);
  const door = plan.openings.find(o => o.side === front && EDGE_IS_DOOR[o.kind])!.at;
  const back = plan.openings.find(o => o.side === opposite(front) && EDGE_IS_DOOR[o.kind])?.at ?? 0;
  build(s, plan, rng);
  const pave = rng.pick([Ground.Gravel, Ground.Sidewalk, Ground.Dirt]);
  claim(s, part(f, a + door, 0, 1, d), Use.Way, pave);

  // Fences come before the plants: a hedge line decides where a tree may stand.
  const kind = rng.pick(FENCES);
  const behind = rng.chance(0.5) ? Edge.Fence : kind;
  if (rng.chance(0.86)) {
    enclose(s, r, kind, rng, { [front]: [a + door] }, 0.06, [front]);
    enclose(s, r, behind, rng, { [opposite(front)]: [a + back] }, 0.12, [opposite(front)]);
    enclose(s, r, behind, rng, {}, 0.12, front % 2 === 0 ? [W, E] : [N, S]);
  }
  const yard = f.deep - d - deep;
  liven(s, f, 0, d + deep + (yard > 3 ? 1 : 0), f.wide, yard - (yard > 3 ? 1 : 0), rng);
  // A bed of flowers or a bench beside the door, a car if there is room next to the house.
  const beside = a + door > f.wide / 2 ? a + door - 2.4 : a + door + 3.4;
  if (d > 1)
    plant(s, f, rng.pick(['bench', 'planter', 'bush', 'planter'] as const), beside, d - 0.4, {
      variant: rng.int(8),
    });
  for (const [from, room] of [
    [0, a],
    [a + wide, f.wide - a - wide],
  ] as const) {
    if (room >= 2 && rng.chance(0.4))
      plant(s, f, 'car', from + room / 2, 2.2, { rot: rng.chance(0.5) ? 0 : 2, variant: rng.int(14) });
    else if (room >= 2 && rng.chance(0.5))
      plant(s, f, 'woodpile', from + room / 2, d + 2, { variant: rng.int(6), rot: 1 });
    else if (rng.chance(0.5)) plant(s, f, 'barrel', from + 0.5, d + 1.5, { variant: rng.int(4) });
  }
  scatter(s, r, ['bush', 'flowers', 'flowers', 'fern'], 0.07, rng);
  return f;
}

/** The old farmyard at the edge of the forest, where the farmer waits. */
function farm(s: Site, r: Rect, front: SideId, rng: Rng): void {
  home(s, r, front, 'timber', rng, 'farm');
}

/** Land without a house: fields, orchards, a place for children, a garden gone wild. */
function openLand(s: Site, r: Rect, front: SideId, k: number, rng: Rng): void {
  const f = frameOf(r, front);
  claim(s, r, Use.Lot, Ground.Grass);
  const gate = 2 + rng.int(f.wide - 4);
  enclose(s, r, rng.pick([Edge.Fence, Edge.StoneWall, Edge.Hedge]), rng, { [front]: [gate, gate + 1] }, 0.12);
  claim(s, part(f, gate, 0, 2, 3), Use.Way, Ground.Dirt);
  const kinds = ['field', 'orchard', 'play', 'grove', 'field', 'garden', 'wild', 'orchard', 'garden', 'wild'];
  const inner = part(f, 1, 2, f.wide - 2, f.deep - 3);
  switch (kinds[k % kinds.length]) {
    case 'field':
      patch(s, inner, rng.pick(['corn', 'corn', 'pumpkins'] as const), rng, 0.92);
      plant(s, f, 'scarecrow', f.wide / 2, f.deep / 2, { variant: rng.int(3) });
      plant(s, f, 'haystack', f.wide - 2, f.deep - 2, { variant: rng.int(3) });
      break;
    case 'orchard':
      // The two oldest orchards still have their granary on stilts.
      if (k < 8)
        plant(s, f, 'serender', gate < f.wide / 2 ? f.wide - 2 : 2, f.deep - 2.2, { rot: rng.int(4) as SideId });
      orchard(s, inner, 'fruitTree', rng);
      plant(s, f, 'hives', 1.5, f.deep - 1.5, { variant: rng.int(3) });
      plant(s, f, 'fruitCrates', gate + 3, 2.5, { variant: rng.int(5) });
      break;
    case 'grove':
      orchard(s, inner, 'hazel', rng);
      plant(s, f, 'sandbags', gate + 3.5, 1.5, { rot: 1 });
      break;
    case 'play':
      claim(s, part(f, 2, 2, f.wide - 4, f.deep - 4), Use.Lot, Ground.Sand);
      plant(s, f, 'swing', f.wide / 2 - 2, f.deep / 2 - 1, { rot: 0, variant: rng.int(4) });
      plant(s, f, 'slide', f.wide / 2 + 2.5, f.deep / 2, { rot: 0, variant: rng.int(2) });
      plant(s, f, 'seesaw', f.wide / 2 - 1.5, f.deep - 3, { variant: rng.int(2) });
      plant(s, f, 'bench', 1.5, 3.5, { rot: 1 });
      break;
    case 'garden': {
      const half = Math.floor(inner.w / 2);
      patch(s, { ...inner, w: half - 1 }, rng.pick(CROPS), rng);
      patch(s, { ...inner, x: inner.x + half + 1, w: inner.w - half - 1 }, rng.pick(CROPS), rng);
      plant(s, f, 'greenhouse', f.wide / 2, f.deep - 2.4, { rot: 1 });
      plant(s, f, 'wheelbarrow', gate + 1, 3.5, { variant: rng.int(3) });
      break;
    }
    default:
      scatter(s, r, ['bush', 'fern', 'bush', 'flowers', 'hazel', 'deadTree', 'tree'], 0.3, rng);
      plant(s, f, 'car', f.wide / 2, f.deep / 2, { variant: 7 + rng.int(7), rot: rng.int(4) as SideId });
  }
  scatter(s, r, ['flowers', 'fern', 'bush'], 0.06, rng);
}
