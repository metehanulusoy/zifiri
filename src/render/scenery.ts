import { WALL_PROPS } from '../data/props-room.ts';
import { Edge, MAP, TILE, type Building, type Prop, type World } from '../world/grid.ts';
import { bake, TILT, type Sprite } from './bake.ts';
import { Chalk } from './chalk.ts';
import { copy, groundShadow, merge, PAD, roofLayer, soak, WORK, type Chunk, type Placed } from './chunk.ts';
import { buildPalette, FLAG } from './color.ts';
import { darken, type Frame } from './frame.ts';
import { CHUNK, paintDetail, paintGround, shadeGround } from './ground.ts';
import { PROP_MODELS } from './models/props.ts';
import * as S from './models/street.ts';
import { Plot } from './raster.ts';
import { drawRoof } from './roofs.ts';
import { STAIN_COLORS, type Decals } from './fx/decals.ts';
import { drawAwnings, drawEdge, drawSigns } from './walls.ts';
import type { Vox } from './vox.ts';

/** Tallest static thing, in pixels; decides how far south a chunk has to look. */
const REACH = 60;
const DEG = Math.PI / 180;
/** Which way a thing with this rotation faces. */
const FACE_X = [1, 0, -1, 0];
const FACE_Y = [0, 1, 0, -1];

export const VIEW_ANGLES = Array.from({ length: 8 }, (_, k) => (-35 + 45 * k) * DEG);

/** Bakes static things per view angle and keeps finished chunks of the picture. */
export class Scenery {
  readonly world: World;
  turn = 0;
  /** Finished chunks of the view that is shown, and of the one that is being prepared behind it. */
  private chunks = new Map<number, Chunk>();
  private nextChunks = new Map<number, Chunk>();
  private nextTurn = -1;
  private readonly base = new Plot(WORK);
  private readonly upper = new Plot(WORK);
  private readonly sprites = new Map<string, { sprite: Sprite; pal: Uint32Array }>();
  /** Props and buildings by 8-tile block, so a chunk only looks at its neighbourhood. */
  private readonly blocks = new Map<number, { props: number[]; buildings: number[] }>();
  private readonly tiles = new Int32Array(4096);
  private clock = 0;
  /** So many chunks are kept, about four screens. */
  limit = 140;
  private readonly decals: Decals | null;
  private readonly chalk = new Chalk();

  constructor(world: World, decals: Decals | null = null) {
    this.world = world;
    this.decals = decals;
    if (decals) {
      decals.onPixel = (x, y, kind) => this.stain(x, y, STAIN_COLORS[kind]);
      decals.onClean = t => this.touch((t % MAP) * TILE + 8, ((t / MAP) | 0) * TILE + 8, 0);
    }
    this.reindex();
  }

  get angle(): number {
    return VIEW_ANGLES[this.turn];
  }
  private get cos(): number {
    return Math.cos(this.angle);
  }
  private get sin(): number {
    return Math.sin(this.angle);
  }

  reindex(): void {
    this.blocks.clear();
    const at = (bx: number, by: number): { props: number[]; buildings: number[] } => {
      const k = by * 32 + bx;
      let b = this.blocks.get(k);
      if (!b) this.blocks.set(k, (b = { props: [], buildings: [] }));
      return b;
    };
    this.world.props.forEach((p, i) =>
      at(Math.min(31, Math.max(0, p.x >> 7)), Math.min(31, Math.max(0, p.y >> 7))).props.push(i),
    );
    for (const b of this.world.buildings)
      for (let y = b.y >> 3; y <= (b.y + b.l) >> 3; y++)
        for (let x = b.x >> 3; x <= (b.x + b.w) >> 3; x++) at(x, y).buildings.push(b.id - 1);
  }

  /** Shows the world from another side. Chunks prepared for that side are used, the old ones go. */
  setTurn(turn: number): void {
    if (turn === this.turn) return;
    const ready = turn === this.nextTurn ? this.nextChunks : new Map<number, Chunk>();
    this.turn = turn;
    this.chunks = ready;
    this.nextChunks = new Map();
    this.nextTurn = -1;
  }

  /**
   * Works on the picture from another side for at most `ms` milliseconds, while the old one is still shown.
   * Returns true when a frame of w x h pixels at (u0, v0) is complete.
   */
  prepare(turn: number, u0: number, v0: number, w: number, h: number, ms: number): boolean {
    if (turn === this.turn) return true;
    if (this.nextTurn !== turn) {
      this.nextTurn = turn;
      this.nextChunks = new Map();
    }
    const shown = this.turn;
    const { chunks } = this;
    const until = performance.now() + ms;
    this.turn = turn;
    this.chunks = this.nextChunks;
    let whole = true;
    for (let cv = Math.floor(v0 / CHUNK); cv * CHUNK < v0 + h && whole; cv++)
      for (let cu = Math.floor(u0 / CHUNK); cu * CHUNK < u0 + w; cu++) {
        const k = key(cu, cv);
        const c = this.chunks.get(k);
        if (c && !c.stale) continue;
        if (performance.now() > until) {
          whole = false;
          break;
        }
        const fresh = this.build(cu, cv, c);
        fresh.used = this.clock;
        this.chunks.set(k, fresh);
      }
    this.turn = shown;
    this.chunks = chunks;
    return whole;
  }

