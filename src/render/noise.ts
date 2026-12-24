/** Tileable 256x256 noise fields shared by all ground materials. Values are bytes. */
export const NOISE = 256;

function lattice(x: number, y: number, n: number, seed: number): number {
  let h = Math.imul((x % n) + 1, 0x27d4eb2d) ^ Math.imul((y % n) + 1, 0x165667b1) ^ Math.imul(n + seed, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function field(seed: number, first: number, octaves: number): Uint8Array {
  const out = new Uint8Array(NOISE * NOISE);
  let total = 0;
  for (let o = 0, a = 1; o < octaves; o++, a *= 0.5) total += a;
  for (let y = 0; y < NOISE; y++)
    for (let x = 0; x < NOISE; x++) {
      let v = 0;
      for (let o = 0, n = first, a = 1; o < octaves; o++, n *= 2, a *= 0.5) {
        const fx = (x / NOISE) * n;
        const fy = (y / NOISE) * n;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const sx = (fx - x0) ** 2 * (3 - 2 * (fx - x0));
        const sy = (fy - y0) ** 2 * (3 - 2 * (fy - y0));
        const p = lattice(x0, y0, n, seed);
        const q = lattice(x0 + 1, y0, n, seed);
        const r = lattice(x0, y0 + 1, n, seed);
        const s = lattice(x0 + 1, y0 + 1, n, seed);
        v += (p + (q - p) * sx + (r - p + (p - q - r + s) * sx) * sy) * a;
      }
      out[y * NOISE + x] = Math.min(255, Math.max(0, Math.round((v / total - 0.5) * 1.5 * 255 + 127)));
    }
  return out;
}

/** Soft clouds of tone, a rougher second field, and per-cell white noise. */
export const SOFT = field(1, 4, 4);
export const ROUGH = field(2, 16, 3);
export const WHITE = new Uint8Array(NOISE * NOISE).map((_, i) => lattice(i % NOISE, i >> 8, 256, 9) * 256);

/** Crack lines for asphalt: one pixel wide borders of random cells, partly erased. 1 = crack. */
export const CRACKS = cracks();

function cracks(): Uint8Array {
  const points: [number, number][] = [];
  for (let i = 0; i < 46; i++) points.push([lattice(i, 3, 99, 5) * NOISE, lattice(i, 7, 99, 6) * NOISE]);
  const wrap = (d: number): number => (d > 128 ? d - 256 : d < -128 ? d + 256 : d);
  const cell = new Uint8Array(NOISE * NOISE);
  for (let y = 0; y < NOISE; y++)
    for (let x = 0; x < NOISE; x++) {
      const i = y * NOISE + x;
      const wx = x + (ROUGH[i] - 127) * 0.07;
      const wy = y + (ROUGH[(i + 9000) & 65535] - 127) * 0.07;
      let near = 1e9;
      points.forEach(([px, py], k) => {
        const d = wrap(wx - px) ** 2 + wrap(wy - py) ** 2;
        if (d >= near) return;
        near = d;
        cell[i] = k;
      });
    }
  return cell.map((id, i) => {
    const right = cell[(i & 0xff00) | ((i + 1) & 255)];
    const below = cell[(i + NOISE) & 65535];
    return (right !== id || below !== id) && SOFT[(i * 3 + 777) & 65535] > 118 ? 1 : 0;
  });
}
