import { MAP, TILE, type Building, type World } from '../world/grid.ts';
import { TILT } from './bake.ts';
import { Bench, Builder } from './builder.ts';
import { VIEW_ANGLES } from './camera.ts';
import { Chalk } from './chalk.ts';
import { blank, copy, soak, type Chunk } from './chunk.ts';
import type { Frame } from './frame.ts';
import { STAIN_COLORS, type Decals } from './fx/decals.ts';
import { CHUNK } from './ground.ts';

/** The world seen from one of the eight sides, as far as it is finished. */
interface Side {
  cos: number;
  sin: number;
  chunks: Map<number, Chunk>;
}

/** So many chunks are kept, all sides together: a screen of each side beside the one that is shown, and room to walk. */
const LIMIT = 200;

/** Keeps the finished picture of everything that stands still, in chunks, for every side the camera has looked from. */
export class Scenery {
  readonly world: World;
  turn = 0;
  private readonly sides: Side[] = VIEW_ANGLES.map(a => ({
    cos: Math.cos(a),
    sin: Math.sin(a),
    chunks: new Map<number, Chunk>(),
  }));
  private readonly chalk = new Chalk();
  private readonly builder: Builder;
  private readonly bench = new Bench();
  /** The chunk that is being prepared, a little in every picture. */
  private readonly spare = new Bench();
  private job: { chunk: Chunk; steps: Generator<void> } | null = null;
  private clock = 0;

  constructor(world: World, decals: Decals | null = null) {
    this.world = world;
    this.builder = new Builder(world, decals, this.chalk);
    if (decals) {
      decals.onPixel = (x, y, kind) => this.stain(x, y, STAIN_COLORS[kind]);
      decals.onClean = t => this.touch((t % MAP) * TILE + 8, ((t / MAP) | 0) * TILE + 8, 0);
    }
  }

  get angle(): number {
    return VIEW_ANGLES[this.turn];
  }

  /** Shows the world from another side. */
  setTurn(turn: number): void {
    this.turn = turn;
  }

  /** Marks every chunk that can show this spot, after a door, wall or stain changed. */
  touch(x: number, y: number, height = 40): void {
    for (const { cos, sin, chunks } of this.sides) {
      if (chunks.size === 0) continue;
      const u = x * cos - y * sin;
      const v = (x * sin + y * cos) * TILT;
      for (let cv = Math.floor((v - height - 24) / CHUNK); cv <= Math.floor((v + 24) / CHUNK); cv++)
        for (let cu = Math.floor((u - 40) / CHUNK); cu <= Math.floor((u + 40) / CHUNK); cu++) {
          const c = chunks.get(key(cu, cv));
          if (c) c.stale = true;
        }
    }
  }

  /** Writes names on the inner walls of a house and wipes them off the last one. */
  write(house: Building | null, names: readonly string[]): void {
    for (const [x, y] of this.chalk.write(this.world, house, names)) this.touch(x, y);
  }

  /** Colours one world pixel of the ground in the pictures that are already finished. */
  private stain(x: number, y: number, color: number): void {
    for (const { cos, sin, chunks } of this.sides) {
      if (chunks.size === 0) continue;
      for (let k = 0; k < 4; k++) {
        const wx = x + (k & 1) * 0.5 + 0.25;
        const wy = y + (k >> 1) * 0.5 + 0.25;
        const u = Math.floor(wx * cos - wy * sin);
        const v = Math.floor((wx * sin + wy * cos) * TILT);
        const c = chunks.get(key(Math.floor(u / CHUNK), Math.floor(v / CHUNK)));
        if (c) soak(c.C, ((v & (CHUNK - 1)) * CHUNK + (u & (CHUNK - 1))) | 0, color);
      }
    }
  }

