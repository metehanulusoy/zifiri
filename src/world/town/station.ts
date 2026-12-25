import type { Rng } from '../../core/rng.ts';
import { createWorld, Edge, EDGE_IS_DOOR, Ground, MAP, Side, type Building, type World } from '../grid.ts';
import { furnishBuilding } from '../rooms.ts';
import { layPath } from './streets.ts';
import { claim, eachTile, fenceSide, isClear, On, put, raise, regionId, Use, type Site } from './site.ts';
import { signOn } from './shell.ts';

/** The fire station: the first thing the player sees, so it looks the same for every seed. */
export const STATION = { x: 123, y: 120, w: 14, l: 9 } as const;
export const YARD = { x: 123, y: 129, w: 21, l: 10 } as const;
/** Way out for the truck, straight in front of the second garage door. */
const GAP = { x: 127, w: 4 } as const;
/** The road in front of it, where nothing may stand: the first drive should not begin with a crash. */
export const DRIVE = { x: 125, y: 139, w: 9, l: 8 } as const;
/** Doors by their place along the wall. Both open into the bay, so the way out always leads past the first dead man. */
const DOOR = { front: 8, back: 8, window: 5 } as const;

export function layStation(s: Site): void {
  const rng = s.rng('station');
  const S = Side.S;
  const b = raise(
    s,
    {
      kind: 'station',
      region: regionId('station'),
      ...STATION,
      wall: 'brick',
      trim: 'bone',
      inner: 'ash',
      frame: 'bone',
      pattern: 'brick',
      roof: 'flat',
      roofColor: 'slate',
      height: 33,
      floor: Ground.Concrete,
      signs: [signOn(STATION, S, 'İTFAİYE', 'brick2', 'cream', 3, true)],
      openings: [
        ...[1, 2, 3, 5, 6, 7].map(at => ({ side: S, at, kind: Edge.Garage })),
        { side: S, at: DOOR.front, kind: Edge.Door },
        { side: Side.N, at: DOOR.back, kind: Edge.Door },
        { side: Side.E, at: DOOR.window, kind: Edge.WindowBroken },
      ],
    },
    'station',
  );
  b.lit = true;
  claim(s, YARD, Use.Lot, Ground.Yard);
  claim(s, { x: 137, y: 119, w: 7, l: 10 }, Use.Lot, Ground.Gravel);
  claim(s, { x: 123, y: 110, w: 21, l: 10 }, Use.Lot);
  // The truck needs its lane, the doors their steps.
  claim(s, { x: 124, y: 129, w: 7, l: 2 }, Use.Way);
  claim(s, { x: GAP.x, y: 129, w: GAP.w, l: 12 }, Use.Way, Ground.Yard);
  layPath(s, STATION.x + DOOR.back, 119, Side.N, Ground.Gravel, 1, 24);

  const hole = rng.between(131, 136);
  const breach = rng.between(121, 126);
  const slip = rng.between(2, 4);
  fenceSide(s, YARD, S, Edge.Fence, k => k === 17);
  fenceSide(s, YARD, Side.W, Edge.Fence, k => k + YARD.y === hole);
  fenceSide(s, { x: 137, y: 119, w: 7, l: 15 }, Side.E, Edge.Fence, k => k + 119 === breach || k === 11);
  fenceSide(s, { x: 137, y: 134, w: 7, l: 5 }, Side.E, Edge.StoneWall);
  fenceSide(s, { x: 137, y: 119, w: 7, l: 10 }, Side.N, Edge.Hedge, k => k === slip);

  // The engine that never made it out, and what the crew left behind.
  put(s, 'fireEngine', 142.2, 122.6, { rot: 1 });
  put(s, 'siren', 137.6, 119.6);
  put(s, 'crates', 138.6, 130.1, { variant: 0 });
  put(s, 'bin', 142.9, 129.8, { rot: 2 });
  put(s, 'hydrant', 132.4, 139.6);
  put(s, 'tyreStack', 123.9, 137.2, { variant: rng.int(3) });
  put(s, 'barrel', 123.6, 131.6, { variant: 1 });
  put(s, 'woodpile', 137.6, 122.8, { variant: 1, rot: 0 });
  put(s, 'bench', 136.2, 129.4, { rot: 1 });
  put(s, 'acUnit', 131.4, 123.2, { z: b.height, on: On.any });
  put(s, 'solarTank', 126.2, 122.2, { z: b.height, on: On.any, rot: 1 });
  for (const [x, y, k] of [
    [120.4, 117.6, 0],
    [118.3, 121.2, 1],
    [121.3, 124.4, 2],
    [139.3, 116.2, 0],
    [142.4, 115.1, 1],
    [118.6, 131.4, 0],
    [120.6, 134.6, 3],
    [119.4, 140.2, 2],
    [126.2, 114.6, 2],
    [129.4, 112.4, 0],
  ] as const)
    put(s, 'pine', x + rng.range(-0.4, 0.4), y + rng.range(-0.4, 0.4), { variant: k + 4 * rng.int(2) });
}

/** Rolls that are tried before the station takes what it gets. */
const ROLLS = 40;

/**
 * Random stream for the rooms of the station. Any other house may come out as it likes, but here the player
 * has to wake up in a bedroom with a door to the bay, so the dice are thrown on a copy first.
 */
export function stationDice(s: Site, b: Building): Rng {
  const roll = (k: number): Rng => s.rng('room:station:' + k);
  for (let k = 0; k < ROLLS; k++) {
    const copy = createWorld(s.w.seed, s.w.plan);
    eachTile({ x: b.x - 1, y: b.y - 1, w: b.w + 2, l: b.l + 2 }, i => {
      copy.ground[i] = s.w.ground[i];
      copy.building[i] = s.w.building[i];
      copy.edgeN[i] = s.w.edgeN[i];
      copy.edgeW[i] = s.w.edgeW[i];
    });
    copy.buildings = s.w.buildings;
    furnishBuilding(copy, b, roll(k));
    if (isHome(copy, b)) return roll(k);
  }
  return roll(0);
}

/** One bay behind both garage doors, and a bedroom with the broken window that opens into it. */
function isHome(w: World, b: Building): boolean {
  const at = (x: number, y: number): number => (b.y + y) * MAP + b.x + x;
  const front = b.l - 1;
  const bay = w.room[at(1, front)];
  if ([7, DOOR.front].some(x => w.room[at(x, front)] !== bay) || w.room[at(DOOR.back, 0)] !== bay) return false;
  const den = w.rooms.find(r => r.id === w.room[at(b.w - 1, DOOR.window)]);
  if (den?.kind !== 'bedroom' || den.w * den.l < 12) return false;
  // Bed, chest and the sleeper need a tile each, and the truck stands behind the second door.
  let bare = 0;
  let link = false;
  eachTile(den, (i, x, y) => {
    if (isClear(w, x, y)) bare++;
    if (w.room[i - 1] === bay && EDGE_IS_DOOR[w.edgeW[i]]) link = true;
  });
  for (let y = 4; y < 9; y++) for (let x = 5; x < 8; x++) if (!isClear(w, b.x + x, b.y + y)) return false;
  return link && bare > 6;
}
