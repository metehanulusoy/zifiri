import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../src/app/settings.ts';
import { DAY } from '../../src/data/game.ts';
import { Stage, Stock, type StageView } from '../../src/render/stage.ts';
import type { Prints } from '../../src/render/fx/prints.ts';
import { step } from '../../src/sim/index.ts';
import { idleInput } from '../../src/sim/input.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { fillGround } from '../../src/world/builder.ts';
import { Ground, TILE, type GroundId } from '../../src/world/grid.ts';
import { testSim, testWorld } from '../helpers.ts';

const stock = new Stock();
const Y = 150 * TILE;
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

/** Walks east for two seconds with so much snow on the ground. `also` may do something in every tick. */
function walk(
  snow: number,
  ground: GroundId,
  also: (sim: Sim, tick: number) => void = () => {},
): { stage: Stage; sim: Sim } {
  const world = testWorld();
  fillGround(world, 40, 130, 80, 40, ground);
  const sim = testSim({ day: 9 }, undefined, world);
  const { s } = sim;
  sim.debug.god = true;
  s.t = DAY.dawn + 100;
  s.sky.plan = [];
  s.sky.now = s.sky.next = snow > 0 ? 'snow' : 'clear';
  Object.assign(s.player, { x: 70 * TILE, y: Y, px: 70 * TILE, py: Y });
  const stage = new Stage(sim, stock);
  stage.resize(320, 180);
  Reflect.set(stage.sky, 'snow', snow);
  for (let k = 0; k < 120; k++) {
    sim.input = { ...idleInput(), mx: 1, my: 0 };
    step(sim);
    also(sim, k);
    stage.draw(view, 1, 1 / 60);
    sim.bus.clear();
  }
  return { stage, sim };
}

const printsOf = (stage: Stage): Prints => Reflect.get(stage, 'prints') as Prints;

/** World places of all pixels that prints have changed, seen from one side; and whether each got darker. */
function pressed(stage: Stage, turn: number): { x: number; y: number; darker: boolean }[] {
  stage.look(turn);
  stage.draw(view, 1, 0);
  const with_ = stage.out.px.slice();
  const prints = printsOf(stage);
  const { count } = prints;
  prints.count = 0;
  stage.draw(view, 1, 0);
  prints.count = count;
  const out: { x: number; y: number; darker: boolean }[] = [];
  const { w, px } = stage.out;
  px.forEach((c, i) => {
    if (c === with_[i]) return;
    const { x, y } = stage.cam.toWorld((i % w) + 0.5, Math.floor(i / w) + 0.5);
    out.push({ x, y, darker: (with_[i] & 255) < (c & 255) });
  });
  return out;
}

describe('prints in the snow', () => {
  it('follow the player on every ground and look the same from every side', () => {
    for (const ground of [Ground.Asphalt, Ground.Grass, Ground.Sidewalk]) {
      const { stage, sim } = walk(214, ground);
      const from = 70 * TILE;
      const to = sim.s.player.x;
      expect(to - from).toBeGreaterThan(100);
      for (const turn of [0, 3]) {
        const marks = pressed(stage, turn);
        expect(marks.length, `ground ${ground}, side ${turn}`).toBeGreaterThan(20);
        for (const m of marks) {
          expect(m.darker).toBe(true);
          expect(Math.abs(m.y - Y)).toBeLessThan(5);
          expect(m.x).toBeGreaterThan(from - 2);
          expect(m.x).toBeLessThan(to + 5);
        }
        // Left and right in turn, all the way along.
        expect(marks.some(m => m.y < Y - 1) && marks.some(m => m.y > Y + 1)).toBe(true);
        for (let x = from + 20; x < to - 20; x += 20) expect(marks.some(m => Math.abs(m.x - x) < 10)).toBe(true);
      }
    }
  });

  it('come from the dead as well', () => {
    const x = 78 * TILE;
    let zombie = -1;
    const lead = (sim: Sim, k: number): void => {
      const { zombies: z } = sim.s;
      if (k === 0) zombie = spawnZombie(sim, x, Y + 80, 'walker');
      z.x[zombie] = x;
      z.y[zombie] = Y + 80 - k * 0.4;
    };
    const { stage } = walk(214, Ground.Asphalt, lead);
    const marks = pressed(stage, 0).filter(m => m.y > Y + 12);
    expect(marks.length).toBeGreaterThan(10);
    for (const m of marks) expect(Math.abs(m.x - x)).toBeLessThan(6);
  });

  it('need snow, and vanish with it', () => {
    expect(printsOf(walk(0, Ground.Asphalt).stage).count).toBe(0);
    const { stage, sim } = walk(214, Ground.Asphalt);
    expect(printsOf(stage).count).toBeGreaterThan(0);
    sim.s.sky.now = sim.s.sky.next = 'clear';
    Reflect.set(stage.sky, 'snow', 0);
    stage.draw(view, 1, 1 / 60);
    stage.draw(view, 1, 1 / 60);
    expect(printsOf(stage).count).toBe(0);
  });

  it('are not left under a roof', () => {
    const { stage } = walk(214, Ground.Asphalt, ({ world }, k) => {
      if (k > 0) return;
      for (let y = 145; y < 155; y++) for (let x = 60; x < 90; x++) world.building[y * 256 + x] = 1;
    });
    expect(printsOf(stage).count).toBe(0);
  });
});
