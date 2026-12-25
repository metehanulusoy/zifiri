/** Where a sound sits for the person in front of the screen. Plain numbers, no sound in here. */
import { clamp } from './dsp.ts';

export interface Ear {
  x: number;
  y: number;
  /** Camera angle: what is right on the screen is right in the ear. */
  angle: number;
}

/** Result of the last `locate` that brought no `out` of its own, reused: read it at once. */
export const at = { u: 0, v: 0, d: 0 };

/** The picture is flattened like this from top to bottom, see the view plane in docs/ARCHITECTURE.md. */
const TILT = 0.72;

/** Place on the screen as seen from its middle, u to the right and v downwards, and the true distance. */
export function locate(ear: Ear, x: number, y: number, out = at): typeof at {
  const dx = x - ear.x;
  const dy = y - ear.y;
  const c = Math.cos(ear.angle);
  const s = Math.sin(ear.angle);
  out.u = dx * c - dy * s;
  out.v = (dx * s + dy * c) * TILT;
  out.d = Math.hypot(dx, dy);
  return out;
}

/** Never all the way: one dead loudspeaker must not swallow a zombie. */
export const panOf = (u: number): number => clamp(u / 240, -0.8, 0.8);

/** Alarms keep their strength longer, so a scream at the edge of its range is still a scream. */
export function levelAt(d: number, range: number, alarm = false): number {
  if (range <= 0) return 1;
  return d >= range ? 0 : (1 - d / range) ** (alarm ? 0.5 : 0.8);
}

/** Air and trees take the treble away first. */
export const cutoffAt = (d: number, range: number): number =>
  range <= 0 ? 18000 : 14000 * 2 ** (-3.4 * clamp(d / range, 0, 1));

/** What a wall does to a sound behind it. */
export const WALL = { level: 0.5, cutoff: 1200, range: 0.6 } as const;

export type Side = 'left' | 'right' | 'up' | 'down';

export const sideOf = (u: number, v: number): Side =>
  Math.abs(u) >= Math.abs(v) ? (u < 0 ? 'left' : 'right') : v < 0 ? 'up' : 'down';

/** Closer than this a caption says that it is near, and from here on, outside the picture, that it is far. */
export const NEAR = 120;
export const FAR = 300;
