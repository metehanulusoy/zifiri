import { hash2f } from '../../core/rng.ts';
import { MAP } from '../grid.ts';

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Smooth value noise in 0..1; the lattice is `scale` tiles wide. */
export function noiseAt(x: number, y: number, scale: number, seed: number): number {
  const fx = x / scale;
  const fy = y / scale;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const sx = smooth(fx - x0);
  const sy = smooth(fy - y0);
  const a = hash2f(x0, y0, seed);
  const b = hash2f(x0 + 1, y0, seed);
  const c = hash2f(x0, y0 + 1, seed);
  const d = hash2f(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy;
}

/** The same noise for the whole map at once, two octaves. Much cheaper than asking tile by tile. */
export function noiseMap(scale: number, seed: number): Float32Array {
  const out = new Float32Array(MAP * MAP);
  octave(out, scale, seed, 0.68);
  octave(out, scale / 2.3, seed + 101, 0.32);
  return out;
}

function octave(out: Float32Array, scale: number, seed: number, amp: number): void {
  const n = Math.ceil(MAP / scale) + 2;
  const lattice = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) lattice[j * n + i] = hash2f(i, j, seed);
  const size = MAP;
  // Rows and columns share the same steps, so they are worked out once.
  const cell = new Uint16Array(size);
  const ease = new Float64Array(size);
  for (let x = 0; x < size; x++) {
    cell[x] = Math.floor(x / scale);
    ease[x] = smooth(x / scale - cell[x]);
  }
  for (let y = 0, o = 0; y < size; y++) {
    const row = cell[y] * n;
    const sy = ease[y];
    for (let x = 0; x < size; x++, o++) {
      const sx = ease[x];
      const k = row + cell[x];
      const a = lattice[k];
      const b = lattice[k + 1];
      const c = lattice[k + n];
      const d = lattice[k + n + 1];
      out[o] += (a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy) * amp;
    }
  }
}
