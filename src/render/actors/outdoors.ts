import { hash2f } from '../../core/rng.ts';
import type { Color } from '../../data/palette.ts';
import { CHOP, CHOP_KINDS, type ChopKind, type ForageKind } from '../../data/nature.ts';
import { Ev } from '../../sim/bus.ts';
import { findsNear, floatOf } from '../../sim/nature.ts';
import type { Sim } from '../../sim/sim.ts';
import type { Camera } from '../camera.ts';
import { Bit, CHIPS, type Particles } from '../fx/particles.ts';
import { PROP_MODELS } from '../models/props.ts';
import { Vox } from '../vox.ts';
import type { Cast } from './cast.ts';
import type { Library } from './library.ts';

/** Pictures of a tree on its way down; the first one stands, the last one lies. */
const STEPS = 9;
/** Seconds the tree still lies there before only the wood is left. */
const LIES = 0.5;
/** So far from the middle of the picture small finds are looked for. */
const FINDS = 320;

interface Falling {
  kind: ChopKind;
  variant: number;
  x: number;
  y: number;
  angle: number;
  t: number;
}

/** A standing model tipped over towards +x, hinged where the trunk leaves the ground. */
export function tipped(v: Vox, tilt: number): Vox {
  if (tilt <= 0) return v;
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const mid = v.w >> 1;
  const reach = Math.ceil(v.h * s + mid * c);
  // The crown keeps the trunk a little off the ground.
  const up = 4 * s;
  const out = new Vox(reach * 2 + 1, v.l, Math.ceil(v.h * c + mid * s + up) + 1);
  out.slots.push(...v.slots);
  for (let z = 0; z < out.h; z++)
    for (let x = 0; x < out.w; x++) {
      const dx = x - reach;
      const dz = z - up;
      const i = Math.round(dx * c - dz * s) + mid;
      const k = Math.round(dx * s + dz * c);
      if (i < 0 || k < 0 || i >= v.w || k >= v.h) continue;
      for (let y = 0; y < v.l; y++) {
        const color = v.get(i, y, k);
        if (color) out.put(x, y, z, color);
      }
    }
  return out;
}

/** Rod, line and float in one piece; it starts in the hands and points at the float. `pull` 2 is a bite. */
function tackle(far: number, pull: 0 | 1 | 2): Vox {
  const v = new Vox(far * 2 + 5, 5, 31);
  const at = far + 2;
  const tip = Math.min(20, far - 4);
  const top = pull === 2 ? 23 : 28;
  const bend = at + Math.round(tip * 0.6);
  v.line(at + 4, 2, 9, bend, 2, 21, v.color('bark')).line(bend, 2, 21, at + tip, 2, top, v.color('oak'));
  // The line sags while nothing bites and is straight as soon as something does.
  const line = v.color('sky');
  const sag = pull === 2 ? 0 : 6;
  for (let i = 1; i < 40; i++) {
    const t = i / 40;
    const z = top * (1 - t) + 2 * t - Math.sin(t * Math.PI) * sag;
    v.put(Math.round(at + tip + (far - 1 - tip) * t), 2, Math.max(1, Math.round(z)), line);
  }
  if (pull < 2) v.pill(at + far - 1, 1, 0, 3, 3, 2 - pull, v.color('snow'));
  v.pill(at + far - 1, 1, pull < 2 ? 2 - pull : 0, 3, 3, pull < 2 ? 2 : 1, v.color('red'));
  return v;
}

const FRUIT: Record<ForageKind, readonly [Color, Color, Color]> = {
  tree: ['wood', 'oak', 'lime'],
  fruitTree: ['red', 'coral', 'brick'],
  kale: ['leaf', 'lime', 'moss'],
  corn: ['gold', 'mustard', 'lime'],
  pumpkins: ['orange', 'mustard', 'leaf'],
  beanPoles: ['lime', 'mint', 'leaf'],
};

/** Chestnuts and fruit lie on the ground; what grows in a bed shows on the plant, on the side that is seen. */
const PLACE: Record<ForageKind, readonly [number, number]> = {
  tree: [0, 0],
  fruitTree: [9, 0],
  kale: [5, 7],
  corn: [6, 15],
  pumpkins: [8, 1],
  beanPoles: [6, 11],
};

