import { PAD } from './tuning.ts';

/** The tilted view squeezes the ground by this much; the same number as TILT in render/bake.ts. */
export const TILT = 0.72;
/** A mouse is measured from the chest of the player, so many world pixels above the feet: from there he aims. */
export const CHEST = 12;

export interface Vec {
  x: number;
  y: number;
}

/**
 * Turns a direction on the screen into one on the ground. The camera shows U = x cos a - y sin a and
 * V = (x sin a + y cos a) * TILT; this is the way back.
 */
export function screenToWorld(dx: number, dy: number, angle: number, out: Vec = { x: 0, y: 0 }): Vec {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const w = dy / TILT;
  out.x = dx * c + w * s;
  out.y = w * c - dx * s;
  return out;
}

/** Radial dead zone: the direction stays, the length runs from 0 at its edge to 1 near the rim. */
export function deadzone(
  x: number,
  y: number,
  inner: number = PAD.deadMove,
  outer: number = PAD.full,
  out: Vec = { x: 0, y: 0 },
): Vec {
  const l = Math.sqrt(x * x + y * y);
  const k = l <= inner ? 0 : Math.min(1, (l - inner) / (outer - inner)) / l;
  out.x = x * k;
  out.y = y * k;
  return out;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function length(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}

/** Signed difference of two angles, -PI..PI. */
export function angleBetween(from: number, to: number): number {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
}
