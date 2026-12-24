import { addProp } from '../builder.ts';
import { MAP, TILE, type Building, type SideId } from '../grid.ts';
import { insideOf, type Marks } from './marks.ts';

/** Rise of a gable per pixel, the same as in the picture. */
const SLOPE = 0.6;

/** Height of the roof over a point, in pixels. */
function topAt(b: Building, x: number, y: number): number {
  if (b.roof === 'flat' || b.roof === 'none') return b.height;
  const across = b.roof === 'gableX' ? b.l : b.w;
  const d = b.roof === 'gableX' ? Math.abs(y - (b.y + b.l / 2) * TILE) : Math.abs(x - (b.x + b.w / 2) * TILE);
  return b.height - 1 + ((across * TILE) / 2 + 3 - d) * SLOPE;
}

/** Houses with a stove. Smoke from the chimney tells who is still at home. */
const STOVES = new Set([
  'house',
  'cabin',
  'bakery',
  'cafe',
  'restaurant',
  'hotel',
  'mill',
  'school',
  'barracks',
  'towerHut',
]);

/** Chimneys, tanks, dishes and fans. The bigger the roof, the more there is on it. */
export function dressRoofs(m: Marks): void {
  const { s } = m;
  const rng = s.rng('roofs');
  for (const b of s.w.buildings) {
    const taken: [number, number][] = [];
    if (STOVES.has(b.kind)) chimney(m, b, taken);
    if (b.roof !== 'flat') {
      if (b.w * b.l < 90 && rng.chance(0.3)) onRoof(m, b, 'dish', taken, rng.int(4) as SideId);
      continue;
    }
    if (b.kind === 'station') continue;
    const n = Math.min(9, 1 + Math.floor((b.w * b.l) / 38) + rng.int(2));
    for (let k = 0; k < n; k++) {
      const r = rng.float();
      const kind = r < 0.32 ? 'acUnit' : r < 0.56 ? 'solarTank' : r < 0.84 ? 'roofVent' : 'dish';
      onRoof(m, b, kind, taken, kind === 'solarTank' ? 1 : (rng.int(4) as SideId));
    }
  }
}

function onRoof(m: Marks, b: Building, kind: string, taken: [number, number][], rot: SideId): void {
  const { rng, s } = m;
  for (let k = 0; k < 5; k++) {
    const x = (b.x + 1.2 + rng.float() * (b.w - 2.4)) * TILE;
    const y = (b.y + 1.2 + rng.float() * (b.l - 2.4)) * TILE;
    if (taken.some(([tx, ty]) => Math.abs(tx - x) + Math.abs(ty - y) < 44)) continue;
    taken.push([x, y]);
    addProp(s.w, kind, x, y, rot, rng.int(4), Math.round(topAt(b, x, y)));
    return;
  }
}

/** The chimney stands over a tile where the stove's keeper may stand, so its spot is a real place. */
function chimney(m: Marks, b: Building, taken: [number, number][]): void {
  const { rng, s } = m;
  const good = insideOf(m, b).filter(i => {
    const x = (i % MAP) + 0.5 - b.x;
    const y = Math.floor(i / MAP) + 0.5 - b.y;
    const across = b.roof === 'gableX' ? Math.abs(y - b.l / 2) : b.roof === 'gableY' ? Math.abs(x - b.w / 2) : 1;
    return x > 1 && y > 1 && x < b.w - 1 && y < b.l - 1 && across > 0.4 && across < 2.6;
  });
  if (good.length === 0) return;
  const i = rng.pick(good);
  const x = ((i % MAP) + 0.5) * TILE;
  const y = (Math.floor(i / MAP) + 0.5) * TILE;
  const z = Math.round(topAt(b, x, y)) - (b.roof === 'flat' ? 0 : 5);
  addProp(s.w, 'chimney', x, y, 0, rng.int(2), z);
  taken.push([x, y]);
  s.w.spots.push({ kind: 'smoke', x, y, region: b.region, building: b.id, n: z + 17, angle: 0 });
}
