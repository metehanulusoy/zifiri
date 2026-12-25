import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSettings } from '../../src/app/settings.ts';
import { TURNS } from '../../src/render/camera.ts';
import { BAYER } from '../../src/render/composite.ts';
import { Frame } from '../../src/render/frame.ts';
import { Decals, Stain } from '../../src/render/fx/decals.ts';
import { Scenery } from '../../src/render/scenery.ts';
import { Stage, Stock, type StageView } from '../../src/render/stage.ts';
import { addProp } from '../../src/world/builder.ts';
import { Edge, MAP, TILE } from '../../src/world/grid.ts';
import { HOUSE, testSim, testWorld } from '../helpers.ts';

const stock = new Stock();
const W = 200;
const H = 160;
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

/** Corner of a picture of the test house seen from one side. */
function corner(turn: number): [number, number] {
  const a = ((-35 + 45 * turn) * Math.PI) / 180;
  const x = (HOUSE.x + HOUSE.w / 2) * TILE;
  const y = (HOUSE.y + HOUSE.l) * TILE;
  const u = x * Math.cos(a) - y * Math.sin(a) - W / 2;
  const v = (x * Math.sin(a) + y * Math.cos(a)) * 0.72 - H / 2;
  return [Math.floor(u), Math.floor(v)];
}

function pictureOf(scenery: Scenery, turn: number): { px: Uint32Array; z: Uint8Array; built: number } {
  const f = new Frame();
  f.resize(W, H);
  const [u, v] = corner(turn);
  scenery.setTurn(turn);
  const built = scenery.draw(f, u, v, 99);
  scenery.drawUpper(f, u, v, new Uint8Array(256), BAYER);
  return { px: f.C, z: f.Z, built };
}

afterEach(() => void vi.restoreAllMocks());

describe('chunks that are prepared', () => {
  it('look the same as chunks that are drawn in one go, whatever happens in the meantime', () => {
    // Every look at the clock takes a second, so each call does a single piece of work.
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 1000));
    const world = testWorld();
    const decals = new Decals();
    const slow = new Scenery(world, decals);
    const x = (HOUSE.x + 3) * TILE;
    const y = (HOUSE.y + HOUSE.l + 2) * TILE;
    for (const turn of [0, 1, 5]) {
      const [u, v] = corner(turn);
      let calls = 0;
      while (!slow.prepare(turn, u, v, W, H, 1)) {
        // Blood falls and a door opens while the house is half finished.
        if (++calls % 5 === 0) decals.blot(x + calls, y, 4, Stain.Blood, 8);
        if (calls === 40) {
          world.edgeN[(HOUSE.y + HOUSE.l) * MAP + HOUSE.x + 3] = turn === 1 ? Edge.Door : Edge.DoorOpen;
          slow.touch(x, y);
        }
      }
      expect(calls).toBeGreaterThan(60);
      const a = pictureOf(slow, turn);
      const b = pictureOf(new Scenery(world, Object.assign(new Decals(), { tiles: decals.tiles })), turn);
      expect(b.built).toBeGreaterThan(3);
      expect(a.px).toEqual(b.px);
      expect(a.z).toEqual(b.z);
    }
  });

  it('keep the shadow of a tree on the ground when the same tree has been seen on a rock before', () => {
    const near = (HOUSE.x + 3) * TILE;
    const south = (HOUSE.y + HOUSE.l + 3) * TILE;
    const world = testWorld();
    addProp(world, 'pine', near, south);
    const alone = pictureOf(new Scenery(world), 0);
    // The same kind of tree, high up and out of the picture.
    addProp(world, 'pine', near + 400, south, 0, 0, 30);
    const scenery = new Scenery(world);
    const f = new Frame();
    f.resize(W, H);
    const [u, v] = corner(0);
    scenery.draw(f, u + 330, v - 170, 99);
    expect(pictureOf(scenery, 0).px).toEqual(alone.px);
  });
});

describe('a turn of the camera', () => {
  function stand(): { stage: Stage; draw: (seconds: number) => void } {
    const stage = new Stage(testSim(), stock);
    stage.resize(160, 120);
    return {
      stage,
      draw: seconds => {
        for (let k = 0; k < Math.round(seconds * 60); k++) stage.draw(view, 1, 1 / 60);
      },
    };
  }

  it('needs no time when the camera has stood still for a moment', () => {
    const { stage, draw } = stand();
    draw(1);
    // As slow as a phone: one or two pieces of work in every picture.
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 1.5));
    draw(8);
    const drawn = vi.spyOn(stage.scenery, 'draw');
    for (const [by, turn] of [
      [1, 1],
      [-1, 0],
      [-1, TURNS - 1],
    ]) {
      stage.turn(by);
      draw(1 / 60);
      expect(stage.cam.turn).toBe(turn);
      expect(drawn.mock.results.at(-1)?.value).toBe(0);
    }
  });

  it('keeps the old picture until the new one is there, but not for ever', () => {
    const { stage, draw } = stand();
    // Nothing gets ready in time.
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (now += 1e6));
    draw(1 / 60);
    stage.turn(1);
    draw(0.7);
    expect(stage.cam.turn).toBe(0);
    draw(0.2);
    expect(stage.cam.turn).toBe(1);
  });
});
