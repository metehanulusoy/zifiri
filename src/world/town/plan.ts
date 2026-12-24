import type { RegionKey } from '../../data/regions.ts';
import { MAP } from '../grid.ts';
import { noiseMap } from './noise.ts';
import { regionId, type Rect, type Site } from './site.ts';

const r = (x: number, y: number, w: number, l: number): Rect => ({ x, y, w, l });

/** Where each region lies, in tiles. Borders are bent by noise, the rectangles are only the skeleton. */
export const ZONES: Record<RegionKey, readonly Rect[]> = {
  station: [r(112, 112, 33, 30)],
  market: [r(145, 92, 58, 72)],
  houses: [r(42, 101, 70, 48), r(42, 148, 104, 52)],
  school: [r(58, 56, 60, 45)],
  forest: [r(158, 166, 78, 60), r(238, 172, 10, 38)],
  industry: [r(203, 96, 44, 70)],
  teaFactory: [r(52, 200, 104, 46), r(156, 202, 14, 40)],
  hospital: [r(168, 34, 60, 58)],
  checkpoint: [r(118, 8, 48, 40)],
  tower: [r(10, 44, 42, 54)],
  lab: [r(211, 214, 35, 30)],
};

/** Built-up ground, where trees stand alone instead of closing up to a forest. */
export const SETTLED: readonly Rect[] = [
  r(114, 112, 32, 30),
  r(146, 96, 56, 62),
  r(46, 102, 100, 96),
  r(64, 62, 48, 38),
  r(204, 104, 40, 54),
  r(108, 202, 46, 36),
  r(174, 38, 46, 28),
  r(124, 14, 34, 28),
  r(22, 58, 16, 16),
  r(222, 217, 20, 22),
];

/** Every tile gets the region whose skeleton lies nearest; far from all of them is open country. */
export function paintRegions(s: Site): void {
  const { w } = s;
  const bendX = noiseMap(17, w.seed + 11);
  const bendY = noiseMap(17, w.seed + 12);
  const best = new Float32Array(MAP * MAP).fill(1e9);
  const margin = 6;
  for (const [key, rects] of Object.entries(ZONES) as [RegionKey, readonly Rect[]][]) {
    const id = regionId(key);
    let x0 = MAP;
    let y0 = MAP;
    let x1 = 0;
    let y1 = 0;
    for (const q of rects) {
      x0 = Math.min(x0, q.x);
      y0 = Math.min(y0, q.y);
      x1 = Math.max(x1, q.x + q.w);
      y1 = Math.max(y1, q.y + q.l);
      const cx = q.x + q.w / 2;
      const cy = q.y + q.l / 2;
      for (let y = Math.max(0, q.y - margin); y < Math.min(MAP, q.y + q.l + margin); y++)
        for (let x = Math.max(0, q.x - margin); x < Math.min(MAP, q.x + q.w + margin); x++) {
          const i = y * MAP + x;
          const dx = Math.abs(x + 0.5 + (bendX[i] - 0.5) * 11 - cx) - q.w / 2;
          const dy = Math.abs(y + 0.5 + (bendY[i] - 0.5) * 11 - cy) - q.l / 2;
          const d = Math.max(dx, dy);
          if (d > 0 || d >= best[i]) continue;
          best[i] = d;
          w.region[i] = id;
        }
    }
    w.areas.push({ id, key, x: x0, y: y0, w: x1 - x0, l: y1 - y0 });
  }
}
