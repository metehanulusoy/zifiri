import { FIRELIGHT, LIGHTS } from '../data/player.ts';
import { SKILLS } from '../data/skills.ts';
import { ZOMBIE_KINDS } from '../data/zombies.ts';
import { castRay } from '../world/cast.ts';
import { Edge, EDGE_OPAQUE, MAP, TILE, type Building, type World } from '../world/grid.ts';
import { hasSkill } from '../sim/bag.ts';
import { collectLamps } from '../sim/light.ts';
import type { Sim } from '../sim/sim.ts';
import { ZState } from '../sim/state.ts';
import { daylight } from '../sim/time.ts';
import type { Camera } from './camera.ts';
import { ruleFall, type Light, type LightMap, type RayCaster } from './lightmap.ts';
import { sideLine } from './walls.ts';

/** A small light that somebody else puts into the picture, anew in every frame. */
export interface Glow {
  x: number;
  y: number;
  radius: number;
  color: readonly number[];
}

/** A light that burns for an instant: a shot, a blast. */
interface Flash {
  x: number;
  y: number;
  radius: number;
  color: readonly number[];
  t: number;
  total: number;
}

const SHOT = [255, 206, 130] as const;
const SIGN = [255, 176, 112] as const;
const BOOMER = ZOMBIE_KINDS.indexOf('boomer');
const SHEPHERD = ZOMBIE_KINDS.indexOf('shepherd');

/** A gap in a wall that lets the day in: middle, and the direction to the inside. */
interface Opening {
  x: number;
  y: number;
  dx: number;
  dy: number;
  door: boolean;
}

const LETS_IN = new Set<number>([
  Edge.None,
  Edge.Window,
  Edge.WindowBroken,
  Edge.DoorOpen,
  Edge.DoorBroken,
  Edge.Shop,
  Edge.ShopBroken,
]);

const isDoor = (kind: number): boolean => kind === Edge.DoorOpen || kind === Edge.DoorBroken || kind === Edge.None;

/** Windows and open doors of one building. Read again whenever the world changes. */
export function openingsOf(w: World, id: number): Opening[] {
  const b = w.buildings[id - 1];
  const out: Opening[] = [];
  const inside = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < MAP && y < MAP && w.building[y * MAP + x] === id;
  for (let y = b.y - 1; y <= b.y + b.l; y++)
    for (let x = b.x - 1; x <= b.x + b.w; x++) {
      const here = inside(x, y);
      if (here !== inside(x, y - 1)) {
        const kind = w.edgeN[y * MAP + x];
        if (LETS_IN.has(kind))
          out.push({ x: x * TILE + 8, y: y * TILE, dx: 0, dy: here ? 1 : -1, door: isDoor(kind) });
      }
      if (here !== inside(x - 1, y)) {
        const kind = w.edgeW[y * MAP + x];
        if (LETS_IN.has(kind))
          out.push({ x: x * TILE, y: y * TILE + 8, dx: here ? 1 : -1, dy: 0, door: isDoor(kind) });
      }
    }
  return out;
}

/** Collects every light of the picture and lays it on the light map. */
export class Lights {
  private readonly flashes: Flash[] = [];
  private readonly one: Light = {
    x: 0,
    y: 0,
    radius: 0,
    r: 0,
    g: 0,
    b: 0,
    dirX: 1,
    dirY: 0,
    cosOuter: -2,
    cosInner: -2,
    shadows: true,
    high: false,
    fall: null,
  };
  private room: Opening[] = [];
  private roomId = 0;
  private roomVersion = -1;
  /** Light of the player's gun: when it was fired last, and whether it burns on instead of flickering. */
  private readonly gun = { x: 0, y: 0, radius: 0, since: 9, steady: false };
  /** True when lamps can be seen at all: at night, at dusk or indoors. */
  needed = false;

  flash(x: number, y: number, radius: number, color: readonly number[], seconds: number): void {
    this.flashes.push({ x, y, radius, color, t: seconds, total: seconds });
  }

