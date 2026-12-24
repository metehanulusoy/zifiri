import { BASE } from '../data/palette.ts';
import type { GameState } from '../sim/state.ts';
import { TILT } from './bake.ts';
import type { Camera } from './camera.ts';
import { FLAG, hex } from './color.ts';
import { BAYER } from './composite.ts';
import type { Frame } from './frame.ts';

const FLAT = (FLAG.GROUND << 24) >>> 0;
const ACID = hex(BASE.acid);
const DEEP = hex(BASE.olive);
const ASHES = hex(BASE.soot);
/** Glowing ground under a fire; no lamp is needed to see it. */
const EMBERS = [BASE.ember, BASE.orange].map(c => (hex(c) | (FLAG.GLOW << 24)) >>> 0);

/** Puddles of acid and burning ground, painted onto the floor of the frame before anything stands on it. */
export function pools(f: Frame, cam: Camera, s: GameState, time: number): void {
  for (const q of s.patches) {
    if (q.kind !== 'acid' && q.kind !== 'fire') continue;
    if (!cam.sees(q.x, q.y, 60, 20)) continue;
    const r = q.radius * Math.min(1, 0.4 + (q.total - q.t) * 3) * Math.min(1, 0.3 + q.t);
    const cx = Math.floor(cam.sx(q.x, q.y));
    const cy = Math.floor(cam.sy(q.x, q.y));
    const ry = Math.ceil(r * TILT);
    for (let j = -ry; j <= ry; j++)
      for (let i = -Math.ceil(r); i <= r; i++) {
        const x = cx + i;
        const y = cy + j;
        if (x < 0 || y < 0 || x >= f.w || y >= f.h) continue;
        const d = Math.sqrt(i * i + (j / TILT) * (j / TILT)) / r;
        if (d > 1) continue;
        const o = f.origin + y * f.stride + x;
        const c = f.C[o];
        if ((c & FLAT) === 0) continue;
        const b = BAYER[((y & 3) << 2) | (x & 3)];
        // The edge frays, bubbles wander through the middle.
        if (d > 0.72 && b / 16 < (d - 0.72) * 3.4) continue;
        const bubble = Math.sin(x * 1.7 + time * 3) * Math.sin(y * 2.3 - time * 2.2) > 0.72;
        if (q.kind === 'fire' && b / 16 > d * 0.9 + 0.35 + Math.sin(x * 0.9 + y * 1.3 + time * 2.6) * 0.3) {
          f.C[o] = EMBERS[d < 0.45 ? 1 : 0];
          continue;
        }
        const tone = q.kind === 'fire' ? ASHES : bubble || b > 12 ? ACID : DEEP;
        f.C[o] = ((c & 0xff000000) | tone) >>> 0;
      }
  }
}
