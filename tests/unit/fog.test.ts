import { beforeAll, describe, expect, it } from 'vitest';
import { defaultSettings } from '../../src/app/settings.ts';
import { DAY, TICKS } from '../../src/data/game.ts';
import { WEATHER, type WeatherKind } from '../../src/data/weather.ts';
import { Stage, Stock, type StageView } from '../../src/render/stage.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { TILE } from '../../src/world/grid.ts';
import { testSim } from '../helpers.ts';

const stock = new Stock();
const NOON = DAY.dawn + DAY.day / 2;
const NIGHT = DAY.dawn + DAY.day + DAY.dusk + 60 * TICKS;
const view: StageView = {
  settings: { ...defaultSettings(), shake: false },
  calm: true,
  leadX: 0,
  leadY: 0,
  quality: 0,
  plan: null,
  key: 'E',
  text: 1,
  menu: null,
  aim: null,
  fire: 0,
};

interface Sight {
  sky: WeatherKind;
  t: number;
  /** How far to the right of the player the walker stands, in pixels. */
  far: number;
  blend?: number;
  menu?: boolean;
}

function picture(q: Sight, there: boolean): Stage {
  const sim = testSim({ day: 5 });
  const { s } = sim;
  s.t = q.t;
  s.zombies.alive.fill(0);
  Object.assign(s.player, { x: 70 * TILE, y: 150 * TILE, px: 70 * TILE, py: 150 * TILE });
  const stage = new Stage(sim, stock);
  stage.resize(480, 120);
  if (there) {
    const a = -stage.cam.angle;
    const i = spawnZombie(sim, s.player.x + Math.cos(a) * q.far, s.player.y + Math.sin(a) * q.far, 'walker');
    s.zombies.angle[i] = 0;
  }
  Object.assign(s.sky, { now: 'clear', next: q.sky, blend: q.blend ?? 1, plan: [], flash: 0 });
  const menu = q.menu ? { x: s.player.x, y: s.player.y } : null;
  for (let k = 0; k < 3; k++) stage.draw({ ...view, menu }, 1, 0);
  return stage;
}

/** How much a walker stands out against the ground behind him, as a mean over his pixels. */
function contrast(q: Sight): number {
  const a = picture(q, false).out.px;
  const b = picture(q, true).out.px;
  let sum = 0;
  let n = 0;
  a.forEach((c, i) => {
    if (c === b[i]) return;
    n++;
    for (const s of [0, 8, 16]) sum += Math.abs(((c >> s) & 255) - ((b[i] >> s) & 255)) / 3;
  });
  return n === 0 ? 0 : sum / n;
}

describe('fog', () => {
  // The town is baked once; the first picture takes a while.
  beforeAll(() => void picture({ sky: 'clear', t: NOON, far: 40 }, true));

  it('hides from the player what is far away, by day and by night', () => {
    const edge = WEATHER.fog.sight * 240;
    for (const t of [NOON, NIGHT]) {
      const near = contrast({ sky: 'fog', t, far: 45 });
      expect(near).toBeGreaterThan(contrast({ sky: 'clear', t, far: 45 }) * 0.7);
      for (const far of [edge + 25, 200]) {
        const clear = contrast({ sky: 'clear', t, far });
        expect(contrast({ sky: 'fog', t, far }), `${far} px`).toBeLessThan(Math.min(near, clear) * 0.35);
      }
    }
  });

  it('comes slowly with the weather', () => {
    const at = (blend: number): number => contrast({ sky: 'fog', t: NOON, far: 180, blend });
    const [none, half, full] = [at(0), at(0.5), at(1)];
    expect(half).toBeLessThan(none * 0.95);
    expect(half).toBeGreaterThan(full * 1.5);
  });

  it('has billows at night, and is grey rather than blue', () => {
    const { px, w, h } = picture({ sky: 'fog', t: NIGHT, far: 0 }, false).out;
    const blocks: number[] = [];
    const sum = [0, 0, 0];
    // Only what lies so far to both sides that nothing but fog is left of it.
    for (let y = 0; y + 12 <= h; y += 12)
      for (let x = 0; x + 12 <= w; x += 12) {
        if (Math.abs(x + 6 - w / 2) < 180) continue;
        let light = 0;
        for (let k = 0; k < 144; k++) {
          const c = px[(y + ((k / 12) | 0)) * w + x + (k % 12)];
          [0, 8, 16].forEach((shift, i) => {
            sum[i] += (c >> shift) & 255;
            light += ((c >> shift) & 255) / 432;
          });
        }
        blocks.push(light);
      }
    blocks.sort((a, b) => a - b);
    expect(blocks[Math.floor(blocks.length * 0.9)] - blocks[Math.floor(blocks.length * 0.1)]).toBeGreaterThan(9);
    expect(sum[2] / (sum[0] + sum[1])).toBeLessThan(0.82);
  });

  it('takes nothing away in clear weather and next to nothing in snow or a storm', () => {
    for (const sky of ['storm', 'snow'] as const)
      expect(contrast({ sky, t: NOON, far: 100 })).toBeGreaterThan(
        contrast({ sky: 'clear', t: NOON, far: 100 }) * 0.6,
      );
  });

  it('leaves the picture behind the menu as it is', () => {
    const q: Sight = { sky: 'fog', t: NOON, far: 200, menu: true };
    expect(contrast(q)).toBeGreaterThan(contrast({ ...q, menu: false }) * 2);
  });
});
