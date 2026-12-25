import { describe, expect, it } from 'vitest';
import { BASE } from '../../src/data/palette.ts';
import { TILT } from '../../src/render/bake.ts';
import { Bench, Builder } from '../../src/render/builder.ts';
import { VIEW_ANGLES } from '../../src/render/camera.ts';
import type { Chalk } from '../../src/render/chalk.ts';
import { blank } from '../../src/render/chunk.ts';
import { hex } from '../../src/render/color.ts';
import { CHUNK } from '../../src/render/ground.ts';
import type { Prop, World } from '../../src/world/grid.ts';
import { ROCK_HEIGHTS } from '../../src/world/town/edge.ts';
import { generateTown } from '../../src/world/town.ts';

const town = generateTown(1234);
const INK = hex(BASE.ink) & 0xffffff;
/** The middle of the picture from the first side, on the ground. */
const AT = { x: 1000, y: 1000 };

/** Two blocks of rock side by side, the second one nearer to the eye: how many dark pixels lie between them? */
function seam(back: number, front: number): number {
  const block = (y: number, step: number): Prop => ({
    kind: 'massif',
    x: AT.x,
    y,
    z: 0,
    rot: 0,
    variant: step * 4,
    building: 0,
  });
  const world: World = {
    ...town,
    building: town.building.map(() => 0),
    buildings: [],
    edgeN: town.edgeN.map(() => 0),
    edgeW: town.edgeW.map(() => 0),
    props: [block(AT.y - 24, back), block(AT.y + 24, front)],
  };
  // The middle of their common side, as high as the front one. Everything around it is rock.
  const [cos, sin] = [Math.cos(VIEW_ANGLES[0]), Math.sin(VIEW_ANGLES[0])];
  const u = AT.x * cos - AT.y * sin;
  const v = (AT.x * sin + AT.y * cos) * TILT - ROCK_HEIGHTS.massif[front];
  const builder = new Builder(world, null, {} as Chalk);
  const ink = new Set<string>();
  for (const du of [-12, 12])
    for (const dv of [-20, 12]) {
      const chunk = blank();
      const cu = Math.floor((u + du) / CHUNK);
      const cv = Math.floor((v + dv) / CHUNK);
      const work = builder.build(new Bench(), 0, cu, cv, chunk);
      while (!work.next().done);
      chunk.C.forEach((c, i) => {
        const pu = cu * CHUNK + (i % CHUNK) - u;
        const pv = cv * CHUNK + ((i / CHUNK) | 0) - v;
        if (Math.abs(pu) < 12 && pv > -20 && pv < 12 && (c & 0xffffff) === INK) ink.add(`${pu},${pv}`);
      });
    }
  return ink.size;
}

describe('rock', () => {
  it('is one mountain: a line shows only where the front block stands higher', () => {
    for (const step of [0, 1, 2, 3]) expect(seam(step, step)).toBeLessThan(12);
    for (const step of [0, 1, 2]) {
      expect(seam(step, step + 1)).toBeGreaterThan(24);
      expect(seam(step + 1, step)).toBeLessThan(6);
    }
  });
});
