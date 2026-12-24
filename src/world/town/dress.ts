import type { Rng } from '../../core/rng.ts';
import type { PropKind } from '../../data/props.ts';
import { Ground, MAP, TILE, type SideId } from '../grid.ts';
import { claim, isClear, On, put, Use, type Site } from './site.ts';
import { DRIVE } from './station.ts';
import { STREETS, type Street } from './streets.ts';

/** Is this close to the way out of the garage? */
const onDrive = (x: number, y: number, room = 0): boolean =>
  x > DRIVE.x - room && x < DRIVE.x + DRIVE.w + room && y > DRIVE.y - room && y < DRIVE.y + DRIVE.l + room;

/** A place beside a street: `a` tiles along it, on one side of it, looking at the traffic. */
function beside(t: Street, a: number, far: boolean, off = 0): { x: number; y: number; rot: SideId } {
  const d = far ? t.width + off : -1 - off;
  if (t.dir === 'x') return { x: t.x + a, y: t.y + d, rot: far ? 3 : 1 };
  return { x: t.x + d, y: t.y + a, rot: far ? 2 : 0 };
}

/** Lamps, poles, benches and bins along the streets, then the traffic that never got home. */
export function dressStreets(s: Site): void {
  const rng = s.rng('dress');
  stationLamps(s);
  for (const t of STREETS) {
    if (t.lamps) lampRow(s, t, rng);
    else if (t.kind === 'road') poleRow(s, t, rng);
  }
  furniture(s, rng);
  wrecks(s, rng);
  signs(s);
}

/** Distance of the bulb from the post, in tiles. */
const ARM = 10 / TILE;

function lamp(s: Site, x: number, y: number, rot: SideId): boolean {
  const { w, use } = s;
  const i = y * MAP + x;
  if (!isClear(w, x, y) || use[i] === Use.Way || use[i] === Use.Road || w.building[i] !== 0) return false;
  for (const l of w.lamps) if (Math.abs(l.x - x * TILE) + Math.abs(l.y - y * TILE) < 6 * TILE) return false;
  const prop = put(s, 'lampPost', x + 0.5, y + 0.5, { rot, on: On.pave });
  if (prop < 0) return false;
  w.lamps.push({
    x: (x + 0.5 + (rot === 0 ? ARM : rot === 2 ? -ARM : 0)) * TILE,
    y: (y + 0.5 + (rot === 1 ? ARM : rot === 3 ? -ARM : 0)) * TILE,
    prop,
  });
  return true;
}

/** The base can feed the lamps in front of its own yard, so these have fixed places. */
function stationLamps(s: Site): void {
  for (const [x, y, rot] of [
    [125, 141, 1],
    [133, 141, 1],
    [145, 136, 0],
    [145, 126, 0],
    [118, 141, 1],
    [145, 117, 0],
  ] as const)
    lamp(s, x, y, rot);
}

function lampRow(s: Site, t: Street, rng: Rng): void {
  let far = rng.chance(0.5);
  for (let a = rng.between(3, 7); a < t.len - 1; a += rng.between(11, 13)) {
    for (const k of [0, 1, -1, 2, -2]) {
      const p = beside(t, a + k, far);
      if (lamp(s, p.x, p.y, p.rot)) break;
    }
    far = !far;
  }
}

/** Telephone and power line: poles on one side, evenly spaced. */
function poleRow(s: Site, t: Street, rng: Rng): void {
  const far = rng.chance(0.5);
  for (let a = 5; a < t.len - 2; a += 14)
    for (const k of [0, 1, -1, 2]) {
      const p = beside(t, a + k, far);
      if (!isClear(s.w, p.x, p.y) || s.use[p.y * MAP + p.x] !== Use.Pave) continue;
      put(s, 'pole', p.x + 0.5, p.y + 0.5, { rot: t.dir === 'x' ? 0 : 1, on: On.pave });
      break;
    }
}

/** Is there a clear stretch of pavement for something that is a few tiles long? */
function stretch(s: Site, x: number, y: number, dir: 'x' | 'y', n: number): boolean {
  for (let k = 0; k < n; k++) {
    const tx = dir === 'x' ? x + k : x;
    const ty = dir === 'y' ? y + k : y;
    if (s.use[ty * MAP + tx] !== Use.Pave || !isClear(s.w, tx, ty)) return false;
  }
  return true;
}

function furniture(s: Site, rng: Rng): void {
  const streets = STREETS.filter(t => t.kind === 'road' && t.lamps);
  const things: readonly PropKind[] = ['bench', 'bin', 'bench', 'planter', 'bin', 'noticeStand'];
  for (const t of streets)
    for (let a = 6; a < t.len - 4; a += rng.between(6, 10)) {
      const far = rng.chance(0.5);
      const p = beside(t, a, far);
      if (!stretch(s, p.x, p.y, t.dir, 2) || onDrive(p.x, p.y, 1)) continue;
      const kind = rng.pick(things);
      const [x, y] = t.dir === 'x' ? [p.x + 1, p.y + 0.5] : [p.x + 0.5, p.y + 1];
      put(s, kind, x, y, { rot: p.rot, variant: rng.int(8), on: On.pave });
    }
  // Two bus stops, a telephone and hydrants have the places everybody knows.
  busStop(s, STREETS[2], 60, rng);
  busStop(s, STREETS[13], 34, rng);
  for (const [x, y, rot] of [
    [150, 116.4, 1],
    [171.5, 141, 3],
    [104.5, 141.5, 1],
  ] as const)
    if (rng.chance(0.8)) put(s, 'phoneBox', x + 0.5, y, { rot, on: On.pave });
  for (const [x, y] of [
    [150.4, 146.3],
    [145.6, 111.5],
    [70.4, 147.4],
    [213.4, 90.4],
  ] as const)
    put(s, 'hydrant', x, y, { on: On.pave });
}

