import { describe, expect, it } from 'vitest';
import { TILT } from '../../src/render/bake.ts';
import { VIEW_ANGLES } from '../../src/render/camera.ts';
import { Plot } from '../../src/render/raster.ts';
import { drawRoof, tileRows } from '../../src/render/roofs.ts';
import { drawEdge, ROOF_SLOPE } from '../../src/render/walls.ts';
import { TILE, type Building } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';

const SIZE = 480;
const town = generateTown(1234);

/** The lowest house of every kind that has a gable roof. */
function samples(): Building[] {
  const low = new Map<string, Building>();
  for (const b of town.buildings) {
    if (b.roof !== 'gableX' && b.roof !== 'gableY') continue;
    if (Math.hypot(b.w, b.l) * TILE > SIZE - 90) continue;
    const known = low.get(b.kind);
    if (!known || b.height < known.height) low.set(b.kind, b);
  }
  return [...low.values()];
}

function plots(b: Building, turn: number): { base: Plot; upper: Plot; roof: Plot } {
  const x = (b.x + b.w / 2) * TILE;
  const y = (b.y + b.l / 2) * TILE;
  const cos = Math.cos(VIEW_ANGLES[turn]);
  const sin = Math.sin(VIEW_ANGLES[turn]);
  const u = Math.floor(x * cos - y * sin) - SIZE / 2;
  const v = Math.floor((x * sin + y * cos) * TILT) - 20 - SIZE / 2;
  const [base, upper, roof] = [new Plot(SIZE), new Plot(SIZE), new Plot(SIZE)];
  for (const p of [base, upper, roof]) p.begin(u, v, VIEW_ANGLES[turn]);
  for (let ty = b.y; ty <= b.y + b.l; ty++)
    for (let tx = b.x; tx <= b.x + b.w; tx++) {
      drawEdge(town, base, upper, tx, ty, true);
      drawEdge(town, base, upper, tx, ty, false);
    }
  drawRoof(town, b, upper);
  drawRoof(town, b, roof);
  return { base, upper, roof };
}

describe('a gable roof', () => {
  it('covers the walls below it: none of them comes out through the tiles', () => {
    const houses = samples();
    expect(houses.length).toBeGreaterThan(5);
    for (const b of houses)
      for (let turn = 0; turn < 8; turn++) {
        const { base, upper, roof } = plots(b, turn);
        let through = 0;
        for (let i = 0; i < SIZE * SIZE; i++)
          if (roof.O[i] !== 0 && (upper.O[i] !== roof.O[i] || base.Z[i] > upper.Z[i])) through++;
        expect(through, `${b.kind}, ${b.height} high, from side ${turn}`).toBe(0);
      }
  });

  it('shows rows of tiles that can be told apart from every side', () => {
    for (const a of VIEW_ANGLES)
      for (const [nx, ny] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ]) {
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const view = (x: number, y: number, z: number): [number, number] => [
          x * cos - y * sin,
          (x * sin + y * cos) * TILT - z,
        ];
        const [across, row] = tileRows(...(view(nx, ny, 0).map((q, k) => q / (k ? TILT : 1)) as [number, number]));
        // The distance of a point one pixel down the slope from the line of the ridge, measured along the pixels.
        const [du, dv] = view(nx, ny, -ROOF_SLOPE);
        const [ru, rv] = view(ny, -nx, 0);
        const measured =
          Math.abs(ru) >= Math.abs(rv) ? Math.abs(dv - (du * rv) / ru) : Math.abs(du - (dv * ru) / rv);
        expect(across).toBeCloseTo(measured, 6);
        expect(row).toBeGreaterThan(3);
        expect(row).toBeLessThan(7);
      }
  });
});
