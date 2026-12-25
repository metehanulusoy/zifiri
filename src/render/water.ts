import { BASE } from '../data/palette.ts';
import { Ground, MAP, TILE, type World } from '../world/grid.ts';
import { TILT } from './bake.ts';
import { FLAG, hex, shade } from './color.ts';
import { ROUGH, SOFT, WHITE } from './noise.ts';

/** Open water: ground that is always flooded. */
export const OPEN = FLAG.GROUND | 7;

const G = (FLAG.GROUND << 24) >>> 0;
const W = (OPEN << 24) >>> 0;
const water = (f: number, green = 0): number => {
  const ch = (shift: number): number =>
    Math.round(((BASE.water >> shift) & 255) * (1 - green) + ((BASE.teal >> shift) & 255) * green) << shift;
  return (hex(shade(ch(16) | ch(8) | ch(0), f)) | W) >>> 0;
};
/** From the deep to the shallows, then the foam on the shore and the shadow under a bank. */
const DEEP = [water(0.7), water(0.79), water(0.88), water(0.94, 0.16), water(0.98, 0.34)];
const FOAM = water(1.34, 0.3);
const SHADE = water(0.56);
/** A bank from its edge down to the water. */
const BANK = [0.86, 0.6, 0.46].map(f => (hex(shade(BASE.bark, f)) | G) >>> 0);

/** Every tile of water knows how far from the land it lies, in sixteenths of a tile, and whether it has a shore. */
const known = new WeakMap<World, Uint8Array>();
const FAR = 4;
const SHORE = 128;
function depths(w: World): Uint8Array {
  let out = known.get(w);
  if (out) return out;
  known.set(w, (out = new Uint8Array(MAP * MAP)));
  const at = (x: number, y: number): number =>
    x < 0 || y < 0 || x >= MAP || y >= MAP ? -1 : w.ground[y * MAP + x];
  for (let i = 0; i < MAP * MAP; i++) {
    const own = w.ground[i];
    // The borders are ragged: some water lies on tiles of the land.
    if (own !== Ground.Water && own !== Ground.Plank) {
      out[i] = SHORE;
      continue;
    }
    let near = FAR;
    let shore = 0;
    for (let dy = 1 - FAR; dy < FAR; dy++)
      for (let dx = 1 - FAR; dx < FAR; dx++) {
        const kind = at((i % MAP) + dx, ((i / MAP) | 0) + dy);
        if (kind < 0 || kind === Ground.Water) continue;
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) shore = SHORE;
        // A jetty stands in deep water: it has a shore, but no shallows.
        if (kind !== Ground.Plank) near = Math.min(near, Math.hypot(dx, dy));
      }
    out[i] = (near * 16) | shore;
  }
  return out;
}

/**
 * The colour of open water at a pixel of the world, with its bank and its shallows. `land` tells whether there is
 * ground at a place, `soft` and `dither` come from the painter of the ground.
 */
export function waterAt(
  w: World,
  x: number,
  y: number,
  cos: number,
  sin: number,
  land: (x: number, y: number) => boolean,
  soft: number,
  dither: number,
): number {
  const far = depths(w);
  const gx = x / TILE - 0.5;
  const gy = y / TILE - 0.5;
  const tx = Math.max(0, Math.min(MAP - 2, Math.floor(gx)));
  const ty = Math.max(0, Math.min(MAP - 2, Math.floor(gy)));
  const fx = gx - tx;
  const fy = gy - ty;
  const i = ty * MAP + tx;
  const deep = (k: number): number => far[k] & (SHORE - 1);
  const top = deep(i) + (deep(i + 1) - deep(i)) * fx;
  const low = deep(i + MAP) + (deep(i + MAP + 1) - deep(i + MAP)) * fx;
  const d = (top + (low - top) * fy) / 16;
  if ((far[(y >> 4) * MAP + (x >> 4)] & SHORE) !== 0) {
    // One pixel up the screen is so far away in the world. Behind it the bank stands out of the water.
    const ux = -sin / TILT;
    const uy = -cos / TILT;
    for (let k = 1; k <= BANK.length; k++) if (land(x + ux * k, y + uy * k)) return BANK[BANK.length - k];
    if (land(x + ux * 4, y + uy * 4)) return SHADE;
    const n = ((Math.floor(y) & 255) << 8) | (Math.floor(x) & 255);
    if (ROUGH[n] > 96 && (land(x + cos, y - sin) || land(x - cos, y + sin) || land(x - ux, y - uy))) return FOAM;
  }
  const t = 4.4 - d * 1.25 + (soft - 0.5) * 2.4 + dither;
  return DEEP[Math.max(0, Math.min(4, Math.floor(t)))];
}

/**
 * Low waves that swell and vanish again: short strokes whose ends hang down a little. For every pixel of a tile of 256:
 * when it lights up (lower byte) and for how long (upper byte), both in 256ths of a round.
 */
const ROUNDS = new Uint16Array(65536);
{
  const taken = new Uint8Array(65536);
  let q = 0;
  const next = (): number => WHITE[(q = (q + 7919) & 65535)] / 256;
  for (let k = 0; k < 1500; k++) {
    const half = 1 + Math.floor(next() * next() * 8);
    const cx = Math.floor(next() * 256);
    const cy = Math.floor(next() * 256);
    const start = next() * 256;
    // They come in flocks and leave calm water between them.
    let free = SOFT[(cy << 8) | cx] > 60 + next() * 130;
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -half - 3; dx <= half + 3; dx++)
        if (taken[(((cy + dy) & 255) << 8) | ((cx + dx) & 255)]) free = false;
    if (!free) continue;
    for (let dx = -half; dx <= half; dx++) {
      const down = half > 2 && Math.abs(dx) > half * 0.6 ? 1 : 0;
      const at = (((cy + down) & 255) << 8) | ((cx + dx) & 255);
      const late = Math.asin(Math.abs(dx) / (half + 1)) / (Math.PI / 2);
      const life = 40 + half * 14;
      taken[at] = 1;
      ROUNDS[at] =
        (Math.max(1, Math.round(life * (1 - late))) << 8) | (Math.round(start + (life * late) / 2) & 255);
    }
  }
}

/** The pixels of the tile that ever light up. */
export const WAVES = Uint16Array.from([...ROUNDS.keys()].filter(i => ROUNDS[i] !== 0));

/** Does a pixel of the view plane lie on the crest of a wave right now? `now` counts 256ths of a round. */
export function crest(u: number, v: number, now: number): boolean {
  const w = ROUNDS[((v & 255) << 8) | (u & 255)];
  // Every tile of the pattern is at another point of its round, so that nothing repeats at the same time.
  return ((now + (u >> 8) * 83 + (v >> 8) * 57 - (w & 255)) & 255) < w >> 8;
}
