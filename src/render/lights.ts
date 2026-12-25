import { hash2f } from '../core/rng.ts';
import { FIRELIGHT, LIGHTS } from '../data/player.ts';
import { SKILLS } from '../data/skills.ts';
import { ZOMBIE_KINDS } from '../data/zombies.ts';
import { castRay } from '../world/cast.ts';
import { Edge, EDGE_OPAQUE, MAP, TILE, type Building, type World } from '../world/grid.ts';
import { hasSkill } from '../sim/bag.ts';
import { collectLamps, LAMP_KEY } from '../sim/light.ts';
import type { Sim } from '../sim/sim.ts';
import { ZState, type GameState } from '../sim/state.ts';
import { daylight } from '../sim/time.ts';
import type { Camera } from './camera.ts';
import { Flares } from './flares.ts';
import { ruleFall, type Light, type LightMap, type RayCaster } from './lightmap.ts';
import { sideLine } from './walls.ts';

/** A small light that somebody else puts into the picture, anew in every frame. */
export interface Glow {
  x: number;
  y: number;
  radius: number;
  color: readonly number[];
}

/** A gun that was fired just now: what is left of its flash, and the glow that stays while the firing goes on. */
interface Gun {
  mine: boolean;
  x: number;
  y: number;
  radius: number;
  since: number;
  flash: number;
  glow: number;
  /** How strong the glow may become. */
  most: number;
}

/** The light of a blast. A soft one swells up and sinks again instead of flaring. */
interface Flash {
  x: number;
  y: number;
  radius: number;
  color: readonly number[];
  t: number;
  total: number;
  soft: boolean;
}

/** Strength of the glow over rapid fire. */
const STEADY = 0.55;
/** Strength of light that must not flash: even on snow it changes the picture by less than a tenth. */
const SOFT = 0.2;
const SWELL = 1.4;
/** Shots that follow each other within so many seconds burn as one glow. */
const QUICK = 0.5;
/** Guards who stand closer together than this share one glow. */
const SIDE_BY_SIDE = 40;
/** Seconds one shot lights the street. */
const SHOT_TIME = 0.1;
/** Numbers for lights that blink by themselves; street lamps go by their prop. */
const BOLT = -1;
const DIP = -2;