  /** Copies the visible part of the world into the frame. Returns how many chunks had to be built. */
  draw(f: Frame, u0: number, v0: number, budget: number): number {
    this.clock++;
    let built = 0;
    const { chunks } = this.sides[this.turn];
    for (let cv = Math.floor(v0 / CHUNK); cv * CHUNK < v0 + f.h; cv++)
      for (let cu = Math.floor(u0 / CHUNK); cu * CHUNK < u0 + f.w; cu++) {
        const k = key(cu, cv);
        let c = chunks.get(k);
        if (!c) chunks.set(k, (c = blank()));
        if (!c.ready || (c.stale && built < budget)) {
          this.finish(c, cu, cv);
          built++;
        }
        c.used = this.clock;
        copy(f, c, cu * CHUNK - u0, cv * CHUNK - v0);
      }
    this.evict();
    return built;
  }

  /** Builds a chunk to the end, because it is needed now. */
  private finish(c: Chunk, cu: number, cv: number): void {
    const begun = this.job?.chunk === c;
    const steps = begun ? this.job!.steps : this.builder.build(this.bench, this.turn, cu, cv, c);
    while (!steps.next().done);
    if (begun) this.job = null;
  }

  /**
   * Works for about `ms` milliseconds on the chunks of a picture of w x h pixels at (u0, v0) seen from one of the
   * sides, and goes on where the last call stopped. Returns true when nothing of it is missing.
   */
  prepare(turn: number, u0: number, v0: number, w: number, h: number, ms: number): boolean {
    const { chunks } = this.sides[turn];
    const until = performance.now() + ms;
    for (let cv = Math.floor(v0 / CHUNK); cv * CHUNK < v0 + h; cv++)
      for (let cu = Math.floor(u0 / CHUNK); cu * CHUNK < u0 + w; cu++) {
        const k = key(cu, cv);
        let c = chunks.get(k);
        if (!c) chunks.set(k, (c = blank()));
        c.used = this.clock;
        if (c.ready && !c.stale) continue;
        if (this.job?.chunk !== c) this.job = { chunk: c, steps: this.builder.build(this.spare, turn, cu, cv, c) };
        while (!this.job.steps.next().done) if (performance.now() > until) return false;
        this.job = null;
      }
    return true;
  }

  /** Draws roofs and near walls. `fade` runs from 0 (solid) to 16 (gone) per building id. */
  drawUpper(f: Frame, u0: number, v0: number, fade: Uint8Array, bayer: Uint8Array): void {
    const { C, Z, stride, origin, w, h } = f;
    const { chunks } = this.sides[this.turn];
    for (let cv = Math.floor(v0 / CHUNK); cv * CHUNK < v0 + h; cv++)
      for (let cu = Math.floor(u0 / CHUNK); cu * CHUNK < u0 + w; cu++) {
        const c = chunks.get(key(cu, cv));
        if (!c || !c.upC || !c.upZ || !c.upId) continue;
        const left = cu * CHUNK - u0;
        const top = cv * CHUNK - v0;
        const a = Math.max(0, -left);
        const b = Math.min(CHUNK, w - left);
        for (let y = Math.max(0, -top); y < CHUNK && top + y < h; y++) {
          let q = y * CHUNK + a;
          let i = origin + (top + y) * stride + left + a;
          for (let x = a; x < b; x++, q++, i++) {
            const px = c.upC[q];
            if (px === 0) continue;
            const k = fade[c.upId[q]];
            if (k !== 0 && bayer[((y & 3) << 2) | (x & 3)] < k) continue;
            const z = c.upZ[q];
            if (z >= Z[i]) {
              Z[i] = z;
              C[i] = px;
            }
          }
        }
      }
  }

  /** Forgets the chunks that nobody has looked at for the longest time. */
  private evict(): void {
    let n = 0;
    for (const { chunks } of this.sides) n += chunks.size;
    if (n <= LIMIT) return;
    const all = this.sides.flatMap(({ chunks }) => [...chunks].map(([k, c]) => ({ chunks, k, used: c.used })));
    all.sort((a, b) => a.used - b.used);
    for (const { chunks, k } of all.slice(0, n - LIMIT * 0.8)) chunks.delete(k);
  }
}

function key(cu: number, cv: number): number {
  return (cv + 4096) * 16384 + cu + 4096;
}
