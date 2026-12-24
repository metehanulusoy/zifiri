/**
 * Deterministic trigonometry. Math.sin and friends may differ in the last bits between browsers,
 * and one different bit is enough to change a generated map or a replay. These versions use only
 * + - * / and Math.sqrt, which IEEE 754 defines exactly.
 */
export const PI = 3.141592653589793;
export const TAU = 6.283185307179586;
const HALF_PI = PI / 2;

export function dsin(x: number): number {
  x -= TAU * Math.floor(x / TAU + 0.5);
  if (x > HALF_PI) x = PI - x;
  else if (x < -HALF_PI) x = -PI - x;
  const q = x * x;
  return x * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 - q / 39916800)))));
}

export function dcos(x: number): number {
  return dsin(x + HALF_PI);
}

export function datan2(y: number, x: number): number {
  const ax = x < 0 ? -x : x;
  const ay = y < 0 ? -y : y;
  if (ax === 0 && ay === 0) return 0;
  const lo = ax < ay ? ax : ay;
  const hi = ax < ay ? ay : ax;
  // One reduction step keeps the series argument below tan(pi/8).
  let t = lo / hi;
  let base = 0;
  if (t > 0.4142135623730951) {
    base = PI / 4;
    t = (t - 1) / (t + 1);
  }
  const q = t * t;
  let r =
    base +
    t * (1 + q * (-1 / 3 + q * (1 / 5 + q * (-1 / 7 + q * (1 / 9 + q * (-1 / 11 + q * (1 / 13 - q / 15)))))));
  if (ay > ax) r = HALF_PI - r;
  if (x < 0) r = PI - r;
  return y < 0 ? -r : r;
}

export function dist(dx: number, dy: number): number {
  return Math.sqrt(dx * dx + dy * dy);
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Smallest signed difference b - a between two angles, in (-pi, pi]. */
export function angleDiff(a: number, b: number): number {
  let d = b - a;
  d -= TAU * Math.floor(d / TAU + 0.5);
  return d;
}

/** Turns an angle towards a target by at most `step`. */
export function turnTo(a: number, target: number, step: number): number {
  const d = angleDiff(a, target);
  if (d > step) return a + step;
  if (d < -step) return a - step;
  return target;
}

/** x^n for small whole exponents, exact across engines. */
export function ipow(x: number, n: number): number {
  let r = 1;
  while (n-- > 0) r *= x;
  return r;
}
