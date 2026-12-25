import { expect, test } from '@playwright/test';
import { crowd } from '../../tools/lib/crowd.ts';

/**
 * In milliseconds this would measure the computer: tools/perf.ts and tools/budget.ts are for that. Here a picture is
 * compared with a fixed piece of work that is done beside it. It usually takes two to four times as long as that and
 * a step of the rules a quarter, on a slow processor just as on a fast one. Beyond these limits something is broken.
 */
const MOST = { picture: 9, step: 2 } as const;

test('draws a night full of the dead without falling behind', async ({ page, baseURL, hasTouch }) => {
  const l = await crowd(page, baseURL!, hasTouch ? 120 : 300, 4);
  expect(l.shown, 'zombies in the picture').toBeGreaterThan(80);
  expect(l.fps, 'pictures a second').toBeGreaterThan(1);
  expect(l.picture / l.yard, `a picture takes ${l.picture.toFixed(1)} ms`).toBeLessThan(MOST.picture);
  expect(l.step / l.yard, `a step takes ${l.step.toFixed(1)} ms`).toBeLessThan(MOST.step);
});
