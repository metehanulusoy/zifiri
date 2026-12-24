/** How loud a sound is to an ear, after ITU-R BS.1770: the scale on which all levels in the table are written. */
import { clamp, type Wave } from './dsp.ts';

const FLOOR = -120;

/** Two filters that make numbers hear like people: a lift in the treble, a cut in the lowest bass. */
export function kWeight(x: Float32Array, sr: number): Wave {
  const out = new Float32Array(x.length);
  const top = sr * 0.49;
  let k = Math.tan((Math.PI * clamp(1681.974, 1, top)) / sr);
  const q = 0.7071752;
  const vh = 10 ** (3.99984385 / 20);
  const vb = vh ** 0.4996668;
  let a0 = 1 + k / q + k * k;
  const b0 = (vh + (vb * k) / q + k * k) / a0;
  const b1 = (2 * (k * k - vh)) / a0;
  const b2 = (vh - (vb * k) / q + k * k) / a0;
  const a1 = (2 * (k * k - 1)) / a0;
  const a2 = (1 - k / q + k * k) / a0;
  k = Math.tan((Math.PI * 38.13547) / sr);
  const q2 = 0.5003270373;
  a0 = 1 + k / q2 + k * k;
  const c1 = (2 * (k * k - 1)) / a0;
  const c2 = (1 - k / q2 + k * k) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  let z1 = 0;
  let z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    const z = y - 2 * y1 + y2 - c1 * z1 - c2 * z2;
    x2 = x1;
    x1 = v;
    y2 = y1;
    y1 = y;
    z2 = z1;
    z1 = z;
    out[i] = z;
  }
  return out;
}

/** The loudest 400 ms in LUFS. Shorter sounds are measured with silence around them, so all compare. */
export function loudness(x: Float32Array, sr: number, loop = false): number {
  const y = kWeight(x, sr);
  const n = y.length;
  const win = Math.round(sr * 0.4);
  let sum = 0;
  let best = 0;
  if (loop && n > win) {
    // Go round once more, so the seam is inside the window too.
    for (let i = 0; i < n + win; i++) {
      sum += y[i % n] ** 2;
      if (i >= win) sum -= y[(i - win) % n] ** 2;
      if (i >= win && sum > best) best = sum;
    }
  } else
    for (let i = 0; i < n; i++) {
      sum += y[i] ** 2;
      if (i >= win) sum -= y[i - win] ** 2;
      if (sum > best) best = sum;
    }
  return Math.max(FLOOR, -0.691 + 10 * Math.log10(best / win + 1e-12));
}
