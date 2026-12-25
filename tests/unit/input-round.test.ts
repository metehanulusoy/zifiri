import { afterEach, describe, expect, it } from 'vitest';
import { setLang } from '../../src/i18n/index.ts';
import { watchGame } from '../../src/input/index.ts';
import { touchLayout } from '../../src/input/layout.ts';
import { plateName } from '../../src/input/names.ts';
import { newScene, readScene } from '../../src/input/scene.ts';
import { textWidth } from '../../src/render/font.ts';
import { Btn } from '../../src/sim/input.ts';
import { testSim } from '../helpers.ts';
import { Desk, edges, PHONE } from './input-kit.ts';

afterEach(() => setLang('tr'));

describe('the round buttons', () => {
  /** Does a touch this far from the middle of the roll button, in this direction, roll? */
  const rolls = (way: number, angle: number): boolean => {
    const desk = new Desk({}, { shape: PHONE, fingers: true });
    watchGame(testSim(), false);
    const { roll } = touchLayout(PHONE, 1, false).spots;
    const x = roll.x + roll.w / 2 + Math.cos(angle) * way;
    const y = roll.y + roll.h / 2 + Math.sin(angle) * way;
    desk.finger('down', 1, x, y);
    desk.finger('up', 1, x, y);
    return edges(desk.steps(6), Btn.Roll) > 0;
  };

  it('answer on their circle and a small rim, not in the corners of the box round it', () => {
    const r = touchLayout(PHONE, 1, false).spots.roll.w / 2;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      expect(rolls(r + 3, a), `${a.toFixed(2)} on the rim`).toBe(true);
      // Straight up lies the picture, to the left the next button; neither of them rolls.
      expect(rolls(r + 7, a), `${a.toFixed(2)} beside it`).toBe(false);
    }
  });

  it('let the thumb that does not walk turn the camera, lying down', () => {
    const shape = { ...PHONE, w: PHONE.h, h: PHONE.w };
    const { camera } = touchLayout(shape, 1, false).spots;
    expect(camera.x).toBeGreaterThan(shape.w / 2);
  });

  it('say on the first day what they are called, in a word that fits below them', () => {
    const sim = testSim();
    const scene = newScene();
    readScene(sim, false, scene);
    expect(scene.first).toBe(true);
    sim.s.day = 2;
    readScene(sim, false, scene);
    expect(scene.first).toBe(false);
    for (const lang of ['tr', 'en'] as const) {
      setLang(lang);
      const words = [
        plateName('roll', 'roll', scene),
        plateName('weapon', 'reload', scene),
        plateName('weapon', 'alt', scene),
        plateName('weapon', 'fire', scene),
        plateName('crouch', 'crouch', scene),
        plateName('light', 'light', scene),
        plateName('camera', null, scene),
      ];
      expect(new Set(words).size).toBe(words.length);
      for (const word of words) expect(textWidth(word), word).toBeLessThanOrEqual(44);
    }
  });
});
