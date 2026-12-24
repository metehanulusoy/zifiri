import type { Frame } from './frame.ts';
import type { LightMap } from './lightmap.ts';
import { FLAG } from './color.ts';
import { ROUGH, SOFT } from './noise.ts';

/** 4x4 ordered dithering matrix, values 0..15. */
export const BAYER = new Uint8Array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]);

/** Where a surface collects its light, in screen pixels: a wall is lit from the space in front of it. */
const FACE_DX = [0, -5, -4, 0, 4, 5, 0, 0];
const FACE_DY = [0, 1, 3, 4, 3, 1, 0, 0];
/** Room for looking left of and above the picture. */
const EDGE = 16;

const OX = new Int32Array(8 * 16);
const OY = new Int32Array(8 * 16);
for (let f = 0; f < 8; f++)
  for (let b = 0; b < 16; b++) {
    OX[f * 16 + b] = FACE_DX[f] + (BAYER[b] & 3) + EDGE;
    OY[f * 16 + b] = FACE_DY[f] + (BAYER[(b * 5 + 3) & 15] & 3) + EDGE;
  }

/** Three light levels travel in one number, ten bits each, so one addition dithers all of them. */
const FIELDS = 1 | (1 << 10) | (1 << 20);
const STEPS = 0x1f8 * FIELDS;
const DITHER = Int32Array.from(BAYER, b => b * FIELDS);
const STILL = new Int32Array(16);

export interface Mood {
  /** Ambient multipliers 0..255: open air, high surfaces, indoors. */
  sky: readonly number[];
  indoor: readonly number[];
  /** Glow of lit air, 0..255. Makes beams visible in the dark. */
  haze: number;
  /** 0..255 fog density and its colour. */
  fog: number;
  fogColor: readonly number[];
  /** 0..1 lightning flash. */
  flash: number;
  /** 0 dry to 6 flooded: how many puddles there are. */
  wet: number;
  /** 0..255 share of the open ground and the roofs that snow has covered. */
  snow: number;
}

/** What still water shows of the sky, before the daylight falls on it. */
const MIRROR = [0x9c, 0xb2, 0xc8] as const;

/** The light tables, one after the other: open ground, rooms, roofs, water. */
const TABLE = { SKY: 0, ROOM: 1, ROOF: 2, WATER: 3 } as const;
const TABLES = 4;

/** What a flag byte asks for beyond plain lighting. */
const PLAIN = 0;
const SNOWY = 1;
const RIM = 2;
const DEEP = 3;

/** Turns colour + height + light into the final picture. Everything visible passes through here. */
/** From here on lit snow gets brighter much more slowly. */
const KNEE = 196;
/** What a puddle gives back of the lit air above it: little on the whole, much on the crests of its ripples. */
const GLEAM = Uint8Array.from({ length: 512 }, (_, v) =>
  v < 256 ? Math.min(14, v >> 2) : Math.min(96, (v - 256) * 2),
);
const CREST = 256;

export class Compositor {
  private colOf = new Int32Array(0);
  private rowOf = new Int32Array(0);
  /** Light plus ambient per cell, ready for dithering; and the glow of the air on the way. */
  private light = new Int32Array(0);
  private air = new Int32Array(0);
  private target: Uint32Array = new Uint32Array(0);
  private signed: Int32Array = new Int32Array(0);
  private readonly fogOfZ = new Uint8Array(256);
  private readonly side = new Uint8Array(256);
  private readonly table = new Int32Array(256);
  private readonly extra = new Uint8Array(256);

  constructor() {
    for (let z = 0; z < 256; z++) this.fogOfZ[z] = Math.round(255 * Math.exp(-z / 26));
    for (let f = 0; f < 256; f++) this.side[f] = (f & FLAG.GROUND) !== 0 ? 0 : (f & 7) << 4;
  }

  private places(f: Frame, lm: LightMap, u0: number, v0: number): void {
    if (this.colOf.length !== f.w + EDGE * 2) this.colOf = new Int32Array(f.w + EDGE * 2);
    if (this.rowOf.length !== f.h + 256 + EDGE * 2) this.rowOf = new Int32Array(f.h + 256 + EDGE * 2);
    const { cell } = lm;
    for (let x = 0; x < this.colOf.length; x++) {
      const c = Math.floor((x - EDGE + u0) / cell) - lm.cellU;
      this.colOf[x] = c < 0 ? 0 : c >= lm.cols ? lm.cols - 1 : c;
    }
    for (let y = 0; y < this.rowOf.length; y++) {
      const r = Math.floor((y - EDGE + v0) / cell) - lm.cellV;
      this.rowOf[y] = (r < 0 ? 0 : r >= lm.rows ? lm.rows - 1 : r) * lm.cols;
    }
  }

