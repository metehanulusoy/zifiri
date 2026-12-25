import type { Page } from '@playwright/test';
import type { Game } from '../../src/app/app.ts';

/** Milliseconds. Safari's clock only knows whole ones and a busy computer stumbles, so it is the median of means of ten. */
export interface Load {
  /** Zombies on the stage, and those of them in the picture. */
  alive: number;
  shown: number;
  /** Everything the game does for one picture, and what nineteen of twenty stay below. */
  picture: number;
  slow: number;
  /** One step of the rules. */
  step: number;
  /** The same small piece of work on every engine and computer, done once beside each picture. */
  yard: number;
  /** Pictures a second. */
  fps: number;
}

type Open = Window & { zifiri?: Game };

/** Opens a night of rain with floodlights, lets `n` of the dead into it, and times what the game does. */
export async function crowd(page: Page, home: string, n: number, seconds: number): Promise<Load> {
  await page.goto(`${home}?seed=1234&day=7&hour=21&debug=1`);
  await page.waitForFunction(() => ((window as Open).zifiri?.stats.frames ?? 0) > 60);
  return page.evaluate(
    async ({ n, seconds }) => {
      const game = (window as Open).zifiri!;
      const { player, zombies: z } = game.sim!.s;
      const wait = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms));
      game.settings.quality = 'high';
      // A skill card would stop the game before the crowd is there.
      Object.assign(player, { xp: -1e6, picks: 0, offer: [] });
      game.ui.closeAll();
      game.send({ type: 'debug', what: 'crowd', n });
      await wait(1500);

      const from = new Uint32Array(130_000).map((_, i) => i * 40503);
      const to = new Uint32Array(from.length);
      const measure = (): void => {
        for (let k = 1; k < 17; k++)
          for (let i = 0; i < from.length; i++) {
            const c = from[i];
            to[i] = (((c & 0xff) * k) >> 4) | (((((c >> 8) & 0xff) * k) >> 4) << 8) | 0xff000000;
          }
      };
      const time = (work: () => void, list: number[]): void => {
        const start = performance.now();
        work();
        list.push(performance.now() - start);
      };
      const pictures: number[] = [];
      const steps: number[] = [];
      const yards: number[] = [];
      const hooks = game['loop']['hooks'];
      const { step, draw } = hooks;
      hooks.step = () => time(step, steps);
      hooks.draw = (alpha, ms) => {
        time(() => draw(alpha, ms), pictures);
        time(measure, yards);
      };
      const start = performance.now();
      await wait(seconds * 1000);
      const fps = (pictures.length / (performance.now() - start)) * 1000;
      Object.assign(hooks, { step, draw });

      const sorted = (list: number[]): number[] => [...list].sort((a, b) => a - b);
      const usual = (list: number[]): number => {
        const tens = Array.from({ length: Math.floor(list.length / 10) }, (_, i) =>
          list.slice(i * 10, i * 10 + 10),
        );
        return sorted(tens.map(ten => ten.reduce((sum, v) => sum + v, 0) / 10))[tens.length >> 1];
      };
      const { cam } = game.screen.stage!;
      const alive = Array.from({ length: z.n }, (_, i) => i).filter(i => z.alive[i] === 1);
      return {
        alive: alive.length,
        shown: alive.filter(i => cam.sees(z.x[i], z.y[i])).length,
        picture: usual(pictures),
        slow: sorted(pictures)[Math.floor(pictures.length * 0.95)],
        step: usual(steps),
        yard: usual(yards),
        fps,
      };
    },
    { n, seconds },
  );
}
