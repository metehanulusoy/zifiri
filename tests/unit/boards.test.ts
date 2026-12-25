import { describe, expect, it } from 'vitest';
import { BASE } from '../../src/data/palette.ts';
import { TILT } from '../../src/render/bake.ts';
import { drawSigns, lettering } from '../../src/render/boards.ts';
import { VIEW_ANGLES } from '../../src/render/camera.ts';
import { hex, shade } from '../../src/render/color.ts';
import { Plot } from '../../src/render/raster.ts';
import { drawRoof } from '../../src/render/roofs.ts';
import { sideLine } from '../../src/render/walls.ts';
import { TILE, type Building, type Sign } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';

const SIZE = 256;
const town = generateTown(1234);
const boards: [Building, Sign][] = town.buildings.flatMap(b => b.signs.map(s => [b, s] as [Building, Sign]));

/** One board alone, and how much of a pixel of its length is left from this side: below zero it faces away. */
function draw(b: Building, sign: Sign, turn: number, roof = false): { plot: Plot; scale: number } {
  const plot = new Plot(SIZE);
  const [ax, ay, bx, by] = sideLine(b, sign.side, 0);
  const wall = Math.hypot(bx - ax, by - ay);
  const mid = (sign.from + sign.width / 2) * TILE;
  const x = ax + ((bx - ax) / wall) * mid;
  const y = ay + ((by - ay) / wall) * mid;
  const cos = Math.cos(VIEW_ANGLES[turn]);
  const sin = Math.sin(VIEW_ANGLES[turn]);
  const u = Math.floor(x * cos - y * sin) - SIZE / 2;
  const v = Math.floor((x * sin + y * cos) * TILT) - b.height - SIZE / 2;
  plot.begin(u, v, VIEW_ANGLES[turn]);
  if (roof) drawRoof(town, b, plot);
  drawSigns({ ...b, signs: [sign] }, plot);
  return { plot, scale: ((bx - ax) * cos - (by - ay) * sin) / wall };
}

/** The letters as they stand on the screen: the set of lit heights of every column, blank columns at the ends cut off. */
function read(plot: Plot, ink: number): number[][] {
  const out: number[][] = [];
  for (let u = 0; u < SIZE; u++) {
    const lit: number[] = [];
    for (let v = SIZE - 1; v >= 0; v--)
      if ((plot.C[v * SIZE + u] & 0xffffff) === ink) lit.push(plot.Z[v * SIZE + u]);
    out.push(lit);
  }
  while (out.length > 0 && out[0].length === 0) out.shift();
  while (out.length > 0 && out[out.length - 1].length === 0) out.pop();
  return out;
}

describe('the sign boards of the town', () => {
  it('keep every stroke of every letter from both sides of the street', () => {
    let seen = 0;
    for (const [b, sign] of boards)
      for (let turn = 0; turn < 8; turn++) {
        const { plot, scale } = draw(b, sign, turn);
        if (scale < 0.5) continue;
        const ink = hex(shade(BASE[sign.ink], sign.lit ? 1 : 0.96)) & 0xffffff;
        const shown = read(plot, ink).map(c => c.length > 0);
        const known = [2, 1].map(
          gap => lettering(sign.text, 1000, false)!.length - (sign.text.length - 1) * (2 - gap),
        );
        expect(known, `${sign.text} from side ${turn}`).toContain(shown.length);
        seen++;
      }
    expect(seen).toBeGreaterThan(90);
  });

  it('spell the same word from the front and from the steep side', () => {
    const [b, sign] = boards.find(([, s]) => s.text === 'ECZANE')!;
    const ink = hex(shade(BASE[sign.ink], 0.96)) & 0xffffff;
    const solid = (turn: number): string =>
      read(draw(b, sign, turn).plot, ink)
        .filter(c => c.length > 0)
        .map(c => c.join())
        .join(' ');
    const words = VIEW_ANGLES.map((_, turn) => (draw(b, sign, turn).scale > 0.5 ? solid(turn) : '')).filter(w => w);
    expect(words.length).toBe(3);
    expect(new Set(words).size).toBe(1);
  });

  it('stand clear of the roof they are on, down to the hook under a Ç', () => {
    for (const [b, sign] of boards)
      for (let turn = 0; turn < 8; turn++) {
        const { plot, scale } = draw(b, sign, turn);
        if (scale < 0.5) continue;
        const ink = hex(shade(BASE[sign.ink], sign.lit ? 1 : 0.96)) & 0xffffff;
        expect(read(draw(b, sign, turn, true).plot, ink), `${sign.text} from side ${turn}`).toEqual(
          read(plot, ink),
        );
      }
  });

  it('do not float: from behind one sees the back of the board down to the roof', () => {
    for (const [b, sign] of boards)
      for (let turn = 0; turn < 8; turn++) {
        const { plot, scale } = draw(b, sign, turn);
        if (scale > -0.5) continue;
        for (let u = 0; u < SIZE; u++) {
          const column = Array.from({ length: SIZE }, (_, v) => plot.O[v * SIZE + u]);
          const top = column.findIndex(o => o !== 0);
          if (top < 0) continue;
          const low = Math.min(...column.map((o, v) => (o === 0 ? 255 : plot.Z[v * SIZE + u])));
          expect(low, `${sign.text} from side ${turn}, column ${u}`).toBeLessThanOrEqual(b.height);
        }
      }
  });
});
