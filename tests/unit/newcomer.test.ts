import { beforeAll, describe, expect, it } from 'vitest';
import { defaultSettings } from '../../src/app/settings.ts';
import { TICKS } from '../../src/data/game.ts';
import { handy } from '../../src/render/actors/things.ts';
import { INK } from '../../src/render/hud/ink.ts';
import { Stage, Stock, type StageView } from '../../src/render/stage.ts';
import { createState, openSim } from '../../src/sim/create.ts';
import { SYSTEMS } from '../../src/sim/index.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { MAP, TILE } from '../../src/world/grid.ts';
import { generateTown } from '../../src/world/town.ts';

const stock = new Stock();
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
const town = generateTown(1234);

/** The first view of a new game. */
function start(day = 1): { sim: Sim; stage: Stage } {
  const sim = openSim(createState({ seed: 1234, mode: 'story', difficulty: 'normal', day }), town, SYSTEMS, true);
  sim.s.zombies.alive.fill(0);
  const stage = new Stage(sim, stock);
  stage.resize(480, 270);
  return { sim, stage };
}

/** Golden pixels just over the head of the player. */
function gold({ sim, stage }: ReturnType<typeof start>): number {
  for (let k = 0; k < 12; k++) stage.draw(view, 1, 1 / 30);
  const { player: p } = sim.s;
  const { cam, out } = stage;
  const [x, y] = [Math.round(cam.sx(p.x, p.y)), Math.round(cam.sy(p.x, p.y, 27))];
  let n = 0;
  for (let j = y - 18; j < y + 1; j++)
    for (let i = x - 14; i < x + 14; i++) if (out.px[j * out.w + i] === INK.gold) n++;
  return n;
}

describe('the first seconds of a new game', () => {
  beforeAll(() => {
    gold(start());
  });

  it('tell the newcomer which figure is his, and only him', () => {
    const q = start();
    expect(gold(q)).toBeGreaterThan(30);
    q.sim.s.tick = 9 * TICKS;
    expect(gold(q)).toBe(0);
    expect(gold(start(2))).toBe(0);
  });

  it('show the chest behind the bunk bed, but no words keep clear of it', () => {
    const { sim, stage } = start();
    gold({ sim, stage });
    expect(stage.behind.shown).toBe(1);
    expect(stage.behind.bodies).toEqual([]);
  });

  it('keep it a secret from whoever stands behind the wall of the house', () => {
    const { sim } = start();
    const { player: p, structures } = sim.s;
    const chest = structures.find(st => st?.kind === 'chest')!;
    const [x, y] = [chest.x * TILE + 8, chest.y * TILE + 8];
    expect(handy(sim, x, y)).toBe(true);
    // Straight out of the house from there, as near as he can get.
    const { building } = sim.world;
    const side = [1, -1].map(d => {
      let k = chest.x;
      while (building[chest.y * MAP + k] !== 0) k += d;
      return k;
    });
    const out = side.sort((a, b) => Math.abs(a - chest.x) - Math.abs(b - chest.x))[0];
    Object.assign(p, { x: out * TILE + 8, y });
    expect(Math.abs(p.x - x)).toBeLessThan(64);
    expect(handy(sim, x, y)).toBe(false);
  });
});
