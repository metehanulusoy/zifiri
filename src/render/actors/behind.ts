import type { Sprite } from '../bake.ts';
import type { Camera } from '../camera.ts';
import { ALIVE, FACE, FLAG, hex } from '../color.ts';
import type { Surface } from '../font.ts';
import type { Box } from '../hud/edges.ts';
import type { Frame, Hero } from '../frame.ts';
import { blend, INK, paint } from '../hud/ink.ts';

/**
 * Why somebody is shown behind a roof. Red is after the player and lilac looks for him, like "!" and "?". Gold is a
 * thing that he can use.
 */
export const Shade = {
  Hunts: 0,
  Seeks: 1,
  Roams: 2,
  Sleeps: 3,
  Friend: 4,
  Struck: 5,
  Reach: 6,
  Thing: 7,
} as const;

/** The line around the figure and what fills every other pixel of it, by shade. */
const TONES = [
  [0xff6a55, 0x6e1826],
  [0xc9c3ea, 0x443e6a],
  [0x9a92b4, 0x322d48],
  [0x6c667e, 0x262236],
  [0x8dbb66, 0x2b4630],
  [0xf4ead0, 0xf4ead0],
  [0xf4ead0, 0x8a2430],
  [0xf0c05a, 0x5a3c1c],
].map(pair => pair.map(c => (hex(c) | ((FLAG.GLOW | FACE.S) << 24)) >>> 0));

/** From this share on a figure counts as hidden, and a thing. The upper part counts twice. */
const HIDDEN = 0.5;
const HIDDEN_THING = 0.8;

/** So many are shown at once. Whoever has as many around him does not look at those further away. */
const MOST = 48;

const KIND = (ALIVE | FLAG.GROUND) << 24;
const BODY = ALIVE << 24;

interface Figure {
  sprite: Sprite;
  pal: Uint32Array;
  /** Where he stands, and where that is on the picture. */
  x: number;
  y: number;
  left: number;
  top: number;
  lift: number;
  shade: number;
  /** Nobody can look into his room, so he is not drawn there at all. */
  whole: boolean;
}

/**
 * Shows through roofs, walls and trees whoever matters in a fight: a flat shape with a clear line and open eyes. Who
 * that is decides `horde.ts`; here it is only looked up how much of him the picture hides.
 */
export class Behind {
  private readonly all: Figure[] = [];
  private readonly list: Figure[] = [];
  private n = 0;
  /** The shapes on top of each other, before they go into the picture: nearer ones cover those behind them. */
  private over = new Uint32Array(0);
  /** From where to where something lies in each row of it. */
  private from = new Int32Array(0);
  private to = new Int32Array(0);
  /** What everybody covers who is on his feet. Words keep clear of them. */
  readonly bodies: Box[] = [];

  begin(): void {
    this.n = 0;
    this.bodies.length = 0;
  }

  /** So many were hidden in the last picture. */
  get shown(): number {
    return this.list.length;
  }

  add(sprite: Sprite, pal: Uint32Array, x: number, y: number, lift: number, shade: number, whole = false): void {
    let q = this.all[this.n];
    if (!q) this.all.push((q = { sprite, pal, x, y, left: 0, top: 0, lift, shade, whole }));
    this.n++;
    q.sprite = sprite;
    q.pal = pal;
    q.x = x;
    q.y = y;
    q.lift = lift;
    q.shade = shade;
    q.whole = whole;
  }

  /** Comes after the roofs and before the light: the shapes need no lamp, but fog still lies over them. */
  draw(f: Frame, cam: Camera): void {
    const { all, list, bodies } = this;
    list.length = 0;
    for (let i = 0; i < this.n; i++) {
      const q = all[i];
      const { sprite: s } = q;
      q.left = Math.floor(cam.sx(q.x, q.y)) + s.ox;
      q.top = Math.floor(cam.sy(q.x, q.y)) + s.oy - q.lift;
      if (!f.fits(s, q.left, q.top)) continue;
      if (q.shade !== Shade.Sleeps && q.shade !== Shade.Thing)
        bodies.push([q.left, q.top, q.left + s.w, q.top + s.h]);
      if (q.whole || covered(f, q)) list.push(q);
    }
    if (list.length === 0) return;
    const { C } = f;
    // A screen that was turned has as many pixels as before, but not as many rows.
    if (this.over.length !== C.length || this.from.length !== f.h) {
      this.over = new Uint32Array(C.length);
      this.from = new Int32Array(f.h).fill(f.w);
      this.to = new Int32Array(f.h);
    }
    if (list.length > MOST) {
      const far = (q: Figure): number =>
        q.shade < Shade.Friend ? Math.abs(q.x - cam.midX) + Math.abs(q.y - cam.midY) : 0;
      list.sort((a, b) => far(a) - far(b));
      list.length = MOST;
    }
    list.sort((a, b) => a.top + a.sprite.h - b.top - b.sprite.h);
    for (const q of list) this.stamp(f, q);
    const { over, from, to } = this;
    const { stride, origin } = f;
    for (let y = 0; y < f.h; y++) {
      const row = origin + y * stride;
      for (let o = row + from[y], end = row + to[y]; o < end; o++) {
        if (over[o] === 0) continue;
        C[o] = over[o];
        over[o] = 0;
      }
      from[y] = f.w;
      to[y] = 0;
    }
  }

