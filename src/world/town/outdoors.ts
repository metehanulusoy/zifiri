import { datan2, PI } from '../../core/dmath.ts';
import type { PropKind } from '../../data/props.ts';
import type { RegionKey } from '../../data/regions.ts';
import { Ground, MAP, TILE } from '../grid.ts';
import { lootOf } from '../rooms.ts';
import { insideOf, isGood, isInReach, isOutside, isPlaza, mark, nearest, spread, type Marks } from './marks.ts';
import { hasRoom, regionId, Use } from './site.ts';
import { STATION } from './station.ts';

/** Places under the open sky: where help lands, where the dead stand about, where water and game are. */
export function markOutdoors(m: Marks): void {
  untease(m);
  aid(m);
  traders(m);
  wells(m);
  shoreAndGlades(m);
  fires(m);
  litter(m);
  nests(m);
  const bikes = m.s.named.get('bikes')!;
  mark(m, 'bike', nearest(m, bikes.x + 0.5, bikes.y - 0.5, 6, outside), { angle: PI });
}

const outside = (m: Marks, x: number, y: number): boolean => isGood(m, x, y) && isOutside(m, x, y);

/** What stands in for a thing to search, by its loot. */
const PLAIN: Partial<Record<string, PropKind>> = { logs: 'stump', tackle: 'rock' };

/** Something to search where nobody gets to would only tease; a plain thing takes its place. */
function untease(m: Marks): void {
  const { w } = m.s;
  for (const p of w.props) {
    const loot = lootOf(w, p.kind);
    if (loot !== null && p.building === 0 && p.z === 0 && !isInReach(m, p)) p.kind = PLAIN[loot] ?? 'cone';
  }
}

/** Open places that everybody finds: near one of these the box comes down. */
const AID: readonly (readonly [number, number])[] = [
  [177, 137],
  [112, 118],
  [92, 92],
  [146, 228],
  [208, 129],
  [174, 55],
  [172, 78],
  [128, 137],
  [70, 126],
  [96, 173],
  [186, 170],
];

function aid(m: Marks): void {
  for (const [x, y] of AID) {
    const i = nearest(m, x, y, 12, isPlaza);
    if (i >= 0) mark(m, 'aid', i);
  }
}

/** Where the trader puts down his basket: at the gate of the base, on the square, by the school. */
function traders(m: Marks): void {
  const { region } = m.s.w;
  for (const [key, x, y] of [
    ['station', 133, 138],
    ['market', 172, 139],
    ['school', 90, 97],
    ['houses', 84, 147],
  ] as const) {
    const id = regionId(key);
    const i = nearest(m, x, y, 9, (_m, tx, ty) => region[ty * MAP + tx] === id && outside(m, tx, ty));
    if (i >= 0) mark(m, 'trader', i, { angle: PI / 2 });
  }
}

function wells(m: Marks): void {
  for (const p of m.s.w.props) {
    if (p.kind !== 'well' && p.kind !== 'spring') continue;
    const ahead = p.kind === 'spring' ? 1.6 : 0;
    const x = p.x / TILE + [1, 0, -1, 0][p.rot] * ahead;
    const y = p.y / TILE + [0, 1, 0, -1][p.rot] * ahead;
    const i = nearest(m, x, y, 3, outside);
    if (i >= 0) mark(m, 'well', i);
  }
}

/** Fishing places on the bank and clearings where animals come out in the evening. */
function shoreAndGlades(m: Marks): void {
  const { s, steps } = m;
  const { use, w } = s;
  const bank: number[] = [];
  const glade: number[] = [];
  const forest = regionId('forest');
  for (let y = 8; y < MAP - 8; y++)
    for (let x = 8; x < MAP - 8; x++) {
      const i = y * MAP + x;
      if (steps[i] === 0 || w.building[i] !== 0 || !isGood(m, x, y)) continue;
      if (x > 176 && y > 164 && y < 210)
        for (const j of [i - 1, i + 1, i - MAP, i + MAP]) if (use[j] === Use.Water && lake(m, j)) bank.push(i);
      if (w.region[i] === forest && use[i] === Use.Free && isGlade(m, x, y)) glade.push(i);
    }
  const jetty = nearest(m, 206.5, 193.5, 8, outside);
  const banks = [jetty, ...spread(m, bank, 7, 8, [jetty])];
  for (const i of banks) mark(m, 'fish', i, { angle: towardsLake(i) });
  for (const i of spread(m, glade, 9, 9)) mark(m, 'game', i, { angle: m.rng.int(8) * (PI / 4) });
}

