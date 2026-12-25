import { describe, expect, it } from 'vitest';
import { FLAG } from '../../src/render/color.ts';
import { Compositor } from '../../src/render/composite.ts';
import { Frame } from '../../src/render/frame.ts';
import { LightMap } from '../../src/render/lightmap.ts';

const SIZE = 64;

/** Grey ground at night, one half of it in the light: which pixels are lit? */
function border(upright: boolean): boolean[][] {
  const frame = new Frame();
  frame.resize(SIZE, SIZE);
  frame.C.fill(((FLAG.GROUND << 24) | 0x808080) >>> 0);
  const map = new LightMap();
  map.begin(0, 0, SIZE, SIZE, 0);
  for (let j = 0; j < map.rows; j++)
    for (let i = 0; i < map.cols; i++)
      if ((upright ? i : j) > 18) for (const c of [map.R, map.G, map.B]) c[j * map.cols + i] = 180;
  const night = [40, 40, 60];
  const mood = {
    sky: night,
    indoor: night,
    haze: 0,
    fog: 0,
    fogColor: night,
    reach: 240,
    veil: 0,
    flash: 0,
    wet: 0,
    snow: 0,
  };
  const px = new Uint32Array(SIZE * SIZE);
  new Compositor().run(frame, map, mood, 0, 0, 0, px, true);
  return Array.from({ length: SIZE }, (_, y) =>
    Array.from({ length: SIZE }, (_, x) => (px[upright ? y * SIZE + x : x * SIZE + y] & 255) > 60),
  );
}

describe('the border of a beam', () => {
  it.each([
    ['upright', true],
    ['level', false],
  ])('is finely grained and shows no teeth when it runs %s', (_, upright) => {
    const lit = border(upright);
    // Along the border: some pixels of these lines lie in the light, and never two neighbours alike.
    let mixed = 0;
    for (let across = 0; across < SIZE; across++) {
      const line = lit.map(row => row[across]);
      if (line.every(v => v === line[0])) continue;
      mixed++;
      for (let k = 1; k < SIZE; k++) expect(line[k]).not.toBe(line[k - 1]);
    }
    expect(mixed).toBeGreaterThan(0);
    expect(mixed).toBeLessThanOrEqual(4);
  });
});
