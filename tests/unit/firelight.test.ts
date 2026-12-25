import { describe, expect, it } from 'vitest';
import { DAY, TICKS } from '../../src/data/game.ts';
import { FIRELIGHT, LIGHTS } from '../../src/data/player.ts';
import { LIGHT_RULE } from '../../src/data/zombies.ts';
import { Camera } from '../../src/render/camera.ts';
import { LightMap, ruleFall } from '../../src/render/lightmap.ts';
import { Lights } from '../../src/render/lights.ts';
import { lampLight } from '../../src/sim/light.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { TILE } from '../../src/world/grid.ts';
import { place, testSim } from '../helpers.ts';

const TX = 40;
const TY = 150;
const X = TX * TILE + 8;
const Y = TY * TILE + 8;

/** How bright red, green and blue light look together. */
const seen = (r: number, g: number, b: number): number => 0.299 * r + 0.587 * g + 0.114 * b;

/** Brightness of the light on the ground in the middle between the lamps, 0..255, as the picture shows it. */
function shown(set: (sim: Sim) => void): { picture: number; rule: number } {
  const sim = testSim();
  sim.s.t = DAY.dawn + DAY.day + DAY.dusk + 60 * TICKS;
  // The dark around the player is a little brighter for the eye, so he stands somewhere else.
  Object.assign(sim.s.player, { x: X + 1500, y: Y });
  set(sim);
  const cam = new Camera();
  cam.follow(X, Y, 0, 0, 0, true);
  const lm = new LightMap();
  lm.begin(cam.u0, cam.v0, cam.w, cam.h, cam.angle);
  new Lights().build(lm, cam, sim, 0, 0, 0, true, []);
  const col = Math.floor((cam.sx(X, Y) + cam.u0) / lm.cell) - lm.cellU;
  const row = Math.floor((cam.sy(X, Y) + cam.v0) / lm.cell) - lm.cellV;
  const at = row * lm.cols + col;
  return { picture: seen(lm.R[at], lm.G[at], lm.B[at]), rule: lampLight(sim, X, Y) };
}

const torch = (sim: Sim, dx: number, dy: number): void =>
  void place(sim, 'torchStand', TX + dx, TY + dy, 0, { fuel: 300 });
const fire = (sim: Sim, dx: number, dy: number): void =>
  void place(sim, 'campfire', TX + dx, TY + dy, 0, { fuel: 40 });

describe('light of fires in the picture', () => {
  const one = shown(sim => torch(sim, -2, 0)).picture;

  it('does not add up, however many of them burn', () => {
    const two = shown(sim => [-2, 2].forEach(dx => torch(sim, dx, 0)));
    expect(two.rule).toBeCloseTo(FIRELIGHT.most, 5);
    expect(two.picture).toBeLessThanOrEqual(one + 1);
    const many = shown(sim => {
      for (const d of [-2, 2]) {
        torch(sim, d, 0);
        fire(sim, 0, d);
      }
    });
    const alone = shown(sim => fire(sim, 0, 2)).picture;
    expect(many.picture).toBeLessThanOrEqual(Math.max(one, alone) + 1);
  });

  it('stays darker than any light in which the dead slow down', () => {
    const edge = ruleFall(LIGHTS.projector.peak);
    const q = (1 - LIGHT_RULE.bright) / 0.85;
    const [r, g, b] = LIGHTS.projector.color;
    const floodlight = seen(r, g, b) * edge[Math.floor(q * (edge.length - 1)) - 1];
    const fires = shown(sim => [-1, 1].forEach(dx => torch(sim, dx, 0)));
    expect(fires.rule).toBeLessThan(LIGHT_RULE.bright);
    expect(fires.picture).toBeLessThan(floodlight);
  });

  it('still adds to the light of a lamp, whichever was built first', () => {
    const lamp = (sim: Sim): void =>
      void place(sim, 'projector', TX, TY - 11, 0, { powered: true, angle: Math.PI / 2 });
    const bare = shown(lamp).picture;
    const before = shown(sim => {
      torch(sim, -3, 0);
      lamp(sim);
    }).picture;
    const after = shown(sim => {
      lamp(sim);
      torch(sim, -3, 0);
    }).picture;
    expect(before).toBeGreaterThan(bare);
    expect(after).toBe(before);
  });
});