  private stamp(f: Frame, q: Figure): void {
    const { over } = this;
    const { sprite: s, pal, left, top, lift, whole } = q;
    const { idx, z, from, to } = s;
    const { C, Z, stride, origin, w, h } = f;
    const [line, body] = TONES[q.shade];
    for (let j = Math.max(0, -top); j < s.h && top + j < h; j++) {
      const row = origin + (top + j) * stride + left;
      const at = j * s.w;
      // The grain sticks to the figure. On the screen it would crawl over everybody who walks.
      const odd = j + s.ox + s.oy;
      const start = Math.max(from[j], -left);
      const end = Math.min(to[j], w - left);
      if (start >= end) continue;
      this.from[top + j] = Math.min(this.from[top + j], left + start);
      this.to[top + j] = Math.max(this.to[top + j], left + end);
      for (let i = start; i < end; i++) {
        const c = idx[at + i];
        const o = row + i;
        if (c === 0 || (!whole && (z[at + i] + lift >= Z[o] || (C[o] & KIND) === BODY))) continue;
        over[o] = c === 1 ? line : pal[c] >>> 31 !== 0 ? pal[c] : ((i + odd) & 1) === 0 ? body : 0;
      }
    }
  }
}

/**
 * Is most of a figure behind something that stands there? Only every ninth pixel is asked, and none at all when the
 * middle of it is free: there may be hundreds of them, and nearly all stand in the open.
 */
function covered(f: Frame, { sprite: s, left, top, lift, shade }: Figure): boolean {
  const { C, Z, stride, origin } = f;
  const { idx, z, from, to, w, h } = s;
  let any = false;
  for (let k = 1; k < 4 && !any; k++) {
    const j = (h * k) >> 2;
    const i = (from[j] + to[j]) >> 1;
    const o = origin + (top + j) * stride + left + i;
    any = z[j * w + i] + lift < Z[o] && (C[o] & KIND) !== BODY;
  }
  if (!any) return false;
  let all = 0;
  let gone = 0;
  for (let j = 1; j < h; j += 3) {
    const row = origin + (top + j) * stride + left;
    const weight = j * 3 < h ? 2 : 1;
    for (let i = from[j]; i < to[j]; i += 3) {
      if (idx[j * w + i] === 0) continue;
      all += weight;
      const o = row + i;
      if (z[j * w + i] + lift < Z[o] && (C[o] & KIND) !== BODY) gone += weight;
    }
  }
  return gone > 0 && gone >= all * (shade === Shade.Thing ? HIDDEN_THING : HIDDEN);
}

const GHOST = paint(0xf4ead0);
/** Pixels of the player's sprite that something hides. */
const gone: number[] = [];

/**
 * Behind a wall or a tree the player himself stays visible as a golden shape, the clearer the more of him is hidden.
 * It goes into his own layer, whose corner lies at `x0`, `y0` of the picture; his feet stand at `px`, `py` of it.
 */
export function through(
  f: Frame,
  hero: Hero,
  out: Surface,
  s: Sprite,
  px: number,
  py: number,
  x0: number,
  y0: number,
  lift: number,
): void {
  const { C, Z, stride, origin } = f;
  gone.length = 0;
  let all = 0;
  for (let j = 0; j < s.h; j++) {
    const y = py + s.oy + j;
    if (y < 0 || y >= hero.h) continue;
    for (let i = s.from[j]; i < s.to[j]; i++) {
      const at = j * s.w + i;
      const x = px + s.ox + i;
      if (s.idx[at] === 0 || x < 0 || x >= hero.w) continue;
      all++;
      if (s.z[at] + lift < Z[origin + (y0 + y) * stride + x0 + x]) gone.push(at);
    }
  }
  // A chair in front of his knees is no reason for a bright line.
  const clear = Math.min(1, Math.max(0, gone.length / all - 0.2) / 0.25);
  for (const at of gone) {
    const i = at % s.w;
    const j = (at - i) / s.w;
    const line = s.idx[at] === 1;
    const x = px + s.ox + i;
    const y = py + s.oy + j;
    // Behind a body only his outline shows, or the crowd in front would turn into a net.
    const body = (C[origin + (y0 + y) * stride + x0 + x] & KIND) === BODY;
    if (!line && (body || ((i + j + s.ox + s.oy) & 1) === 1)) continue;
    const share = body ? 96 : Math.round(96 + clear * (line ? 128 : 64));
    hero.px[y * hero.w + x] = blend(out.px[(y0 + y) * out.w + x0 + x], line ? GHOST : INK.gold, share);
  }
}
