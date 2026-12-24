/** A little air around the instruments, mixed in while they are rendered: it costs nothing while playing. */
import type { Wave } from './dsp.ts';

const COMBS = [0.0297, 0.0341, 0.0371, 0.0411, 0.0437, 0.0467] as const;
const PASSES = [0.0053, 0.0127, 0.0017] as const;

/** Adds the answer of a wooden room to x in place. `time` is how long it takes to fall by 60 dB. */
export function hall(x: Wave, sr: number, wet: number, time: number): Wave {
  const n = x.length;
  const sum = new Float32Array(n);
  for (const seconds of COMBS) {
    const size = Math.round(seconds * sr);
    const line = new Float32Array(size);
    const back = 0.001 ** (seconds / time);
    let dull = 0;
    for (let i = 0, j = 0; i < n; i++) {
      const y = line[j];
      dull = y * 0.62 + dull * 0.38;
      line[j] = x[i] * 0.2 + dull * back;
      sum[i] += y;
      if (++j === size) j = 0;
    }
  }
  for (const seconds of PASSES) {
    const size = Math.round(seconds * sr);
    const line = new Float32Array(size);
    for (let i = 0, j = 0; i < n; i++) {
      const y = line[j] - 0.55 * sum[i];
      line[j] = sum[i] + 0.55 * y;
      sum[i] = y;
      if (++j === size) j = 0;
    }
  }
  for (let i = 0; i < n; i++) x[i] += sum[i] * wet;
  return x;
}
