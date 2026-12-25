import type { GameState } from '../sim/state.ts';
import { isFinal, isNight, isRed } from '../sim/time.ts';
import { BAYER } from './composite.ts';
import type { Surface } from './font.ts';
import type { Vignette } from './fx/weather.ts';
import { blend, paint } from './hud/ink.ts';

const NIGHT = paint(0x0e0c18);

/** Darkness, blood and tiredness creep in from the borders. Nothing here ever blinks. */
export function closeIn(out: Surface, rim: Vignette, s: GameState): void {
  const { player: p } = s;
  const { px, w, h } = out;
  if (isNight(s) && (isRed(s.day) || isFinal(s))) rim.draw(px, w, h, 0.55, isRed(s.day) ? 46 : 12, 6, 14);
  if (p.mode === 'dead') rim.draw(px, w, h, 1, 10, 6, 12);
  else if (p.mode === 'sleep') rim.draw(px, w, h, 1, 12, 11, 22);
  else if (p.hp < 35) rim.draw(px, w, h, 0.35 + (35 - p.hp) / 55, 96, 14, 18);
  else if (p.sleep <= 0) rim.draw(px, w, h, 0.95, 8, 7, 14);
  else if (p.dark > 20) rim.draw(px, w, h, Math.min(0.8, (p.dark - 20) / 12), 6, 6, 16);
}

/** Darkens the side of the title picture where the words stand. */
export function curtain({ px, w, h }: Surface): void {
  const lying = w > h;
  const reach = lying ? w * 0.52 : h * 0.8;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const far = lying ? x / reach : 0.35 + (y / reach) ** 2 * 0.65;
      if (far >= 1) continue;
      // Four steps of darkness, mixed by the same pattern as every other shade.
      const k = (1 - far) * 5.5 + BAYER[((y & 3) << 2) | (x & 3)] / 16;
      if (k >= 1) px[i] = blend(px[i], NIGHT, Math.min(4, k | 0) * 38);
    }
}

/** Mixes the picture before a turn of the camera into the one after it, pixel by pixel. */
export function dissolve({ px, w, h }: Surface, before: Uint32Array, fade: number): void {
  const k = fade * 16;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) if (BAYER[((y & 3) << 2) | (x & 3)] < k) px[i] = before[i];
}