function busStop(s: Site, t: Street, a: number, rng: Rng): void {
  for (let k = 0; k < 16; k++) {
    const far = rng.chance(0.5);
    const p = beside(t, a + k, far);
    if (!stretch(s, p.x, p.y, t.dir, 4)) continue;
    const [x, y] = t.dir === 'x' ? [p.x + 2, p.y + 0.5] : [p.x + 0.5, p.y + 2];
    if (put(s, 'busStop', x, y, { rot: p.rot, on: On.pave }) >= 0) return;
  }
}

/**
 * Cars that were left where they stopped. They keep to one half of the road and never face another wreck,
 * so the truck always finds its two tiles.
 */
function wrecks(s: Site, rng: Rng): void {
  for (const t of STREETS) {
    if (t.kind !== 'road') continue;
    let far = rng.chance(0.5);
    for (let a = rng.between(8, 14); a < t.len - 8; a += rng.between(13, 24)) {
      if (rng.chance(0.3)) continue;
      far = !far;
      wreck(s, t, a, far, rng);
      a += 3;
    }
  }
  // Cobbled lanes are narrow: cars stand half on the verge, close to the fence.
  for (const t of STREETS) {
    if (t.kind !== 'cobble' || !rng.chance(0.5)) continue;
    const a = rng.between(6, t.len - 6);
    const p = beside(t, a, rng.chance(0.5), -0.2);
    const [x, y] = t.dir === 'x' ? [p.x + 1, p.y + 0.6] : [p.x + 0.6, p.y + 1];
    if (!onDrive(x, y, 2))
      put(s, 'car', x, y, { rot: t.dir === 'x' ? 0 : 1, variant: rng.int(14), on: On.pave | On.road });
  }
}

function wreck(s: Site, t: Street, a: number, far: boolean, rng: Rng): void {
  const { use, w } = s;
  // Not on a junction, not on a bridge and not where a path meets the road.
  for (let k = -4; k <= 4; k++)
    for (const d of [-1, t.width]) {
      const tx = t.dir === 'x' ? t.x + a + k : t.x + d;
      const ty = t.dir === 'y' ? t.y + a + k : t.y + d;
      const u = use[ty * MAP + tx];
      if (u !== Use.Pave || w.mark[ty * MAP + tx] >= 4) return;
    }
  // One wheel over the kerb: the wreck covers the outer tile of the road and half of the next one.
  const across = far ? t.width - 0.9 : 0.9;
  const [x, y] = t.dir === 'x' ? [t.x + a, t.y + across] : [t.x + across, t.y + a];
  if (onDrive(x, y, 2)) return;
  const along: SideId = t.dir === 'x' ? 0 : 1;
  const rot = (rng.chance(0.5) ? along : along + 2) as SideId;
  const kind = rng.float();
  const on = On.road | On.pave;
  if (kind < 0.68) put(s, 'car', x, y, { rot, variant: rng.chance(0.65) ? 7 + rng.int(7) : rng.int(7), on });
  else if (kind < 0.84) put(s, 'minibus', x, y, { rot, variant: rng.int(6), on });
  else put(s, 'truckWreck', x, y, { rot, variant: rng.int(2), on });
  if (rng.chance(0.4)) put(s, 'cone', x + (t.dir === 'x' ? 2.4 : 0.6), y + (t.dir === 'x' ? 0.6 : 2.4), { on });
}

/** Road signs at the turnings: colour by where they lead. */
function signs(s: Site): void {
  for (const [x, y, rot, variant] of [
    [145.5, 98.6, 0, 1],
    [137.5, 62.6, 0, 1],
    [145.4, 146.6, 0, 2],
    [153.4, 212.6, 0, 1],
    [158.6, 195.2, 2, 1],
    [104.6, 146.6, 1, 0],
    [202.6, 130.6, 2, 2],
    [137.4, 52.2, 0, 3],
  ] as const)
    put(s, 'signPost', x, y, { rot, variant, on: On.pave });
}

/** The meadow west of the station: nobody has mown it a second time this year. */
export function layCommons(s: Site): void {
  const rng = s.rng('commons');
  for (let k = 0; k < 9; k++) {
    const x = 101 + rng.float() * 19;
    const y = 104 + rng.float() * 34;
    put(s, 'haystack', Math.round(x), Math.round(y), { variant: rng.int(3) });
  }
  const r = { x: 104, y: 122 + rng.int(6), w: 9, l: 7 };
  claim(s, r, Use.Lot, Ground.Field);
  put(s, 'well', 116, 134.5, { variant: rng.int(2) });
  put(s, 'trailer', r.x + 4, r.y - 1.5, { rot: rng.int(4) as SideId, variant: 1 });
  put(s, 'scarecrow', r.x + 4.5, r.y + 3.5, { variant: rng.int(3) });
}