  /**
   * A shot lights the street for a moment. From the second quick shot on the glow stays, weaker, until the
   * firing stops: large areas must never flicker more than twice a second.
   */
  muzzle(x: number, y: number, radius: number, calm: boolean): void {
    const { gun } = this;
    gun.steady = calm || gun.since < 0.55;
    gun.x = x;
    gun.y = y;
    gun.radius = radius;
    gun.since = 0;
  }

  private shots(lm: LightMap, cam: Camera, cast: RayCaster, dt: number): void {
    const { gun } = this;
    const power = gun.steady ? 0.55 * Math.min(1, (0.5 - gun.since) / 0.16) : 1 - gun.since / 0.1;
    gun.since += dt;
    if (power > 0) this.lay(lm, cam, cast, gun.x, gun.y, gun.radius, SHOT, power);
  }

  private lay(
    lm: LightMap,
    cam: Camera,
    cast: RayCaster | null,
    x: number,
    y: number,
    radius: number,
    color: readonly number[],
    power: number,
    shadows = true,
    high = false,
  ): void {
    if (!cam.sees(x, y, 60 + radius, radius)) {
      // `sees` caps its reach; big lights are checked by their real size.
      const sx = cam.sx(x, y);
      const sy = cam.sy(x, y);
      if (sx < -radius || sx > cam.w + radius || sy < -radius || sy > cam.h + radius) return;
    }
    const l = this.one;
    l.x = x;
    l.y = y;
    l.radius = radius;
    l.r = color[0] * power;
    l.g = color[1] * power;
    l.b = color[2] * power;
    l.cosOuter = l.cosInner = -2;
    l.shadows = shadows;
    l.high = high;
    lm.add(l, cast);
    l.high = false;
  }

  /** `inside` is the building the player stands in, 0 outdoors. */
  build(
    lm: LightMap,
    cam: Camera,
    sim: Sim,
    time: number,
    dt: number,
    inside: number,
    calm: boolean,
    glows: readonly Glow[],
  ): void {
    const { s, world } = sim;
    const { player: p, zombies: z } = s;
    const day = daylight(s);
    const cast: RayCaster = (x, y, dx, dy, max) => castRay(world, x, y, dx, dy, max, EDGE_OPAQUE);
    this.needed = day < 1 || inside !== 0 || this.flashes.length > 0 || this.gun.since < 0.5;
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      this.lay(lm, cam, cast, f.x, f.y, f.radius, f.color, f.t / f.total, f.radius > 60);
      if (f.radius > 200) this.lay(lm, cam, null, f.x, f.y, f.radius, f.color, (f.t / f.total) * 0.7, false, true);
      f.t -= dt;
      if (f.t <= 0) this.flashes.splice(i, 1);
    }
    if (!this.needed) return;
    this.shots(lm, cam, cast, dt);

    const { list, n } = collectLamps(sim);
    const l = this.one;
    for (let k = 0; k < n; k++) {
      const lamp = list[k];
      const def = LIGHTS[lamp.kind];
      const fire = FIRELIGHT.kinds.includes(lamp.kind);
      const beat = calm ? 0 : Math.sin(time * 11 + k * 7) * 0.5 + Math.sin(time * 17.3 + k * 3) * 0.5;
      // Before the fuse goes the lamps dip about three times in two seconds, no faster.
      const dip = s.story.flags.flicker === 1 && !fire && !calm && (time * 1.5) % 1 < 0.2;
      const weak = dip ? 0.4 : 1;
      l.x = lamp.x;
      l.y = lamp.y;
      // Exactly the reach and the fading of the rule, so that what looks bright is bright.
      l.radius = lamp.range * (fire ? 1 + beat * 0.02 : 1);
      l.fall = ruleFall(def.peak);
      // Fire is warm to look at, but stays below the brightness of anything that slows the dead down.
      const power = (fire ? 1.32 + beat * 0.06 : 1) * weak * lamp.glow * (1 - day * 0.55);
      l.r = def.color[0] * power;
      l.g = def.color[1] * power;
      l.b = def.color[2] * power;
      l.dirX = lamp.dx;
      l.dirY = lamp.dy;
      l.cosOuter = lamp.cos;
      l.cosInner = lamp.cos > -1 ? lamp.cos + (1 - lamp.cos) * 0.15 : -2;
      l.shadows = true;
      const sx = cam.sx(l.x, l.y);
      const sy = cam.sy(l.x, l.y);
      if (sx < -l.radius || sx > cam.w + l.radius || sy < -l.radius || sy > cam.h + l.radius) {
        l.fall = null;
        continue;
      }
      lm.add(l, cast);
      l.fall = null;
      // The lamp itself throws a small halo, so its post is not a black stick.
      if (lamp.cos > -1) this.lay(lm, cam, null, lamp.x, lamp.y, 30, def.color, 0.4 * power, false);
    }