/** A handful of something to eat. */
function find(kind: ForageKind): Vox {
  const v = new Vox(13, 13, 5);
  const [a, b, c] = FRUIT[kind].map(q => v.color(q));
  const big = kind === 'pumpkins' || kind === 'kale' ? 1 : 0;
  const spots = [
    [3, 5, a],
    [8, 3, b],
    [7, 8, a],
  ];
  for (const [x, y, color] of big ? spots.slice(1) : spots) {
    v.pill(x - big, y - big, 0, 2 + big * 2, 2 + big * 2, 2 + big, color);
    if (big) v.put(x, y, 3, c);
  }
  // Half a shell or a leaf next to it, so that it does not look like pebbles.
  if (!big) v.box(4, 9, 0, 3, 1, 1, c).put(10, 6, 0, c);
  return v;
}

/** What the woods and the water add to the picture: falling trees, the rod, and small finds in the grass. */
export class Outdoors {
  private readonly lib: Library;
  private readonly parts: Particles;
  private readonly falling: Falling[] = [];

  constructor(lib: Library, parts: Particles) {
    this.lib = lib;
    this.parts = parts;
  }

  private put(
    cast: Cast,
    name: string,
    make: () => Vox,
    x: number,
    y: number,
    angle: number,
    views: number,
    lift = 0,
  ): void {
    cast.add(this.lib.view(name, make, angle, views), this.lib.palette(name, make), x, y, lift);
  }

  /** `dt` is 0 while the game is held. Call it before the events of this frame are cleared. */
  draw(sim: Sim, cast: Cast, cam: Camera, time: number, dt: number): void {
    const { bus } = sim;
    for (let e = 0; e < bus.n; e++) {
      if (bus.type[e] !== Ev.Chop || bus.a(e) !== 1) continue;
      const { variant } = sim.world.props[bus.c(e)];
      this.falling.push({ kind: CHOP_KINDS[bus.d(e)], variant, x: bus.x(e), y: bus.y(e), angle: bus.b(e), t: 0 });
    }
    this.fall(cast, cam, dt);
    this.rod(sim, cast, cam, time);
    findsNear(sim, cam.midX, cam.midY, FINDS, (x, y, kind) => {
      const [off, lift] = PLACE[kind];
      const fx = x + cam.sin * off;
      const fy = y + cam.cos * off;
      if (!cam.sees(fx, fy, 10, 20)) return;
      this.put(cast, `find:${kind}`, () => find(kind), fx, fy, hash2f(x, y, 7) * 6 + cam.angle, 8, lift);
    });
  }

  private fall(cast: Cast, cam: Camera, dt: number): void {
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const q = this.falling[i];
      const was = q.t;
      q.t += dt;
      const { kind, variant, x, y, angle } = q;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      if (was < CHOP.fall && q.t >= CHOP.fall)
        for (let d = 8; d < CHOP.reach; d += 8) {
          this.parts.burst(Bit.Dust, x + c * d, y + s * d, 2, 4, 40, 0, 6.28, 0.8, [0], 4);
          this.parts.burst(Bit.Leaf, x + c * d, y + s * d, 8, 4, 34, 0, 6.28, 2.4, CHIPS.leaf);
        }
      if (q.t >= CHOP.fall + LIES) {
        this.falling.splice(i, 1);
        this.parts.burst(Bit.Leaf, x + c * 24, y + s * 24, 6, 16, 30, 0, 6.28, 2.2, CHIPS.leaf);
        continue;
      }
      if (!cam.sees(x, y, 70, 90)) continue;
      // It leans slowly at first and comes down faster and faster.
      const lean = Math.min(1, q.t / CHOP.fall) ** 2.3;
      const k = Math.round(lean * (STEPS - 1));
      const make = (): Vox => tipped(PROP_MODELS[kind](variant), (k / (STEPS - 1)) * (Math.PI / 2));
      this.put(cast, `fall:${kind}${variant}:${k}`, make, x, y, angle + cam.angle, 16);
    }
  }

  private rod(sim: Sim, cast: Cast, cam: Camera, time: number): void {
    const q = floatOf(sim);
    if (!q) return;
    const { player: p } = sim.s;
    const far = Math.max(8, Math.round(Math.hypot(q.x - p.x, q.y - p.y) / 2) * 2);
    const pull = q.bite ? (Math.floor(time * 8) % 3 === 0 ? 1 : 2) : Math.floor(time * 1.3) % 2 === 0 ? 0 : 1;
    if (q.bite && Math.random() < 0.2) this.parts.burst(Bit.Splash, q.x, q.y, 1, 1, 10, 0, 6.28, 0.4, CHIPS.steam);
    const turn = Math.atan2(q.y - p.y, q.x - p.x) + cam.angle;
    this.put(cast, `rod${far}:${pull}`, () => tackle(far, pull as 0 | 1 | 2), p.x, p.y, turn, 64);
  }
}