  /** Works out per flag byte which light table it reads and whether water or snow changes it. */
  private rules(mood: Mood, cells: number): void {
    const { HIGH, INDOOR, GROUND, GLOW, SHADE } = FLAG;
    for (let fl = 0; fl < 256; fl++) {
      const flat = (fl & GROUND) !== 0;
      const level = fl & 7;
      let extra = PLAIN;
      let table: number = (fl & INDOOR) !== 0 ? TABLE.ROOM : (fl & HIGH) !== 0 ? TABLE.ROOF : TABLE.SKY;
      if (fl < GLOW) {
        if (mood.snow > 0 && (fl & INDOOR) === 0) {
          if (flat ? level !== 7 : (fl & (7 | SHADE)) === 0) extra = SNOWY;
        } else if (flat && level !== 0 && (level <= mood.wet || level === 7)) {
          extra = level === mood.wet ? RIM : DEEP;
          if (table === TABLE.SKY) table = TABLE.WATER;
        }
      }
      this.extra[fl] = extra;
      this.table[fl] = table * cells;
    }
  }

  /** Adds the ambient light to every cell. `lit` is false when no lamp burns anywhere in the picture. */
  private mix(lm: LightMap, mood: Mood, lit: boolean, cells: number): void {
    if (this.light.length !== cells * TABLES) {
      this.light = new Int32Array(cells * TABLES);
      this.air = new Int32Array(cells * TABLES);
    }
    const lift = mood.flash * 200;
    const sky = [mood.sky[0] + lift, mood.sky[1] + lift, mood.sky[2] + lift];
    const { R, G, B, roofR, roofG, roofB } = lm;
    this.fill(TABLE.SKY, cells, sky, lit ? [R, G, B] : null, 256, mood.haze);
    this.fill(TABLE.ROOM, cells, mood.indoor, lit ? [R, G, B] : null, 256, mood.haze);
    this.fill(TABLE.ROOF, cells, sky, lit && lm.roofs ? [roofR, roofG, roofB] : null, 256, mood.haze);
    // Water throws a lamp's light away from the eye: lit ground around it, a dark hole in it.
    this.fill(TABLE.WATER, cells, sky, lit ? [R, G, B] : null, 104, mood.haze);
  }

  private fill(
    table: number,
    cells: number,
    ambient: readonly number[],
    lamps: readonly Uint8Array[] | null,
    share: number,
    haze: number,
  ): void {
    const { light, air } = this;
    const at = table * cells;
    const base = ready(ambient[0]) | (ready(ambient[1]) << 10) | (ready(ambient[2]) << 20);
    light.fill(base, at, at + cells);
    air.fill(0, at, at + cells);
    if (!lamps) return;
    const [R, G, B] = lamps;
    const [ar, ag, ab] = ambient;
    for (let i = 0, o = at; i < cells; i++, o++) {
      const r = R[i];
      const g = G[i];
      const b = B[i];
      if ((r | g | b) === 0) continue;
      light[o] =
        READY[(ar + ((r * share) >> 8)) | 0] |
        (READY[(ag + ((g * share) >> 8)) | 0] << 10) |
        (READY[(ab + ((b * share) >> 8)) | 0] << 20);
      air[o] = ((r * haze) >> 8) | (((g * haze) >> 8) << 8) | (((b * haze) >> 8) << 16);
    }
  }

  /** Full daylight without lamps and weather: the picture is already right, only the flags must go. */
  private plain(f: Frame, out: Uint32Array, x0: number, y0: number, x1: number, y1: number): void {
    const { C, w, stride } = f;
    for (let y = y0; y < y1; y++) {
      let i = f.origin + y * stride + x0;
      let o = y * w + x0;
      for (let x = x0; x < x1; x++) out[o++] = C[i++] | 0xff000000;
    }
  }

