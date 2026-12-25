import { describe, expect, it } from 'vitest';
import { Camera } from '../../src/render/camera.ts';
import type { Surface } from '../../src/render/font.ts';
import { threshold } from '../../src/render/threshold.ts';
import { MAP, TILE } from '../../src/world/grid.ts';
import { HOUSE, testSim } from '../helpers.ts';

/** The pixels that are drawn while something is in reach, as places in the world on the ground. */
function drawn(kind: string, key: number, turn = 0): [number, number][] {
  const sim = testSim();
  const { player: p } = sim.s;
  Object.assign(p, { x: (HOUSE.x + 3.5) * TILE, y: (HOUSE.y + HOUSE.l) * TILE + 12 });
  p.focus = { kind, id: key, x: 0, y: 0, label: 'act.open', arg: '', hold: 0 };
  const cam = new Camera();
  Object.assign(cam, { w: 320, h: 180 });
  cam.setTurn(turn);
  cam.follow(p.x, p.y, 0, 0, 1, true);
  const out: Surface = { w: 320, h: 180, px: new Uint32Array(320 * 180) };
  threshold(sim, cam, out);
  const [cx, cy] = [cam.sx(p.x, p.y), cam.sy(p.x, p.y, 0)];
  return [...out.px.entries()].filter(([, v]) => v !== 0).map(([i]) => [(i % 320) - cx, Math.floor(i / 320) - cy]);
}

const DOOR = (HOUSE.y + HOUSE.l) * MAP + HOUSE.x + 3;

describe('the frame of a door in reach', () => {
  it('stands round the door and nowhere else, from every side of the camera', () => {
    for (let turn = 0; turn < 8; turn++) {
      const dots = drawn('door', DOOR, turn);
      expect(dots.length, `${turn}`).toBeGreaterThan(60);
      // The door is a step away from him, one tile wide and a little higher than he is.
      for (const [x, y] of dots) {
        expect(Math.abs(x), `${turn}`).toBeLessThan(26);
        expect(Math.abs(y), `${turn}`).toBeLessThan(44);
      }
    }
  });

  it('is drawn for ways only, not for a chest that is searched', () => {
    expect(drawn('search', 3)).toEqual([]);
    expect(drawn('climb', DOOR).length).toBeGreaterThan(60);
  });
});
