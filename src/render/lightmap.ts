import { LIGHT_RULE } from '../data/zombies.ts';
import { TILT } from './bake.ts';

const RAYS = 512;
const FALL_STEPS = 1024;

export interface Light {
  x: number;
  y: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  /** Direction and half-angle cosines for cones; cosOuter = -2 means a round light. */
  dirX: number;
  dirY: number;
  cosOuter: number;
  cosInner: number;
  /** Whether walls stop it. */
  shadows: boolean;
  /** Shines on roofs instead of the ground. */
  high?: boolean;
  /** Does not add up: it shows only where it is stronger than what is there already. */
  most?: boolean;
  /** How it fades with the distance; without one a soft round glow. */
  fall?: Float32Array | null;
}

/** Casts a ray through the world and returns the distance to the first opaque wall. */
export type RayCaster = (x: number, y: number, dx: number, dy: number, max: number) => number;

const roundFall = new Float32Array(FALL_STEPS + 1);
for (let i = 0; i <= FALL_STEPS; i++) {
  const d = Math.sqrt(i / FALL_STEPS);
  roundFall[i] = (1 - d) * (1 - d) * (1 + 1.6 * d);
}

const ruled = new Map<number, Float32Array>();

/** Brightness of the picture: at the end of what the rule calls bright, in the middle of the lamp, and of a fire. */
const GLOW = { rim: 0.38, core: 0.68, after: 0.27, fire: 0.42 } as const;

/**
 * Brightness of a lamp the rules know, by its peak level. Where the rule says "bright" the picture is clearly
 * brighter, with a visible edge at exactly that distance: the player must see where zombies slow down. Even the
 * middle of a floodlight stays well below daylight, or the night would lose its colours.
 */
export function ruleFall(peak: number): Float32Array {
  let out = ruled.get(peak);
  if (!out) {
    out = new Float32Array(FALL_STEPS + 1);
    const { bright } = LIGHT_RULE;
    const dim = peak >= bright ? GLOW.after : GLOW.fire;
    for (let i = 0; i <= FALL_STEPS; i++) {
      const q = i / FALL_STEPS;
      const level = peak * (1 - 0.85 * q);
      const edge = Math.min(1, (1 - Math.sqrt(q)) / 0.14);
      out[i] =
        level >= bright
          ? GLOW.rim + ((GLOW.core - GLOW.rim) * (level - bright)) / (1 - bright)
          : dim * Math.pow(level / bright, 1.4) * edge;
    }
    ruled.set(peak, out);
  }
  return out;
}

/** How bright the border of a beam is beside its middle, and over which part of the way inwards that changes. */
const BEAM = { side: 0.62, within: 0.7 } as const;

/** Light is computed on a coarse grid lying on the ground, then looked up per pixel with dithering. */
export class LightMap {
  /** Pixels per cell: 2 gives cleaner edges, 4 is cheaper. */
  cell = 2;
  cols = 0;
  rows = 0;
  /** View-plane position of cell (0, 0), in cells. */
  cellU = 0;
  cellV = 0;
  R = new Uint8Array(0);
  G = new Uint8Array(0);
  B = new Uint8Array(0);
  /** The same for roofs and other high surfaces: signs, fires and blasts reach them, lamps on the ground do not. */
  roofR = new Uint8Array(0);
  roofG = new Uint8Array(0);
  roofB = new Uint8Array(0);
  /** Whether any light has reached the roofs in this frame. */
  roofs = false;
  private readonly polar = new Float32Array(RAYS + 1);
  private cos = 1;
  private sin = 0;

  /** Prepares for a frame whose top-left pixel is (u0, v0) on the view plane. Cell 0 stays dark. */
  begin(u0: number, v0: number, w: number, h: number, angle: number): void {
    const { cell } = this;
    const cols = Math.ceil(w / cell) + 8;
    const rows = Math.ceil((h + 72) / cell) + 8;
    if (cols !== this.cols || rows !== this.rows) {
      this.cols = cols;
      this.rows = rows;
      this.R = new Uint8Array(cols * rows);
      this.G = new Uint8Array(cols * rows);
      this.B = new Uint8Array(cols * rows);
      this.roofR = new Uint8Array(cols * rows);
      this.roofG = new Uint8Array(cols * rows);
      this.roofB = new Uint8Array(cols * rows);
    }
    this.cellU = Math.floor(u0 / cell) - 3;
    this.cellV = Math.floor(v0 / cell) - 3;
    this.cos = Math.cos(angle);
    this.sin = Math.sin(angle);
    this.R.fill(0);
    this.G.fill(0);
    this.B.fill(0);
    if (this.roofs) {
      this.roofR.fill(0);
      this.roofG.fill(0);
      this.roofB.fill(0);
    }
    this.roofs = false;
  }

