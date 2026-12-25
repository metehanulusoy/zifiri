import { WALL_PROPS } from '../data/props-room.ts';
import { Edge, MAP, TILE, type Prop, type World } from '../world/grid.ts';
import { ROCK_HEIGHTS } from '../world/town/edge.ts';
import { bake, TILT, type BakeOptions, type Sprite } from './bake.ts';
import { drawSigns } from './boards.ts';
import { TURNS, VIEW_ANGLES } from './camera.ts';
import type { Chalk } from './chalk.ts';
import { groundShadow, merge, PAD, roofLayer, soak, WORK, type Chunk, type Placed } from './chunk.ts';
import { buildPalette, FLAG } from './color.ts';
import { darken } from './frame.ts';
import { STAIN_COLORS, type Decals } from './fx/decals.ts';
import { CHUNK, paintDetail, paintGround, shadeGround } from './ground.ts';
import { PROP_MODELS } from './models/props.ts';
import * as S from './models/street.ts';
import { NO_LINE, Plot, ROCK } from './raster.ts';
import { drawRoof } from './roofs.ts';
import type { Vox } from './vox.ts';
import { drawAwnings, drawEdge } from './walls.ts';

/** Tallest static thing, in pixels; decides how far south a chunk has to look. */
const REACH = 60;
/** Which way a thing with this rotation faces. */
const FACE_X = [1, 0, -1, 0];
const FACE_Y = [0, 1, 0, -1];
/** A quarter turn, in the steps of the camera. */
const QUARTER = TURNS / 4;
/** Rows of ground that are painted in one go. */
const ROWS = 32;

/** What a chunk is drawn in. One that is being prepared must not get in the way of one that is needed at once. */
export class Bench {
  readonly base = new Plot(WORK);
  readonly upper = new Plot(WORK);
  readonly tiles = new Int32Array(4096);
}

/** Props and buildings of a block of 8 x 8 tiles, by their numbers. */
interface Block {
  props: number[];
  buildings: number[];
}

/** Draws the chunks of the static world: ground, walls, roofs and everything that stands around. */
export class Builder {
  private readonly world: World;
  private readonly decals: Decals | null;
  private readonly chalk: Chalk;
  private readonly blocks = new Map<number, Block>();
  private readonly models = new Map<string, { vox: Vox; pal: Uint32Array }>();
  private readonly sprites = new Map<string, Sprite>();

  constructor(world: World, decals: Decals | null, chalk: Chalk) {
    this.world = world;
    this.decals = decals;
    this.chalk = chalk;
    const at = (bx: number, by: number): Block => {
      const k = by * 32 + bx;
      let b = this.blocks.get(k);
      if (!b) this.blocks.set(k, (b = { props: [], buildings: [] }));
      return b;
    };
    world.props.forEach((p, i) =>
      at(Math.min(31, Math.max(0, p.x >> 7)), Math.min(31, Math.max(0, p.y >> 7))).props.push(i),
    );
    for (const b of world.buildings)
      for (let y = b.y >> 3; y <= (b.y + b.l) >> 3; y++)
        for (let x = b.x >> 3; x <= (b.x + b.w) >> 3; x++) at(x, y).buildings.push(b.id - 1);
  }