/** The stream is too shallow for fish: only water with water all around counts. */
function lake(m: Marks, i: number): boolean {
  let n = 0;
  for (const j of [i - 2, i + 2, i - 2 * MAP, i + 2 * MAP]) if (m.s.use[j] === Use.Water) n++;
  return n > 2;
}

function towardsLake(i: number): number {
  return datan2(187 - Math.floor(i / MAP), 213 - (i % MAP));
}

function isGlade(m: Marks, x: number, y: number): boolean {
  for (let j = -2; j < 3; j++)
    for (let i = -2; i < 3; i++) if (!hasRoom(m.s.w, x + i, y + j) || !isOutside(m, x + i, y + j)) return false;
  let clear = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (isGood(m, x + i, y + j)) clear++;
  return clear > 7;
}

/** Quarters where the wind could carry a fire from roof to roof. */
function fires(m: Marks): void {
  for (const [x, y] of [
    [71, 121],
    [98, 128],
    [66, 170],
    [98, 176],
    [124, 166],
    [172, 107],
    [165, 126],
    [172, 152],
  ]) {
    const i = nearest(m, x, y, 7, outside);
    if (i >= 0) mark(m, 'fire', i);
  }
}

/** Crows sit where people used to sow or eat, newspapers blow about where they used to read them. */
function litter(m: Marks): void {
  const { s } = m;
  const { ground, region } = s.w;
  const crows: number[] = [];
  const papers: number[] = [];
  const townish = new Set(
    (['market', 'houses', 'school', 'hospital', 'station', 'industry'] as RegionKey[]).map(regionId),
  );
  for (let i = MAP; i < MAP * (MAP - 1); i++) {
    if (m.steps[i] === 0 || !outside(m, i % MAP, Math.floor(i / MAP))) continue;
    const g = ground[i];
    if (g === Ground.Field || (g === Ground.Yard && region[i] === regionId('school')) || g === Ground.Tea)
      crows.push(i);
    else if ((g === Ground.Asphalt || g === Ground.Sidewalk) && townish.has(region[i])) papers.push(i);
  }
  for (const i of spread(m, crows, 16, 9)) mark(m, 'crow', i);
  for (const i of spread(m, papers, 22, 9)) mark(m, 'paper', i);
}

/** Places for the dead per region: a good deal more than there are of them, so that no visit is like the last. */
const NESTS: Partial<Record<RegionKey, { all: number; inside: number }>> = {
  market: { all: 40, inside: 24 },
  houses: { all: 70, inside: 40 },
  school: { all: 44, inside: 20 },
  forest: { all: 40, inside: 8 },
  industry: { all: 52, inside: 24 },
  teaFactory: { all: 52, inside: 20 },
  hospital: { all: 66, inside: 38 },
  checkpoint: { all: 60, inside: 22 },
  tower: { all: 70, inside: 10 },
  lab: { all: 76, inside: 48 },
};

/** Nobody sleeps this close to the station, in tiles. */
const CALM = 17;

function nests(m: Marks): void {
  const { w } = m.s;
  for (const [key, want] of Object.entries(NESTS) as [RegionKey, { all: number; inside: number }][]) {
    const id = regionId(key);
    const taken = w.spots
      .filter(p => p.kind === 'nest' && p.region === id)
      .map(p => Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE));
    const quiet = new Set(
      w.spots
        .filter(p => p.kind.startsWith('person:'))
        .map(p => w.room[Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE)]),
    );
    const inside = w.buildings
      .filter(b => b.region === id)
      .flatMap(b => insideOf(m, b))
      .filter(i => !quiet.has(w.room[i]));
    const more = spread(m, inside, want.inside - taken.length, 2, taken);
    const open: number[] = [];
    for (const a of w.areas)
      if (a.id === id)
        for (let y = a.y; y < a.y + a.l; y++)
          for (let x = a.x; x < a.x + a.w; x++) {
            const i = y * MAP + x;
            if (w.region[i] !== id || !outside(m, x, y) || m.s.use[i] === Use.Way) continue;
            const dx = x - STATION.x - 8;
            const dy = y - STATION.y - 6;
            if (dx * dx + dy * dy > CALM * CALM) open.push(i);
          }
    const near = [...taken, ...more];
    const out = spread(m, open, want.all - near.length, key === 'lab' ? 2 : 4, near);
    for (const i of [...more, ...out]) mark(m, 'nest', i, { angle: m.rng.int(8) * (PI / 4) });
  }
}