  add(l: Light, cast: RayCaster | null): void {
    const { cos, sin, cols, rows, polar, cell } = this;
    const R = l.high ? this.roofR : this.R;
    const G = l.high ? this.roofG : this.G;
    const B = l.high ? this.roofB : this.B;
    // Work in the unsquashed view plane: rotated like the screen, but with real distances.
    const lu = l.x * cos - l.y * sin;
    const lw = l.x * sin + l.y * cos;
    const c0 = Math.max(1, Math.floor((lu - l.radius) / cell) - this.cellU);
    const c1 = Math.min(cols - 1, Math.ceil((lu + l.radius) / cell) - this.cellU);
    const r0 = Math.max(1, Math.floor(((lw - l.radius) * TILT) / cell) - this.cellV);
    const r1 = Math.min(rows - 1, Math.ceil(((lw + l.radius) * TILT) / cell) - this.cellV);
    if (c0 > c1 || r0 > r1) return;
    if (l.high) this.roofs = true;
    const shadows = l.shadows && cast !== null;
    if (shadows) this.castPolar(l, cast!);
    const cone = l.cosOuter > -1;
    const du = l.dirX * cos - l.dirY * sin;
    const dw = l.dirX * sin + l.dirY * cos;
    const span = cone ? 1 / Math.max(0.001, l.cosInner - l.cosOuter) : 0;
    const rise = cone ? (1 - BEAM.side) / ((1 - l.cosOuter) * BEAM.within) : 0;
    const scale = FALL_STEPS / (l.radius * l.radius);
    const fall = l.fall ?? roundFall;
    const most = l.most === true;
    for (let j = r0; j <= r1; j++) {
      const y = ((j + this.cellV + 0.5) * cell) / TILT - lw;
      const row = j * cols;
      for (let i = c0; i <= c1; i++) {
        const x = (i + this.cellU + 0.5) * cell - lu;
        const d2 = x * x + y * y;
        const q = d2 * scale;
        if (q >= FALL_STEPS) continue;
        let v = fall[q | 0];
        const d = Math.sqrt(d2);
        if (cone) {
          const off = x * du + y * dw - l.cosOuter * d;
          if (off <= 0) continue;
          if (off * span < d) v *= (off * span) / d;
          // The edge of the beam is where the rule has it, but the light gathers in the middle.
          const m = BEAM.side + (off * rise) / (d + 1e-3);
          if (m < 1) v *= m;
        }
        if (shadows && d > 6) {
          const reach = polar[pseudo(x, y)];
          if (d > reach + 4) continue;
          if (d > reach - 4) v *= (reach + 4 - d) * 0.125;
        }
        const o = row + i;
        const r = most ? Math.max(R[o], v * l.r) : R[o] + v * l.r;
        const g = most ? Math.max(G[o], v * l.g) : G[o] + v * l.g;
        const b = most ? Math.max(B[o], v * l.b) : B[o] + v * l.b;
        R[o] = r > 255 ? 255 : r;
        G[o] = g > 255 ? 255 : g;
        B[o] = b > 255 ? 255 : b;
      }
    }
  }

  private castPolar(l: Light, cast: RayCaster): void {
    const { polar, cos, sin } = this;
    for (let k = 0; k < RAYS; k++) {
      const t = ((k + 0.5) / RAYS) * 4;
      let x: number;
      let y: number;
      if (t < 1) {
        x = 1 - t;
        y = t;
      } else if (t < 2) {
        x = 1 - t;
        y = 2 - t;
      } else if (t < 3) {
        x = t - 3;
        y = 2 - t;
      } else {
        x = t - 3;
        y = t - 4;
      }
      const n = 1 / Math.sqrt(x * x + y * y);
      x *= n;
      y *= n;
      polar[k] = cast(l.x, l.y, x * cos + y * sin, -x * sin + y * cos, l.radius);
    }
    polar[RAYS] = polar[0];
  }
}

/** Diamond angle: grows with the real angle, costs one division. */
function pseudo(x: number, y: number): number {
  let t: number;
  if (y >= 0) t = x >= 0 ? y / (x + y) : 1 - x / (y - x);
  else t = x < 0 ? 2 - y / (-x - y) : 3 + x / (x - y);
  return (t * (RAYS / 4)) | 0;
}