  /**
   * Paints one chunk as it is seen from one side. It pauses after every piece of work that a slow phone would feel,
   * so that a chunk nobody waits for can be spread over several pictures.
   */
  *build(bench: Bench, turn: number, cu: number, cv: number, chunk: Chunk): Generator<void> {
    const { base, upper, tiles } = bench;
    const { world } = this;
    const { C, Z } = chunk;
    const u0 = cu * CHUNK;
    const v0 = cv * CHUNK;
    base.begin(u0 - PAD, v0 - PAD, VIEW_ANGLES[turn]);
    upper.begin(u0 - PAD, v0 - PAD, VIEW_ANGLES[turn]);
    const { cos, sin } = base;
    chunk.ready = chunk.stale = false;
    Z.fill(0);

    // Things that nobody has seen from here yet have to be baked first; that takes the longest.
    const placed: Placed[] = [];
    for (const p of this.things(u0, v0, cos, sin)) {
      const known = this.sprites.size;
      const s = this.prop(p, turn);
      if (s) placed.push(s);
      if (this.sprites.size !== known) yield;
    }
    const near = this.nearBuildings(u0, v0, cos, sin);
    for (let y = 0; y < CHUNK; y += ROWS) {
      paintGround(world, u0, v0, cos, sin, C, y, y + ROWS);
      if (near.size > 0) shadeGround(world, u0, v0, cos, sin, C, darken, y, y + ROWS);
      yield;
    }
    const count = this.nearTiles(tiles, u0, v0, cos, sin);
    paintDetail(world, u0, v0, cos, sin, C, tiles, count);
    for (const s of placed) if (s.sprite.shadow && s.z === 0) groundShadow(C, s, u0, v0, cos, sin);
    if (this.decals && this.decals.tiles.size > 0) stainAll(this.decals, tiles, count, C, u0, v0, cos, sin);
    yield;
    for (let i = 0; i < count; i++) {
      const t = tiles[i];
      const tx = t % MAP;
      const ty = (t / MAP) | 0;
      if (world.edgeN[t] !== 0) this.edge(bench, turn, tx, ty, true);
      if (world.edgeW[t] !== 0) this.edge(bench, turn, tx, ty, false);
      if (world.building[t] !== 0) near.add(world.building[t]);
    }
    yield;
    for (const id of near) {
      const b = world.buildings[id - 1];
      drawRoof(world, b, upper);
      drawAwnings(b, upper);
      drawSigns(b, upper);
      yield;
    }
    for (const s of placed)
      (s.flags & FLAG.HIGH ? upper : base).stamp(s.sprite, s.pal, s.x, s.y, s.z, s.flags, s.owner);
    merge(base, C, Z);
    yield;
    if (upper.used) roofLayer(upper, chunk, world.buildings);
    else chunk.upC = chunk.upZ = chunk.upId = null;
    chunk.ready = true;
  }

  /**
   * A thing seen from one of the eight sides, baked the first time it is needed. `way` counts eighths of a turn: a
   * crate that lies a quarter turned looks from here like the straight one two sides further.
   */
  private stand(
    name: string,
    make: () => Vox,
    way: number,
    opts: BakeOptions = {},
  ): { sprite: Sprite; pal: Uint32Array } {
    let m = this.models.get(name);
    if (!m) {
      const vox = make();
      this.models.set(name, (m = { vox, pal: buildPalette(vox.slots) }));
    }
    const k = `${name}@${way % TURNS}${opts.shadow === false ? '^' : ''}`;
    let sprite = this.sprites.get(k);
    if (!sprite) this.sprites.set(k, (sprite = bake(m.vox, VIEW_ANGLES[way % TURNS], opts)));
    return { sprite, pal: m.pal };
  }

  private prop(p: Prop, turn: number): Placed | null {
    const make = PROP_MODELS[p.kind];
    if (!make) return null;
    const { building, buildings } = this.world;
    const roof = p.z > 0 && p.building !== 0 && p.z >= buildings[p.building - 1].height - 2;
    const indoor = building[(p.y >> 4) * MAP + (p.x >> 4)] !== 0;
    const rock = p.kind in ROCK_HEIGHTS;
    return {
      ...this.stand(`${p.kind}:${p.variant}`, () => make(p.variant), turn + p.rot * QUARTER, {
        shadow: p.z === 0,
        outline: !rock,
      }),
      x: p.x,
      y: p.y,
      z: p.z,
      flags: roof ? FLAG.HIGH : indoor ? FLAG.INDOOR : 0,
      owner: rock ? ROCK : NO_LINE,
    };
  }

  private edge({ base, upper }: Bench, turn: number, tx: number, ty: number, north: boolean): void {
    const w = this.world;
    const kind = (north ? w.edgeN : w.edgeW)[ty * MAP + tx];
    const make = FENCES[kind];
    if (!make) {
      drawEdge(w, base, upper, tx, ty, north, this.chalk);
      return;
    }
    const variant = (tx * 7 + ty * 13) % 5;
    const s = this.stand(`edge${kind}:${variant}`, () => make(variant), turn + (north ? QUARTER : 0));
    const x = north ? tx * TILE + 8 : tx * TILE;
    const y = north ? ty * TILE : ty * TILE + 8;
    base.stamp(s.sprite, s.pal, x, y, 0, 0);
  }

