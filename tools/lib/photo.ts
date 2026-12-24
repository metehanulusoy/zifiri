import type { Hud } from '../../src/render/hud/hud.ts';
import type { Stage } from '../../src/render/stage.ts';
import { savePng } from './png.ts';

/** Puts the three layers of the screen on top of each other, as the page does. */
export function flatten(stage: Stage, hud: Hud | null): Uint32Array {
  const { out, hero } = stage;
  const px = out.px.slice();
  const over = (src: Uint32Array, w: number, h: number, x0: number, y0: number): void => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const c = src[y * w + x];
        const a = c >>> 24;
        const ax = x0 + x;
        const ay = y0 + y;
        if (a === 0 || ax < 0 || ay < 0 || ax >= out.w || ay >= out.h) continue;
        const o = ay * out.w + ax;
        if (a === 255) px[o] = c;
        else {
          let v = 0xff000000;
          for (let s = 0; s < 24; s += 8) {
            const u = (px[o] >>> s) & 255;
            v |= Math.round(u + (((c >>> s) & 255) - u) * (a / 255)) << s;
          }
          px[o] = v >>> 0;
        }
      }
  };
  if (hero.shown) over(hero.px, hero.w, hero.h, Math.round(hero.x), Math.round(hero.y));
  if (hud) over(hud.s.px, hud.s.w, hud.s.h, 0, 0);
  return px;
}

export function photo(path: string, stage: Stage, hud: Hud | null, scale = 4): void {
  savePng(path, flatten(stage, hud), stage.out.w, stage.out.h, scale);
}
