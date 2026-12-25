import { describe, expect, it } from 'vitest';
import { Backdrop } from '../../src/app/backdrop.ts';
import { Camera } from '../../src/render/camera.ts';
import { TILE } from '../../src/world/grid.ts';

/** Where a place lands on a picture of this size, in shares of it. */
function shown(w: number, h: number, at = { x: 2100, y: 2140 }, low = false, { x, y } = at): [number, number] {
  const cam = new Camera();
  // The last two are what a game on a phone leaves behind.
  Object.assign(cam, { w, h, offX: -17, offY: -16 });
  cam.beside(at.x, at.y, 1 / 60, low);
  return [cam.sx(x, y) / w, cam.sy(x, y) / h];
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

  it('has its camp fire below the signs on a phone lying down', () => {
    const picture = new Backdrop();
    const st = picture.sim.s.structures.find(q => q?.kind === 'campfire')!;
    const fire = { x: st.x * TILE + 8, y: st.y * TILE + 8 };
    const at = picture.frame(0, true);
    // Pictures of 568 x 320, 667 x 375, 844 x 390 and 932 x 430.
    for (const [w, h] of [
      [569, 321],
      [446, 251],
      [564, 261],
      [623, 288],
    ]) {
      const [x, y] = shown(w, h, at, true, fire);
      // Below the last sign, with the flames some fourteen pixels above the ground.
      expect(y * h - 14, `${w}x${h}`).toBeGreaterThan(h * 0.65);
      expect(y, `${w}x${h}`).toBeLessThan(0.88);
      expect(x, `${w}x${h}`).toBeGreaterThan(0.78);
      expect(x, `${w}x${h}`).toBeLessThan(0.92);
    }
  });
});
