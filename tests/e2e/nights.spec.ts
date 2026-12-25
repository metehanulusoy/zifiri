import { expect, test } from '@playwright/test';
import { ZFlag } from '../../src/sim/pool.ts';
import { running, watch } from './play.ts';

test('every night opens on its own from the address', async ({ page, baseURL }) => {
  const w = watch(page, baseURL!);
  for (let day = 1; day <= 10; day++) {
    await page.goto(`./?seed=1234&day=${day}&hour=22&debug=1`);
    await running(page);
    // Somebody of the horde is on his way, and the base has what the plan of that night takes for granted.
    await page.waitForFunction(flag => {
      const { zombies: z } = window.zifiri!.sim!.s;
      return z.alive.some((on, i) => on !== 0 && (z.flags[i] & flag) !== 0);
    }, ZFlag.Wave);
    const night = await page.evaluate(() => {
      const { s } = window.zifiri!.sim!;
      return {
        day: s.day,
        waves: s.night.waves.length,
        lamps: s.structures.filter(q => q?.kind === 'projector').length,
        walls: s.structures.filter(q => q && /barricade|reinforced|steelWall/.test(q.kind)).length,
      };
    });
    expect(night.day).toBe(day);
    expect(night.waves, `waves of night ${day}`).toBe(day % 3 === 0 || day === 10 ? 7 : 5);
    expect(night.lamps, `floodlights in night ${day}`).toBeGreaterThan(0);
    expect(night.walls, `walls in night ${day}`).toBeGreaterThan(0);
    expect(w.errors, `errors in night ${day}`).toEqual([]);
  }
});
