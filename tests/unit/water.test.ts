import { describe, expect, it } from 'vitest';
import { TILT } from '../../src/render/bake.ts';
import { Compositor, type Mood } from '../../src/render/composite.ts';
import { Frame } from '../../src/render/frame.ts';
import { CHUNK, paintGround } from '../../src/render/ground.ts';
import { LightMap } from '../../src/render/lightmap.ts';
import { crest, OPEN, waterAt, WAVES } from '../../src/render/water.ts';
import { Ground, MAP, TILE, type World } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';

const town = generateTown(1234);
const isOpen = (c: number): boolean => ((c >>> 24) & OPEN) === OPEN;
const [r, g, b] = [0, 8, 16].map(
  s =>
    (c: number): number =>
      (c >> s) & 255,
);

/** The middle of the lake: the tile with the most water around it. */
function lake(): [number, number] {
  let best = [0, 0, 0];
  for (let y = 16; y < MAP - 16; y += 4)
    for (let x = 16; x < MAP - 16; x += 4) {
      let n = 0;
      for (let dy = -8; dy <= 8; dy++)
        for (let dx = -8; dx <= 8; dx++) if (town.ground[(y + dy) * MAP + x + dx] === Ground.Water) n++;
      if (n > best[0]) best = [n, x, y];
    }
  return [best[1] * TILE, best[2] * TILE];
}

const mood = (sky: number[], more: Partial<Mood> = {}): Mood => ({
  sky,
  indoor: [90, 90, 100],
  haze: 0,
  fog: 0,
  fogColor: [150, 160, 180],
  reach: 240,
  veil: 0,
  flash: 0,
  wet: 0,
  snow: 0,
  ...more,
});

/** A piece of the lake as the player sees it at a time, seen straight from the south. */
function picture(m: Mood, time: number): { px: Uint32Array; frame: Frame } {
  const [x, y] = lake();
  const frame = new Frame();
  frame.resize(CHUNK, CHUNK);
  const C = new Uint32Array(CHUNK * CHUNK);
  const [u0, v0] = [x, Math.floor(y * TILT)];
  paintGround(town, u0, v0, 1, 0, C, 0, CHUNK);
  for (let row = 0; row < CHUNK; row++)
    frame.C.set(C.subarray(row * CHUNK, (row + 1) * CHUNK), frame.origin + row * frame.stride);
  const map = new LightMap();
  map.begin(u0, v0, CHUNK, CHUNK, 0);
  const px = new Uint32Array(CHUNK * CHUNK);
  new Compositor().run(frame, map, m, u0, v0, time, px, false);
  return { px, frame };
}

describe('open water', () => {
  /** A world with land up to a line of tiles and nothing but water behind it. */
  const half = (water: (tx: number, ty: number) => boolean): World => ({
    ...town,
    ground: Uint8Array.from({ length: MAP * MAP }, (_, i) =>
      water(i % MAP, (i / MAP) | 0) ? Ground.Water : Ground.Grass,
    ),
  });

  it('lies below its shore: seen from the south comes the bank, then its shadow, then the water', () => {
    const world = half((_, ty) => ty >= 100);
    const land = (_x: number, y: number): boolean => y < 100 * TILE;
    const seen = Array.from({ length: 12 }, (_, k) =>
      waterAt(world, 100 * TILE, 100 * TILE + (k + 0.5) / TILT, 1, 0, land, 0.5, 0),
    );
    expect(seen.map(isOpen)).toEqual(Array.from({ length: 12 }, (_, k) => k > 2));
    expect(g(seen[3])).toBeLessThan(g(seen[4]));
  });

  it('is lighter in the shallows than far out', () => {
    const world = half(tx => tx >= 60);
    const light = (tx: number): number => {
      const c = waterAt(world, tx * TILE, 100 * TILE, 1, 0, () => false, 0.5, 0.5);
      return r(c) + g(c) + b(c);
    };
    expect(light(61)).toBeGreaterThan(light(62.5));
    expect(light(62.5)).toBeGreaterThan(light(66));
  });

  it('moves on a bright day, and nothing else in the picture does', () => {
    const day = mood([255, 255, 255]);
    const a = picture(day, 0);
    const later = picture(day, 2);
    let moved = 0;
    a.px.forEach((c, i) => {
      if (c === later.px[i]) return;
      moved++;
      const at = a.frame.origin + ((i / CHUNK) | 0) * a.frame.stride + (i % CHUNK);
      expect(isOpen(a.frame.C[at])).toBe(true);
    });
    expect(moved).toBeGreaterThan(20);
    expect(moved).toBeLessThan(a.px.length * 0.05);
  });

  it('stays blue while the evening turns everything else brown', () => {
    const { px } = picture(mood([255, 184, 112]), 0);
    let blue = 0;
    for (const c of px) if (b(c) > r(c)) blue++;
    expect(blue / px.length).toBeGreaterThan(0.95);
  });

  it('has waves that are short, few and never the same twice', () => {
    let longest = 0;
    for (let now = 0; now < 256; now += 32) {
      let lit = 0;
      for (let v = 0; v < 256; v++) {
        let run = 0;
        for (let u = 0; u < 512; u++) {
          run = crest(u, v, now) ? run + 1 : 0;
          if (run > 0) lit++;
          longest = Math.max(longest, run);
        }
      }
      expect(lit / (256 * 512)).toBeGreaterThan(0.002);
      expect(lit / (256 * 512)).toBeLessThan(0.03);
    }
    expect(longest).toBeLessThan(18);
    // Two neighbouring tiles of the pattern show different waves at the same moment.
    let same = 0;
    let both = 0;
    for (const at of WAVES) {
      const here = crest(at & 255, at >> 8, 40);
      const next = crest((at & 255) + 256, at >> 8, 40);
      if (here || next) both++;
      if (here && next) same++;
    }
    expect(same / both).toBeLessThan(0.5);
  });
});
