import type { Rng } from '../../core/rng.ts';
import { addProp } from '../builder.ts';
import { Ground, MAP, TILE, type SideId } from '../grid.ts';
import { noiseMap } from './noise.ts';
import { blockTile, Use, type Site } from './site.ts';

/** Rock is only built this far behind the last free tile; nobody can see further. */
const SEEN = 17;

/** Chamfer distance in tiles from every tile for which `from` holds. */
export function distances(from: (i: number) => boolean): Float32Array {
  const d = new Float32Array(MAP * MAP).fill(999);
  for (let i = 0; i < d.length; i++) if (from(i)) d[i] = 0;
  // The same sweep from the first tile to the last and back again.
  for (const dir of [1, -1]) {
    const row = MAP * dir;
    const last = d.length - 1;
    for (let k = 0; k <= last; k++) {
      const i = dir > 0 ? k : last - k;
      let v = d[i];
      if (v === 0) continue;
      const x = k % MAP;
      if (x > 0 && d[i - dir] + 1 < v) v = d[i - dir] + 1;
      if (k >= MAP) {
        if (d[i - row] + 1 < v) v = d[i - row] + 1;
        if (x > 0 && d[i - row - dir] + 1.4 < v) v = d[i - row - dir] + 1.4;
        if (x < MAP - 1 && d[i - row + dir] + 1.4 < v) v = d[i - row + dir] + 1.4;
      }
      d[i] = v;
    }
  }
  return d;
}

/**
 * Everything that is far from streets, paths and buildings turns into rock and thicket. The valley
 * gets its shape from what lies in it, so no meadow is left that leads nowhere.
 */
export function closeValley(s: Site): void {
  const { w, use, town } = s;
  const bend = noiseMap(16, w.seed + 6);
  const used = distances(i => use[i] !== Use.Free && use[i] !== Use.Wall);
  const wall = new Uint8Array(MAP * MAP);
  for (let y = 0; y < MAP; y++)
    for (let x = 0; x < MAP; x++) {
      const i = y * MAP + x;
      const rim = Math.min(x, y, MAP - 1 - x, MAP - 1 - y);
      const wild = town[i] < 0.6 + (bend[i] - 0.5) * 0.9 && used[i] > 4 + bend[i] * 9;
      if (use[i] === Use.Wall || (use[i] === Use.Free && (wild || rim < 4 + bend[i] * 5))) wall[i] = 1;
    }
  smoothen(wall, use);
  fillPockets(wall, use);
  for (let i = 0; i < wall.length; i++)
    if (wall[i] === 1) {
      use[i] = Use.Wall;
      blockTile(w, i, 2);
    }
}

/** Removes single tiles and notches, so the rock face runs in long lines. */
function smoothen(wall: Uint8Array, use: Uint8Array): void {
  for (let pass = 0; pass < 2; pass++) {
    const old = wall.slice();
    for (let y = 1; y < MAP - 1; y++)
      for (let x = 1; x < MAP - 1; x++) {
        const i = y * MAP + x;
        if (use[i] !== Use.Free) continue;
        const n =
          old[i - 1] +
          old[i + 1] +
          old[i - MAP] +
          old[i + MAP] +
          old[i - MAP - 1] +
          old[i - MAP + 1] +
          old[i + MAP - 1] +
          old[i + MAP + 1];
        if (n >= 5) wall[i] = 1;
        else if (n <= 2) wall[i] = 0;
      }
  }
}

/** Meadows behind the rock that no road or path touches become rock as well. */
function fillPockets(wall: Uint8Array, use: Uint8Array): void {
  const seen = new Uint8Array(MAP * MAP);
  const queue = new Int32Array(MAP * MAP);
  let tail = 0;
  const visit = (i: number): void => {
    if (seen[i] !== 0 || wall[i] !== 0 || use[i] === Use.Water) return;
    seen[i] = 1;
    queue[tail++] = i;
  };
  for (let i = 0; i < use.length; i++) if (use[i] === Use.Road) visit(i);
  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    const x = i % MAP;
    if (x > 0) visit(i - 1);
    if (x < MAP - 1) visit(i + 1);
    if (i >= MAP) visit(i - MAP);
    if (i < MAP * (MAP - 1)) visit(i + MAP);
  }
  for (let i = 0; i < use.length; i++) if (use[i] === Use.Free && seen[i] === 0) wall[i] = 1;
}

/** Heights in pixels by step; the variant of a block is step * 4 + look, see models/landmarks-nature.ts. */
export const ROCK_HEIGHTS = {
  crag: [14, 19, 24, 30],
  bluff: [18, 24, 30, 37],
  massif: [28, 35, 42, 49],
} as const;

type Block = keyof typeof ROCK_HEIGHTS;

/** Builds the rock in blocks that get bigger and taller towards the back, with forest on top. */
export function buildRock(s: Site, rng: Rng): void {
  const { w, use, woods } = s;
  const depth = distances(i => use[i] !== Use.Wall);
  const swell = noiseMap(7, w.seed + 8);
  const top = new Uint8Array(MAP * MAP);
  const free = (x: number, y: number, n: number, deep: number): boolean => {
    if (x + n > MAP || y + n > MAP) return false;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const t = (y + j) * MAP + x + i;
        if (use[t] !== Use.Wall || top[t] !== 0 || depth[t] < deep) return false;
      }
    return true;
  };
  const block = (kind: Block, x: number, y: number, n: number): void => {
    // Neighbours get nearly the same height, so the face rises and falls in long waves.
    const i = (y + (n >> 1)) * MAP + x + (n >> 1);
    const want = 9 + Math.min(depth[i], 11) * 2.5 + swell[i] * 14;
    const list = ROCK_HEIGHTS[kind];
    let step = 0;
    while (step < 3 && list[step] < want) step++;
    for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) top[(y + j) * MAP + x + k] = list[step];
    const loose = n === 1 ? 2 : 3;
    addProp(
      w,
      kind,
      (x + n / 2) * TILE + rng.between(-loose, loose),
      (y + n / 2) * TILE + rng.between(-loose, loose),
      rng.int(4) as SideId,
      step * 4 + rng.int(4),
    );
  };
  for (let y = 0; y < MAP; y++)
    for (let x = 0; x < MAP; x++) {
      const i = y * MAP + x;
      if (use[i] !== Use.Wall) continue;
      w.ground[i] = Ground.Rock;
      if (depth[i] > SEEN || top[i] !== 0) continue;
      if (rng.chance(0.85) && free(x, y, 3, 1.8)) block('massif', x, y, 3);
      else if (rng.chance(0.85) && free(x, y, 2, 1)) block('bluff', x, y, 2);
      else block('crag', x, y, 1);
    }
  for (let y = 1; y < MAP - 1; y++)
    for (let x = 1; x < MAP - 1; x++) {
      const i = y * MAP + x;
      if (top[i] === 0) continue;
      const d = depth[i];
      if (!rng.chance(d < 1.5 ? 0.07 : 0.11 + woods[i] * 0.17)) continue;
      const px = (x + rng.range(0.2, 0.8)) * TILE;
      const py = (y + rng.range(0.2, 0.8)) * TILE;
      const kind = d < 1.5 || rng.chance(0.16) ? 'bush' : 'pine';
      addProp(w, kind, px, py, 0, rng.int(8), top[i] - 2);
    }
}
