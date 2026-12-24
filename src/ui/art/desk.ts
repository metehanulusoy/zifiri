import { hash2f } from '../../core/rng.ts';
import { screw } from './materials.ts';
import { cloud, ink, tones } from './paint.ts';
import type { Painter } from './panel.ts';

/** Control desk of a machine room: hammered blue paint, rubbed bare along the edges where hands rest. */
export const desk: Painter = (p, w, h) => {
  p.tone(0, 0, w, h, tones('navy', 0.8, 0.98), (x, y) => {
    const dent = cloud(x / 2.6, y / 2.6, 171);
    return 0.12 + dent * 0.42 + cloud(x / 40, y / 34, 172) * 0.3;
  });
  p.rect(0, 0, w, 2, ink('navy', 1.5));
  p.rect(0, 0, 2, h, ink('navy', 1.3));
  p.rect(0, h - 2, w, 2, ink('navy', 0.55));
  p.rect(w - 2, 0, 2, h, ink('navy', 0.6));
  for (let x = 6; x < w - 6; x++) {
    const n = cloud(x / 9, 5, 173);
    if (n > 0.62) p.dot(x, 1, ink('ash'));
    if (n > 0.74) p.dot(x, 2, ink('steel'));
  }
  p.steps(0, 0, w, h, 2);
  p.frame(0, 0, w, h, ink('ink'));
  for (const [x, y] of [
    [1, 1],
    [w - 2, 1],
    [1, h - 2],
    [w - 2, h - 2],
  ])
    p.dot(x, y, ink('ink'));
  p.steps(0, 0, w, h, 1);
  const turn = (k: number): number => Math.floor(hash2f(k, 3, 174) * 2);
  screw(p, 7, 7, turn(1));
  screw(p, w - 8, 7, turn(2));
  screw(p, 7, h - 8, turn(3));
  screw(p, w - 8, h - 8, turn(4));
};