  /** Marks every chunk that can show this spot, after a door, wall or stain changed. */
  touch(x: number, y: number, height = 40): void {
    this.nextTurn = -1;
    const u = x * Math.cos(this.angle) - y * Math.sin(this.angle);
    const v = (x * Math.sin(this.angle) + y * Math.cos(this.angle)) * TILT;
    for (let cv = Math.floor((v - height - 24) / CHUNK); cv <= Math.floor((v + 24) / CHUNK); cv++)
      for (let cu = Math.floor((u - 40) / CHUNK); cu <= Math.floor((u + 40) / CHUNK); cu++) {
        const c = this.chunks.get(key(cu, cv));
        if (c) c.stale = true;
      }
  }

  clear(): void {
    this.chunks.clear();
  }

  /** Writes names on the inner walls of a house and wipes them off the last one. */
  write(house: Building | null, names: readonly string[]): void {
    for (const [x, y] of this.chalk.write(this.world, house, names)) this.touch(x, y);
  }

  /** Colours one world pixel of the ground in the pictures that are already finished. */
  private stain(x: number, y: number, color: number): void {
    const { cos, sin } = this;
    for (let k = 0; k < 4; k++) {
      const wx = x + (k & 1) * 0.5 + 0.25;
      const wy = y + (k >> 1) * 0.5 + 0.25;
      const u = Math.floor(wx * cos - wy * sin);
      const v = Math.floor((wx * sin + wy * cos) * TILT);
      const c = this.chunks.get(key(Math.floor(u / CHUNK), Math.floor(v / CHUNK)));
      if (c) soak(c.C, ((v & (CHUNK - 1)) * CHUNK + (u & (CHUNK - 1))) | 0, color);
    }
  }

  private stainAll(C: Uint32Array, u0: number, v0: number, count: number): void {
    const { cos, sin } = this;
    for (let i = 0; i < count; i++) {
      const t = this.tiles[i];
      const spots = this.decals!.tiles.get(t);
      if (!spots) continue;
      const x0 = (t % MAP) * TILE;
      const y0 = ((t / MAP) | 0) * TILE;
      for (let q = 0; q < TILE * TILE * 4; q++) {
        const kind = spots[q >> 2];
        if (kind === 0) continue;
        const x = x0 + ((q >> 2) & 15) + (q & 1) * 0.5 + 0.25;
        const y = y0 + (q >> 6) + ((q >> 1) & 1) * 0.5 + 0.25;
        const u = Math.floor(x * cos - y * sin) - u0;
        const v = Math.floor((x * sin + y * cos) * TILT) - v0;
        if (u >= 0 && v >= 0 && u < CHUNK && v < CHUNK) soak(C, v * CHUNK + u, STAIN_COLORS[kind]);
      }
    }
  }

  /** Copies the visible part of the world into the frame. Returns how many chunks had to be built. */
  draw(f: Frame, u0: number, v0: number, budget: number): number {
    this.clock++;
    let built = 0;
    const m = 0;
    for (let cv = Math.floor((v0 - m) / CHUNK); cv * CHUNK < v0 + f.h + m; cv++)
      for (let cu = Math.floor((u0 - m) / CHUNK); cu * CHUNK < u0 + f.w + m; cu++) {
        const k = key(cu, cv);
        let c = this.chunks.get(k);
        if (!c || (c.stale && built < budget)) {
          c = this.build(cu, cv, c);
          this.chunks.set(k, c);
          built++;
        }
        c.used = this.clock;
        copy(f, c, cu * CHUNK - u0, cv * CHUNK - v0);
      }
    if (this.chunks.size > this.limit) this.evict();
    return built;
  }

  /** Builds chunks just outside the picture while there is time, so walking never waits. */
  ahead(u0: number, v0: number, w: number, h: number, budget: number): number {
    let built = 0;
    for (let cv = Math.floor((v0 - 48) / CHUNK); cv * CHUNK < v0 + h + 48 && built < budget; cv++)
      for (let cu = Math.floor((u0 - 64) / CHUNK); cu * CHUNK < u0 + w + 64 && built < budget; cu++) {
        const k = key(cu, cv);
        const c = this.chunks.get(k);
        if (c && !c.stale) continue;
        const fresh = this.build(cu, cv, c);
        fresh.used = this.clock;
        this.chunks.set(k, fresh);
        built++;
      }
    return built;
  }

