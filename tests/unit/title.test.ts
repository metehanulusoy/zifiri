import { describe, expect, it } from 'vitest';
import { Backdrop } from '../../src/app/backdrop.ts';
import { Camera } from '../../src/render/camera.ts';

/** Where a place lands on a picture of this size, in shares of it. */
function shown(w: number, h: number): [number, number] {
  const cam = new Camera();
  Object.assign(cam, { w, h });
  cam.beside(2100, 2140, 1 / 60);
  return [cam.sx(2100, 2140) / w, cam.sy(2100, 2140) / h];
}

describe('title picture', () => {
  it('has floodlights that shine like those of the game', () => {
    const lamps = new Backdrop().sim.s.structures.filter(q => q?.kind === 'projector');
    expect(lamps).toHaveLength(2);
    // It is a share. With more, the light washes out everything near the lamp.
    for (const lamp of lamps) expect(lamp?.fuel).toBeLessThanOrEqual(1);
  });

  it('shows the yard where no words stand', () => {
    for (const [w, h] of [
      [427, 240],
      [480, 270],
      [342, 256],
    ]) {
      const [x, y] = shown(w, h);
      expect(x * w).toBeGreaterThan(280);
      expect(x).toBeLessThan(0.9);
      expect(Math.abs(y - 0.5)).toBeLessThan(0.05);
    }
    const [between] = shown(634, 293);
    expect(between).toBeGreaterThan(0.48);
    expect(between).toBeLessThan(0.58);
    for (const [w, h] of [
      [293, 634],
      [270, 480],
      [257, 342],
    ]) {
      const [x, y] = shown(w, h);
      expect(Math.abs(x - 0.5)).toBeLessThan(0.01);
      expect(y).toBeGreaterThan(0.8);
      expect(y).toBeLessThan(0.9);
    }
  });
});