  /** Lights the whole frame, or only the given box when a single thing has to be redrawn. */
  run(
    f: Frame,
    lm: LightMap,
    mood: Mood,
    u0: number,
    v0: number,
    time: number,
    out: Uint32Array,
    needLight: boolean,
    x0 = 0,
    y0 = 0,
    x1 = f.w,
    y1 = f.h,
  ): void {
    const bright = mood.sky[0] >= 255 && mood.sky[1] >= 255 && mood.sky[2] >= 255;
    if (bright && !needLight && mood.fog === 0 && mood.wet === 0 && mood.snow === 0) {
      this.plain(f, out, x0, y0, x1, y1);
      return;
    }
    const cells = lm.cols * lm.rows;
    // A box is a second look at the same frame; its tables are still good.
    if (x1 - x0 === f.w && y1 - y0 === f.h) {
      this.places(f, lm, u0, v0);
      this.rules(mood, cells);
      this.mix(lm, mood, needLight, cells);
    }
    this.shade(f, mood, u0, v0, time, out, bright ? STILL : DITHER, x0, y0, x1, y1);
    if (mood.fog > 0) this.fog(f, lm, mood, u0, v0, time, out, x0, y0, x1, y1);
  }

  private shade(
    f: Frame,
    mood: Mood,
    u0: number,
    v0: number,
    time: number,
    out: Uint32Array,
    dither: Int32Array,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void {
    const { I, Z, w, stride } = f;
    if (this.target !== out) {
      this.target = out;
      this.signed = new Int32Array(out.buffer);
    }
    const { colOf, rowOf, light, air, side, table, extra, signed } = this;
    const { GLOW } = FLAG;
    const bx = ((u0 % 4) + 4) % 4;
    const by = ((v0 % 4) + 4) % 4;
    const { snow } = mood;
    const ripple = Math.floor(time * 5) * 41;
    const sway = Math.floor(time * 5) * 3;
    for (let y = y0; y < y1; y++) {
      let i = f.origin + y * stride + x0;
      let o = y * w + x0;
      const br = ((y + by) & 3) << 2;
      for (let x = x0; x < x1; x++, i++, o++) {
        let c = I[i];
        const fl = c >>> 24;
        const b = br | ((x + bx) & 3);
        const k = side[fl] | b;
        const cell = (rowOf[(y + Z[i] + OY[k]) | 0] + colOf[(x + OX[k]) | 0] + table[fl]) | 0;
        const more = extra[fl];
        if (more === SNOWY) c = snowed(c, fl, x + u0, y + Z[i] + v0, b, snow);
        else if (more !== PLAIN) c = water(c, x + u0, y + v0, more === RIM ? 96 : 72, ripple);
        let r = c & 255;
        let g = (c >> 8) & 255;
        let bl = (c >> 16) & 255;
        if (fl < GLOW) {
          const l = (light[cell] + dither[b]) & STEPS;
          r = Math.imul(r, l & 1023) >> 8;
          g = Math.imul(g, (l >> 10) & 1023) >> 8;
          bl = Math.imul(bl, l >> 20) >> 8;
        }
        const h = air[cell];
        if (h !== 0) {
          r += h & 255;
          g += (h >> 8) & 255;
          bl += h >> 16;
        }
        if (more >= RIM) {
          // Lamps stand on their heads in the water.
          const far = air[rowOf[Math.max(0, y - 4 + EDGE)] + colOf[x + EDGE]];
          if (far !== 0) {
            // Short flat strokes that drift: every second row, each row on its own.
            const row = y + v0;
            const n = (row & 1) === 0 ? SOFT[(((row * 37) & 255) << 8) | (((x + u0) * 3 + sway) & 255)] : 0;
            const at = n > 158 ? CREST : 0;
            r += GLEAM[at | (far & 255)];
            g += GLEAM[at | ((far >> 8) & 255)];
            bl += GLEAM[at | (far >> 16)];
          }
        } else if (more === SNOWY) {
          // Snow in a beam is bright, but its drifts and tracks stay visible.
          if (r > KNEE) r = KNEE + (((r - KNEE) * 5) >> 4);
          if (g > KNEE) g = KNEE + (((g - KNEE) * 5) >> 4);
          if (bl > KNEE) bl = KNEE + (((bl - KNEE) * 5) >> 4);
        }
        if (r > 255) r = 255;
        if (g > 255) g = 255;
        if (bl > 255) bl = 255;
        signed[o] = 0xff000000 | (bl << 16) | (g << 8) | r;
      }
    }
  }

  /** Lays fog over the finished picture: thick on the ground, thin at the roofs, glowing around lamps. */
  private fog(
    f: Frame,
    lm: LightMap,
    mood: Mood,
    u0: number,
    v0: number,
    time: number,
    out: Uint32Array,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): void {
    const { C, Z, w, stride } = f;
    const { colOf, rowOf, fogOfZ } = this;
    const { R, G, B } = lm;
    const bx = ((u0 % 4) + 4) % 4;
    const by = ((v0 % 4) + 4) % 4;
    const drift = Math.floor(time * 7);
    const [fr, fg, fb] = mood.fogColor;
    // Lamps make the fog glow, but only where the day has left it dark.
    const [dr, dg, db] = [255 - fr, 255 - fg, 255 - fb];
    for (let y = y0; y < y1; y++) {
      let i = f.origin + y * stride + x0;
      let o = y * w + x0;
      const br = ((y + by) & 3) << 2;
      for (let x = x0; x < x1; x++, i++, o++) {
        const z = Z[i];
        const n = SOFT[((((y + z + v0) >> 1) & 255) << 8) | (((x + u0 + drift) >> 1) & 255)];
        let a = (mood.fog * (96 + n) * fogOfZ[z]) >> 16;
        // Only a breath of it finds its way under a roof.
        if (((C[i] >>> 24) & FLAG.INDOOR) !== 0) a >>= 2;
        a += BAYER[br | ((x + bx) & 3)];
        a = a > 224 ? 224 : a & 0xf0;
        if (a === 0) continue;
        const cell = rowOf[y + z + EDGE] + colOf[x + EDGE];
        const c = out[o];
        const r = c & 255;
        const g = (c >>> 8) & 255;
        const bl = (c >>> 16) & 255;
        const r2 = r + (((fr + ((lamp(R[cell]) * dr) >> 9) - r) * a) >> 8);
        const g2 = g + (((fg + ((lamp(G[cell]) * dg) >> 9) - g) * a) >> 8);
        const b2 = bl + (((fb + ((lamp(B[cell]) * db) >> 9) - bl) * a) >> 8);
        out[o] = 0xff000000 | (b2 << 16) | (g2 << 8) | r2;
      }
    }
  }
}

/** Light in the fog, at most twice the brightness of one lamp. */
const lamp = (v: number): number => (v > 460 ? 460 : v);

/** Light level to table entry: centred for the dithering, and a little over full so that white stays white. */
const READY = Uint32Array.from({ length: 1024 }, (_, v) => (v >= 248 ? 252 : Math.max(0, v - 8)));
const ready = (v: number): number => READY[Math.max(0, Math.min(1023, v | 0))];

/** The colour of a surface that snow may have covered. `gy` follows the height, so drifts stay on their roofs. */
function snowed(c: number, fl: number, gx: number, gy: number, b: number, snow: number): number {
  const n = (((gy * 2) & 255) << 8) | (gx & 255);
  if (((SOFT[n] * 3 + ROUGH[n]) >> 2) + BAYER[b] - 8 >= snow) return c;
  const shaded = (fl & FLAG.GROUND) !== 0 && (fl & FLAG.SHADE) !== 0;
  const dim = shaded ? 58 : ROUGH[n] + BAYER[b] * 3 > 176 ? 14 : 0;
  return ((0xf6 - (dim >> 1)) << 16) | ((0xec - dim) << 8) | (0xe8 - dim);
}

/** Still water: a dark mirror of the sky with a pale rim, and a glint here and there. */
function water(c: number, gx: number, gy: number, m: number, ripple: number): number {
  const spark = ((gx * 29 + gy * 83 + ripple) & 255) < 2 ? 60 : 0;
  const r = (((c & 255) * (200 - m)) >> 8) + ((MIRROR[0] * m) >> 8) + spark;
  const g = ((((c >>> 8) & 255) * (200 - m)) >> 8) + ((MIRROR[1] * m) >> 8) + spark;
  const b = ((((c >>> 16) & 255) * (208 - m)) >> 8) + ((MIRROR[2] * m) >> 8) + spark;
  return (b << 16) | (g << 8) | r;
}