  /** Lists tiles whose contents can reach into the chunk. */
  private nearTiles(tiles: Int32Array, u0: number, v0: number, cos: number, sin: number): number {
    const a = bounds(cos, sin, u0 - 14, v0 - 14, u0 + CHUNK + 14, v0 + CHUNK + REACH);
    let n = 0;
    for (let ty = Math.max(0, Math.floor(a.y0 / TILE)); ty <= Math.min(MAP - 1, Math.floor(a.y1 / TILE)); ty++)
      for (let tx = Math.max(0, Math.floor(a.x0 / TILE)); tx <= Math.min(MAP - 1, Math.floor(a.x1 / TILE)); tx++) {
        const x = tx * TILE + 8;
        const y = ty * TILE + 8;
        const u = x * cos - y * sin;
        const v = (x * sin + y * cos) * TILT;
        if (u < u0 - 26 || u > u0 + CHUNK + 26 || v < v0 - 26 || v > v0 + CHUNK + REACH + 12) continue;
        tiles[n++] = ty * MAP + tx;
      }
    return n;
  }

  private *nearBlocks(u0: number, v0: number, cos: number, sin: number, margin: number): Generator<Block> {
    const a = bounds(cos, sin, u0 - margin, v0 - margin, u0 + CHUNK + margin, v0 + CHUNK + 170);
    for (let y = Math.max(0, a.y0 >> 7); y <= Math.min(31, a.y1 >> 7); y++)
      for (let x = Math.max(0, a.x0 >> 7); x <= Math.min(31, a.x1 >> 7); x++) {
        const b = this.blocks.get(y * 32 + x);
        if (b) yield b;
      }
  }

  /** Buildings that show in the chunk or throw their shadow into it. */
  private nearBuildings(u0: number, v0: number, cos: number, sin: number): Set<number> {
    const out = new Set<number>();
    for (const block of this.nearBlocks(u0, v0, cos, sin, 40))
      for (const i of block.buildings) {
        const b = this.world.buildings[i];
        const cx = (b.x + b.w / 2) * TILE;
        const cy = (b.y + b.l / 2) * TILE;
        const r = Math.hypot(b.w, b.l) * 8 + 16;
        const u = cx * cos - cy * sin;
        const v = (cx * sin + cy * cos) * TILT;
        if (u + r + SHADE < u0 || u - r > u0 + CHUNK || v + r < v0 || v - r - 90 > v0 + CHUNK) continue;
        out.add(b.id);
      }
    return out;
  }

  private *things(u0: number, v0: number, cos: number, sin: number): Generator<Prop> {
    for (const block of this.nearBlocks(u0, v0, cos, sin, 60))
      for (const i of block.props) {
        const p = this.world.props[i];
        // What hangs on a near wall would float in the air, because that wall is cut low.
        if (WALL_PROPS.has(p.kind) && FACE_X[p.rot] * sin + FACE_Y[p.rot] * cos <= 0.02) continue;
        const u = p.x * cos - p.y * sin;
        const v = (p.x * sin + p.y * cos) * TILT;
        if (u < u0 - 60 || u > u0 + CHUNK + 60 || v < v0 - 40 || v > v0 + CHUNK + 170) continue;
        yield p;
      }
  }
}

/** How far to the right the shadow of a house can reach. */
const SHADE = 24;

const FENCES: Partial<Record<number, (variant: number) => Vox>> = {
  [Edge.Fence]: S.fence,
  [Edge.Chain]: S.chain,
  [Edge.StoneWall]: S.stoneWall,
  [Edge.Hedge]: S.hedge,
  [Edge.Gate]: () => S.railGate(false),
  [Edge.GateOpen]: () => S.railGate(true),
};

/** The part of the map that lies under a rectangle of the view plane. */
function bounds(
  cos: number,
  sin: number,
  ua: number,
  va: number,
  ub: number,
  vb: number,
): { x0: number; y0: number; x1: number; y1: number } {
  const out = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const u of [ua, ub])
    for (const v of [va, vb]) {
      const w = v / TILT;
      out.x0 = Math.min(out.x0, u * cos + w * sin);
      out.x1 = Math.max(out.x1, u * cos + w * sin);
      out.y0 = Math.min(out.y0, -u * sin + w * cos);
      out.y1 = Math.max(out.y1, -u * sin + w * cos);
    }
  return out;
}

/** Lays all stains of these tiles into a chunk of fresh ground. */
function stainAll(
  decals: Decals,
  tiles: Int32Array,
  count: number,
  C: Uint32Array,
  u0: number,
  v0: number,
  cos: number,
  sin: number,
): void {
  for (let i = 0; i < count; i++) {
    const t = tiles[i];
    const spots = decals.tiles.get(t);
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