    // The player always makes out what is close, and indoors everything in plain sight.
    if (inside !== 0) {
      const v = 26 + day * 62;
      this.lay(lm, cam, cast, p.x, p.y, 210, [v, v, v * 1.15], 1);
      this.windows(lm, cam, sim, cast, inside, day);
    } else if (day < 0.6) {
      const eyes = hasSkill(s, 'nightEyes') ? SKILLS.nightEyes.value : 0;
      this.lay(lm, cam, cast, p.x, p.y, 110 + eyes, [30, 34, 56], 1 - day);
    }

    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0 || z.state[i] === ZState.Sleep) continue;
      if (z.kind[i] === BOOMER) this.lay(lm, cam, null, z.x[i], z.y[i], 34, [70, 120, 20], 0.8, false);
      else if (z.kind[i] === SHEPHERD) this.lay(lm, cam, cast, z.x[i], z.y[i], 84, [255, 140, 50], 0.7);
    }
    for (const q of glows) this.lay(lm, cam, cast, q.x, q.y, q.radius, q.color, 1 - day * 0.8);
    for (const q of s.patches)
      if (q.kind === 'acid') this.lay(lm, cam, null, q.x, q.y, q.radius + 14, [70, 120, 16], 0.7, false);
    // Rooms of a base with power have their bulbs on, and its sign lights the front and the edge of the roof.
    for (const b of world.buildings) {
      if (!b.lit) continue;
      this.signs(lm, cam, b, 1 - day * 0.8);
      for (const r of world.rooms)
        if (r.building === b.id)
          this.lay(lm, cam, cast, (r.x + r.w / 2) * TILE, (r.y + r.l / 2) * TILE, 90, [120, 100, 66], 0.75);
    }
  }

  private signs(lm: LightMap, cam: Camera, b: Building, power: number): void {
    for (const sign of b.signs) {
      if (!sign.lit) continue;
      const [ax, ay, bx, by] = sideLine(b, sign.side, 0);
      const len = Math.hypot(bx - ax, by - ay);
      const ux = (bx - ax) / len;
      const uy = (by - ay) / len;
      for (const k of [0.2, 0.5, 0.8]) {
        const s = (sign.from + sign.width * k) * TILE;
        const x = ax + ux * s;
        const y = ay + uy * s;
        this.lay(lm, cam, null, x - uy * 9, y + ux * 9, 58, SIGN, 0.34 * power, false);
        this.lay(lm, cam, null, x + uy * 6, y - ux * 6, 74, SIGN, 0.3 * power, false, true);
      }
    }
  }

  private windows(lm: LightMap, cam: Camera, sim: Sim, cast: RayCaster, id: number, day: number): void {
    const { grid, world, s } = sim;
    if (this.roomId !== id || this.roomVersion !== grid.version) {
      this.roomId = id;
      this.roomVersion = grid.version;
      this.room = openingsOf(world, id);
    }
    if (day <= 0.03) return;
    const { player: p } = s;
    const near = this.room
      .map(o => ({ o, d: (o.x - p.x) ** 2 + (o.y - p.y) ** 2 }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 9);
    for (const { o, d } of near) {
      if (d > 300 * 300) continue;
      const v = (o.door ? 190 : 165) * day;
      this.lay(lm, cam, cast, o.x + o.dx * 9, o.y + o.dy * 9, o.door ? 88 : 74, [v, v * 0.97, v * 0.9], 1);
    }
  }
}