  /** Draws roofs and near walls. `fade` runs from 0 (solid) to 16 (gone) per building id. */
  drawUpper(f: Frame, u0: number, v0: number, fade: Uint8Array, bayer: Uint8Array): void {
    const { C, Z, stride, origin, w, h } = f;
    for (let cv = Math.floor(v0 / CHUNK); cv * CHUNK < v0 + h; cv++)
      for (let cu = Math.floor(u0 / CHUNK); cu * CHUNK < u0 + w; cu++) {
        const c = this.chunks.get(key(cu, cv));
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

  private evict(): void {
    const old = [...this.chunks.entries()].sort((a, b) => a[1].used - b[1].used);
    for (let i = 0; i < old.length - this.limit * 0.8; i++) this.chunks.delete(old[i][0]);
  }

  sprite(name: string, make: () => Vox, angle: number, shadow = true): { sprite: Sprite; pal: Uint32Array } {
    const k = `${name}@${this.turn}`;
    let s = this.sprites.get(k);
    if (!s) {
      const vox = make();
      s = { sprite: bake(vox, angle, { shadow }), pal: buildPalette(vox.slots) };
      this.sprites.set(k, s);
    }
    return s;
  }

  propSprite(p: Prop): { sprite: Sprite; pal: Uint32Array } | null {
    const make = PROP_MODELS[p.kind];
    if (!make) return null;
    return this.sprite(
      `${p.kind}:${p.variant}:${p.rot}`,
      () => make(p.variant),
      this.angle + p.rot * 90 * DEG,
      p.z === 0,
    );
  }

  private build(cu: number, cv: number, old: Chunk | undefined): Chunk {
    const { base, upper, world } = this;
    const u0 = cu * CHUNK;
    const v0 = cv * CHUNK;
    const angle = this.angle;
    base.begin(u0 - PAD, v0 - PAD, angle);
    upper.begin(u0 - PAD, v0 - PAD, angle);
    const C = old?.C ?? new Uint32Array(CHUNK * CHUNK);
    const Z = old?.Z ?? new Uint8Array(CHUNK * CHUNK);
    Z.fill(0);
    paintGround(world, u0, v0, base.cos, base.sin, C);
    shadeGround(world, u0, v0, base.cos, base.sin, C, darken);
    const count = this.nearTiles(u0, v0);
    paintDetail(world, u0, v0, base.cos, base.sin, C, this.tiles, count);

    const placed = this.collect(u0, v0);
    for (const s of placed) if (s.sprite.shadow && s.z === 0) groundShadow(C, s, u0, v0, base.cos, base.sin);
    if (this.decals && this.decals.tiles.size > 0) this.stainAll(C, u0, v0, count);
    const seen = new Set<number>();
    for (let i = 0; i < count; i++) {
      const t = this.tiles[i];
      const tx = t % MAP;
      const ty = (t / MAP) | 0;
      if (world.edgeN[t] !== 0) this.edge(tx, ty, true);
      if (world.edgeW[t] !== 0) this.edge(tx, ty, false);
      if (world.building[t] !== 0) seen.add(world.building[t]);
    }
    for (const id of this.nearBuildings(u0, v0)) seen.add(id);
    for (const id of seen) {
      const b = world.buildings[id - 1];
      drawRoof(world, b, upper);
      drawAwnings(b, upper);
      drawSigns(b, upper);
    }
    for (const s of placed) {
      const target = s.flags & FLAG.HIGH ? upper : base;
      target.stamp(s.sprite, s.pal, s.x, s.y, s.z, s.flags);
    }
    const chunk: Chunk = { C, Z, upC: null, upZ: null, upId: null, used: 0, stale: false };
    merge(base, C, Z);
    if (upper.used) roofLayer(upper, chunk, old, world.buildings);
    return chunk;
  }

  /** Lists tiles whose contents can reach into the chunk. */
  private nearTiles(u0: number, v0: number): number {
    const { cos, sin } = this.base;
    let n = 0;
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const u of [u0 - 14, u0 + CHUNK + 14])
      for (const v of [v0 - 14, v0 + CHUNK + REACH]) {
        const w = v / TILT;
        x0 = Math.min(x0, u * cos + w * sin);
        x1 = Math.max(x1, u * cos + w * sin);
        y0 = Math.min(y0, -u * sin + w * cos);
        y1 = Math.max(y1, -u * sin + w * cos);
      }
    for (let ty = Math.max(0, Math.floor(y0 / TILE)); ty <= Math.min(MAP - 1, Math.floor(y1 / TILE)); ty++)
      for (let tx = Math.max(0, Math.floor(x0 / TILE)); tx <= Math.min(MAP - 1, Math.floor(x1 / TILE)); tx++) {
        const x = tx * TILE + 8;
        const y = ty * TILE + 8;
        const u = x * cos - y * sin;
        const v = (x * sin + y * cos) * TILT;
        if (u < u0 - 26 || u > u0 + CHUNK + 26 || v < v0 - 26 || v > v0 + CHUNK + REACH + 12) continue;
        this.tiles[n++] = ty * MAP + tx;
      }
    return n;
  }

  private *nearBlocks(u0: number, v0: number, margin: number): Generator<{ props: number[]; buildings: number[] }> {
    const { cos, sin } = this.base;
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const u of [u0 - margin, u0 + CHUNK + margin])
      for (const v of [v0 - margin, v0 + CHUNK + 170]) {
        const w = v / TILT;
        x0 = Math.min(x0, u * cos + w * sin);
        x1 = Math.max(x1, u * cos + w * sin);
        y0 = Math.min(y0, -u * sin + w * cos);
        y1 = Math.max(y1, -u * sin + w * cos);
      }
    for (let y = Math.max(0, y0 >> 7); y <= Math.min(31, y1 >> 7); y++)
      for (let x = Math.max(0, x0 >> 7); x <= Math.min(31, x1 >> 7); x++) {
        const b = this.blocks.get(y * 32 + x);
        if (b) yield b;
      }
  }

