import { BASE } from '../../data/palette.ts';
import { MAP, SIZE, TILE } from '../../world/grid.ts';
import { hash2f } from '../../core/rng.ts';
import { hex, shade } from '../color.ts';

/** What a stain is made of. */
export const Stain = {
  Blood: 1,
  Gore: 2,
  Scorch: 3,
  Acid: 4,
  Track: 5,
  Glass: 6,
  Ooze: 7,
} as const;

export const STAIN_COLORS = new Uint32Array([
  0,
  hex(shade(BASE.blood, 0.86)),
  hex(shade(BASE.gore, 0.9)),
  hex(shade(BASE.soot, 0.72)),
  hex(shade(BASE.olive, 0.8)),
  hex(shade(BASE.umber, 0.95)),
  hex(BASE.sky),
  hex(shade(BASE.zdark, 0.8)),
]);

/** So many tiles may carry stains; the oldest are cleaned by the wind. */
const LIMIT = 900;

/** Traces on the ground: blood, soot, tyre marks, broken glass. One byte per world pixel, only where needed. */
export class Decals {
  readonly tiles = new Map<number, Uint8Array>();
  /** Called for every new pixel, so finished pictures of the ground can take it over. */
  onPixel: (x: number, y: number, kind: number) => void = () => {};
  onClean: (tile: number) => void = () => {};
  private turn = 1;

  put(x: number, y: number, kind: number): void {
    const px = Math.floor(x);
    const py = Math.floor(y);
    if (px < 0 || py < 0 || px >= SIZE || py >= SIZE) return;
    const t = (py >> 4) * MAP + (px >> 4);
    let a = this.tiles.get(t);
    if (!a) {
      if (this.tiles.size >= LIMIT) {
        const old = this.tiles.keys().next().value as number;
        this.tiles.delete(old);
        this.onClean(old);
      }
      this.tiles.set(t, (a = new Uint8Array(TILE * TILE)));
    }
    const i = ((py & 15) << 4) | (px & 15);
    if (a[i] === kind) return;
    a[i] = kind;
    this.onPixel(px, py, kind);
  }

  /** A blot with ragged edges, `drops` single drops around it, thrown towards `angle` when `throwBy` is set. */
  blot(x: number, y: number, r: number, kind: number, drops: number, angle = 0, throwBy = 0): void {
    const seed = this.turn++;
    const n = Math.ceil(r);
    for (let j = -n; j <= n; j++)
      for (let i = -n; i <= n; i++) {
        const d = Math.sqrt(i * i + j * j) + (hash2f(i + 40, j + 40, seed) - 0.5) * r * 0.7;
        if (d < r) this.put(x + i, y + j, kind);
      }
    for (let k = 0; k < drops; k++) {
      const a = angle + (hash2f(k, 1, seed) - 0.5) * (throwBy > 0 ? 1.3 : 6.28);
      const d = r + hash2f(k, 2, seed) * (throwBy > 0 ? throwBy : r * 2);
      const px = x + Math.cos(a) * d;
      const py = y + Math.sin(a) * d;
      this.put(px, py, kind);
      if (hash2f(k, 3, seed) < 0.45) this.put(px + 1, py, kind);
      if (hash2f(k, 4, seed) < 0.3) this.put(px, py + 1, kind);
    }
  }

  clear(): void {
    this.tiles.clear();
  }
}