const SHOT = [255, 206, 130] as const;
const SIGN = [255, 176, 112] as const;
const DAMP = [225, 214, 170] as const;
/** Share of street lamps with a dying cell in them. */
const SPUTTER = 0.16;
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
    most: false,
    fall: null,
  };
  private room: Opening[] = [];
  private roomId = 0;
  private roomVersion = -1;
  private readonly guns: Gun[] = [];
  readonly flares = new Flares();
  /** True when lamps can be seen at all: at night, at dusk or indoors. */
  needed = false;

  flash(x: number, y: number, radius: number, color: readonly number[], seconds: number): void {
    const soft = !this.flares.ask();
    this.flashes.push({ x, y, radius, color, t: 0, total: soft ? SWELL : seconds, soft });
  }

  /**
   * A shot lights the street for a moment. From the second quick shot on a glow stays, weaker, until the firing
   * stops. What `burns` has no single shots.
   */
  muzzle(x: number, y: number, radius: number, mine: boolean, burns = false): void {
    const { guns, flares } = this;
    const near = (g: Gun): boolean => (g.x - x) ** 2 + (g.y - y) ** 2 < SIDE_BY_SIDE * SIDE_BY_SIDE;
    let gun = guns.find(g => g.mine === mine && (mine || near(g)));
    if (!gun) guns.push((gun = { mine, x, y, radius, since: 9, flash: 0, glow: 0, most: 0 }));
    const late = gun.since > QUICK;
    if (late && !burns && flares.ask(QUICK)) {
      gun.flash = 1;
      gun.most = 0;
    } else if (late || gun.glow <= 0) gun.most = flares.ask() ? STEADY : SOFT;
    // The player runs while he fires. A guard stands, and his glow must not jump to the one beside him.
    if (mine || late) {
      gun.x = x;
      gun.y = y;
      gun.radius = radius;
    }
    gun.since = 0;
  }

  /** Whether the lightning of this moment may light up the picture. */
  lightning(s: GameState): boolean {
    return this.flares.blink(BOLT, s.sky.flash > 0);
  }

  /** The light of shots and blasts. The soft ones come last and show only where they are stronger than the rest. */
  private bursts(lm: LightMap, cam: Camera, cast: RayCaster, soft: boolean): void {
    for (const g of this.guns) {
      const power = soft ? g.glow : g.flash;
      if (power > 0) this.lay(lm, cam, cast, g.x, g.y, g.radius, SHOT, power, true, false, soft);
    }
    for (const f of this.flashes) {
      if (f.soft !== soft) continue;
      const k = f.t / f.total;
      const power = soft ? SOFT * Math.sin(Math.PI * k) : 1 - k;
      this.lay(lm, cam, cast, f.x, f.y, f.radius, f.color, power, f.radius > 60, false, soft);
      if (f.radius > 200 && !soft) this.lay(lm, cam, null, f.x, f.y, f.radius, f.color, power * 0.7, false, true);
    }
  }

  private burn(dt: number): void {
    const { guns, flashes } = this;
    for (let i = guns.length - 1; i >= 0; i--) {
      const g = guns[i];
      g.flash -= dt / SHOT_TIME;
      const goal = g.since < QUICK ? g.most : 0;
      // A soft glow takes its time, both ways.
      const step = dt * (g.most > SOFT ? 4 : 0.6);
      g.glow = goal > g.glow ? Math.min(goal, g.glow + step * 2) : Math.max(goal, g.glow - step);
      if ((g.since += dt) > 1) guns.splice(i, 1);
    }
    for (let i = flashes.length - 1; i >= 0; i--)
      if ((flashes[i].t += dt) >= flashes[i].total) flashes.splice(i, 1);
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
    most = false,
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
    l.most = most;
    lm.add(l, cast);
    l.high = l.most = false;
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
    this.needed = day < 1 || inside !== 0 || this.flashes.length > 0 || this.guns.length > 0;
    if (!this.needed) return;
    // Fires first: of them only the strongest counts at a place, and everything after them adds up.
    this.lamps(lm, cam, sim, cast, time, calm, true);
    this.bursts(lm, cam, cast, false);
    this.lamps(lm, cam, sim, cast, time, calm, false);
    if (day < 0.25 && !calm) this.dying(lm, cam, sim, cast, time);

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
    this.bursts(lm, cam, cast, true);
    this.burn(dt);
  }

  /** Street lamps with a dying cell: dark for a long time, then two blinks. */
  private dying(lm: LightMap, cam: Camera, sim: Sim, cast: RayCaster, time: number): void {
    const { s, world } = sim;
    for (const l of world.lamps) {
      if (hash2f(l.prop, 3, 5) > SPUTTER || s.edits.get(LAMP_KEY + l.prop) === 1) continue;
      const t = (time + hash2f(l.prop, 9, 5) * 30) % 13;
      const lit = (t < 0.16 || (t > 0.7 && t < 1.5)) && cam.sees(l.x, l.y, 60, 60);
      if (this.flares.blink(l.prop, lit)) this.lay(lm, cam, cast, l.x, l.y, 62, DAMP, 2);
    }
  }

  /**
   * All fires or all electric lamps, as the rules see them. However many fires burn together, they never look as
   * bright as a floodlight, because the dead do not slow down in their light either.
   */
  private lamps(
    lm: LightMap,
    cam: Camera,
    sim: Sim,
    cast: RayCaster,
    time: number,
    calm: boolean,
    fire: boolean,
  ): void {
    const { s } = sim;
    const day = daylight(s);
    const { list, n } = collectLamps(sim);
    const l = this.one;
    // Before the fuse goes the lamps dip about three times in two seconds.
    const dark = s.story.flags.flicker === 1 && !calm && (time * 1.5) % 1 < 0.2;
    const dip = !fire && this.flares.blink(DIP, dark, 0.2 / 1.5);
    for (let k = 0; k < n; k++) {
      const lamp = list[k];
      if (FIRELIGHT.kinds.includes(lamp.kind) !== fire) continue;
      const def = LIGHTS[lamp.kind];
      l.x = lamp.x;
      l.y = lamp.y;
      const beat = calm ? 0 : Math.sin(time * 11 + k * 7) * 0.5 + Math.sin(time * 17.3 + k * 3) * 0.5;
      // Exactly the reach of the rule, so that what looks bright is bright.
      l.radius = lamp.range * (fire ? 1 + beat * 0.02 : 1);
      const sx = cam.sx(l.x, l.y);
      const sy = cam.sy(l.x, l.y);
      if (sx < -l.radius || sx > cam.w + l.radius || sy < -l.radius || sy > cam.h + l.radius) continue;
      // Fire is warm to look at, but stays below the brightness of anything that slows the dead down.
      const power = (fire ? 1.3 + beat * 0.06 : dip ? 0.4 : 1) * lamp.glow * (1 - day * 0.55);
      l.r = def.color[0] * power;
      l.g = def.color[1] * power;
      l.b = def.color[2] * power;
      l.dirX = lamp.dx;
      l.dirY = lamp.dy;
      l.cosOuter = lamp.cos;
      l.cosInner = lamp.cos > -1 ? lamp.cos + (1 - lamp.cos) * 0.15 : -2;
      l.shadows = true;
      l.most = fire;
      l.fall = ruleFall(def.peak);
      lm.add(l, cast);
      l.fall = null;
      l.most = false;
      // The lamp itself throws a small halo, so its post is not a black stick.
      if (lamp.cos > -1) this.lay(lm, cam, null, lamp.x, lamp.y, 30, def.color, 0.4 * power, false);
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