  private nearBuildings(u0: number, v0: number): Set<number> {
    const out = new Set<number>();
    const { cos, sin } = this.base;
    for (const block of this.nearBlocks(u0, v0, 40))
      for (const i of block.buildings) {
        const b = this.world.buildings[i];
        const cx = (b.x + b.w / 2) * TILE;
        const cy = (b.y + b.l / 2) * TILE;
        const r = Math.hypot(b.w, b.l) * 8 + 16;
        const u = cx * cos - cy * sin;
        const v = (cx * sin + cy * cos) * TILT;
        if (u + r < u0 || u - r > u0 + CHUNK || v + r < v0 || v - r - 90 > v0 + CHUNK) continue;
        out.add(b.id);
      }
    return out;
  }

  private collect(u0: number, v0: number): Placed[] {
    const out: Placed[] = [];
    const { cos, sin } = this.base;
    for (const block of this.nearBlocks(u0, v0, 60))
      for (const i of block.props) {
        const p = this.world.props[i];
        // What hangs on a near wall would float in the air, because that wall is cut low.
        if (WALL_PROPS.has(p.kind) && FACE_X[p.rot] * sin + FACE_Y[p.rot] * cos <= 0.02) continue;
        const u = p.x * cos - p.y * sin;
        const v = (p.x * sin + p.y * cos) * TILT;
        if (u < u0 - 60 || u > u0 + CHUNK + 60 || v < v0 - 40 || v > v0 + CHUNK + 170) continue;
        const s = this.propSprite(p);
        if (!s) continue;
        const roof = p.z > 0 && p.building !== 0 && p.z >= this.world.buildings[p.building - 1].height - 2;
        const indoor = this.world.building[(p.y >> 4) * MAP + (p.x >> 4)] !== 0;
        out.push({ ...s, x: p.x, y: p.y, z: p.z, flags: roof ? FLAG.HIGH : indoor ? FLAG.INDOOR : 0 });
      }
    return out;
  }

  private edge(tx: number, ty: number, north: boolean): void {
    const w = this.world;
    const kind = (north ? w.edgeN : w.edgeW)[ty * MAP + tx];
    const make = FENCES[kind];
    if (!make) {
      drawEdge(w, this.base, this.upper, tx, ty, north, this.chalk);
      return;
    }
    const variant = (tx * 7 + ty * 13) % 5;
    const s = this.sprite(
      `edge${kind}:${variant}:${north ? 1 : 0}`,
      () => make(variant),
      this.angle + (north ? 90 * DEG : 0),
    );
    const x = north ? tx * TILE + 8 : tx * TILE;
    const y = north ? ty * TILE : ty * TILE + 8;
    this.base.stamp(s.sprite, s.pal, x, y, 0, 0);
  }
}

const FENCES: Partial<Record<number, (variant: number) => Vox>> = {
  [Edge.Fence]: S.fence,
  [Edge.Chain]: S.chain,
  [Edge.StoneWall]: S.stoneWall,
  [Edge.Hedge]: S.hedge,
  [Edge.Gate]: () => S.railGate(false),
  [Edge.GateOpen]: () => S.railGate(true),
};

function key(cu: number, cv: number): number {
  return (cv + 4096) * 16384 + cu + 4096;
}
