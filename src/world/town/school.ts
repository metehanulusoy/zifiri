import { Edge, Ground, Side, type SideId } from '../grid.ts';
import { enclose, scatter } from './garden.ts';
import { build, sizeOf } from './shell.ts';
import { claim, eachTile, fenceSide, On, put, regionId, Use, type Rect, type Site } from './site.ts';

/** School yard between the building and School Street, with the sports ground behind the building. */
const YARD: Rect = { x: 68, y: 82, w: 41, l: 17 };
const COURT: Rect = { x: 78, y: 57, w: 16, l: 9 };

export function laySchool(s: Site): void {
  const rng = s.rng('school');
  const region = regionId('school');
  claim(s, YARD, Use.Lot, Ground.Yard);
  claim(s, { x: 66, y: 55, w: 41, l: 27 }, Use.Lot, Ground.Grass);
  claim(s, COURT, Use.Lot, Ground.Asphalt);
  eachTile(COURT, (i, x) => {
    if (s.w.ground[i] !== Ground.Asphalt) return;
    if (x === COURT.x + COURT.w / 2) s.w.mark[i] = 2;
  });

  const size = sizeOf('school', Side.S, rng);
  const x = 88 - (size.w >> 1) + rng.between(-1, 1);
  const b = build(s, { style: 'school', region, x, y: 82 - size.l, ...size, front: Side.S, name: 'school' }, rng);
  // The way in from the street, wide enough for the school bus and for a truck.
  const gate = b.x + (b.w >> 1) - 1;
  claim(s, { x: gate, y: 82, w: 3, l: 18 }, Use.Way, Ground.Yard);
  fenceSide(s, YARD, Side.S, Edge.StoneWall, k => rng.chance(0.05) || k === 3);
  fenceSide(s, YARD, Side.W, Edge.Fence, k => k === 9 || rng.chance(0.06));
  fenceSide(s, YARD, Side.E, Edge.Fence, k => k === 6 || rng.chance(0.06));

  // Two halves of the yard: one for playing, one for waiting. Which is which depends on the seed.
  const west = rng.chance(0.5);
  const play: Rect = { x: west ? 69 : gate + 6, y: 85, w: gate - 73, l: 10 };
  play.w = Math.min(15, west ? gate - 71 : 107 - play.x);
  claim(s, play, Use.Lot, Ground.Grass);
  claim(s, { x: play.x + 1, y: play.y + 1, w: play.w - 2, l: play.l - 2 }, Use.Lot, Ground.Sand);
  const px = play.x + 2;
  put(s, 'slide', px + 1, play.y + 2, { rot: 0, variant: rng.int(2) });
  put(s, 'swing', px + 6, play.y + 4.4, { rot: 0, variant: rng.int(4) });
  put(s, 'seesaw', px + 1.6, play.y + 7, { rot: 1, variant: rng.int(2) });
  put(s, 'bench', px + 10, play.y + 2.4, { rot: 2 });
  put(s, 'bench', px + 10, play.y + 7.4, { rot: 2 });
  const rest = west ? gate + 6 : 69;
  put(s, 'bikeRack', rest + 2.5, 96.5, { rot: 3, variant: 0 });
  s.named.set('bikes', { ...b, x: Math.floor(rest + 2), y: 95, w: 1, l: 1 });
  for (let k = 0; k < 3; k++) {
    put(s, 'bench', rest + 2 + k * 4.6, 84.6, { rot: 1 });
    put(s, 'planter', rest + 4.3 + k * 4.6, 83.7, { rot: 1, variant: rng.int(4) });
  }
  put(s, 'hoop', rest + 11.5, 90.5, { rot: 2 });
  put(s, 'noticeStand', gate - 1.5, 97.4, { rot: 1 });
  put(s, 'clockPost', gate + 4.5, 97.5);
  put(s, 'minibus', rest + 7, 91.4, { rot: rng.pick([0, 2] as const), variant: 0 });
  for (const tx of [70, 76, 100, 106]) put(s, 'tree', tx + rng.float(), 97.3, { variant: rng.int(8) });
  for (const tx of [70, 107]) put(s, 'tree', tx, 83.5 + rng.float() * 2, { variant: rng.int(8) });

  // Behind: a court with two baskets, a shed for the balls, the caretaker's vegetables.
  put(s, 'hoop', COURT.x + 0.5, COURT.y + 4.5, { rot: 0 });
  put(s, 'hoop', COURT.x + COURT.w - 0.5, COURT.y + 4.5, { rot: 2 });
  put(s, 'bench', COURT.x + 5, COURT.y - 0.6, { rot: 1 });
  put(s, 'bench', COURT.x + 10, COURT.y - 0.6, { rot: 1 });
  const shed = sizeOf('shed', Side.E, rng);
  build(s, { style: 'shed', region, x: 69, y: 59 + rng.int(3), ...shed, front: Side.E, name: 'sportsShed' }, rng);
  const home = sizeOf('house', Side.S, rng, 9, 7);
  const lot: Rect = { x: 97, y: 57, w: 13, l: 12 };
  claim(s, lot, Use.Lot, Ground.Grass);
  build(s, { style: 'house', region, x: 98 + rng.int(2), y: 58, ...home, front: Side.S, name: 'caretaker' }, rng);
  enclose(s, lot, Edge.Fence, rng, { [Side.S]: [3, 4, 5], [Side.W]: [6, 7] }, 0.14);
  put(s, 'woodpile', 97.6, 60.5, { variant: rng.int(6) });
  put(s, 'washLine', 104, 67.4, { rot: 1, variant: rng.int(6) });
  scatter(s, { x: 66, y: 55, w: 44, l: 27 }, ['bush', 'flowers', 'fern', 'tree', 'bush'], 0.035, rng);
  scatter(s, YARD, ['flowers', 'bush'], 0.012, rng);
  put(s, 'barrel', b.x + b.w + 0.6, 80.6, { variant: rng.int(4) });
  put(s, 'bin', b.x - 0.8, 79.6, { rot: rng.int(4) as SideId });
  put(s, 'acUnit', b.x + 4, b.y + 3, { z: b.height + 6, on: On.any });
}
