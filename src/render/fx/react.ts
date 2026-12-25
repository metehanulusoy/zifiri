import { ITEMS, type ItemId } from '../../data/items.ts';
import { WEAPONS, type WeaponId } from '../../data/weapons.ts';
import { ZOMBIE_KINDS } from '../../data/zombies.ts';
import { Ev, HitKind, type Bus } from '../../sim/bus.ts';
import { TILES } from '../../sim/gridmap.ts';
import type { Sim } from '../../sim/sim.ts';
import { Ground, MAP, TILE } from '../../world/grid.ts';
import type { Settings } from '../../app/settings.ts';
import type { Folk } from '../actors/folk.ts';
import type { Camera } from '../camera.ts';
import { Perch } from '../hud/places.ts';
import type { Lights } from '../lights.ts';
import type { Scenery } from '../scenery.ts';
import { Stain, type Decals } from './decals.ts';
import { Bit, CHIPS, type Particles } from './particles.ts';

const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
const ITEM_IDS = Object.keys(ITEMS) as ItemId[];
const ARMORED = ZOMBIE_KINDS.indexOf('armored');
const BOOMER = ZOMBIE_KINDS.indexOf('boomer');
const GIANT = ZOMBIE_KINDS.indexOf('giant');

/** A line or number that rises from a place and fades. */
export interface Pop {
  x: number;
  y: number;
  /** Text key or plain text; items carry their id and number. */
  text: string;
  item: ItemId | '';
  n: number;
  tone: 'good' | 'bad' | 'plain' | 'gold';
  t: number;
  /** Several of them, and whoever comes too near, share the room over one head. */
  perch: Perch;
}

export interface Ring {
  x: number;
  y: number;
  r: number;
  t: number;
  loud: boolean;
}

/** "?" and "!" over the heads of the dead. */
export interface Mark {
  zombie: number;
  saw: boolean;
  t: number;
}

export interface Tracer {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
  nail: boolean;
}

export interface Slash {
  angle: number;
  reach: number;
  t: number;
  flip: boolean;
}

const STONE = [CHIPS.stone, CHIPS.wood, CHIPS.metal, CHIPS.glass] as const;
/** How strongly each weapon shakes the picture and lights the street. */
const KICK: Partial<Record<WeaponId, { shake: number; light: number }>> = {
  pistol: { shake: 0.8, light: 84 },
  smg: { shake: 0.6, light: 78 },
  shotgun: { shake: 2.4, light: 128 },
  sniper: { shake: 2.6, light: 120 },
  nailgun: { shake: 0.3, light: 0 },
};
const FIRE = [255, 206, 130] as const;

/** Turns what the simulation announces into sparks, stains, light and shaking. */
export class Effects {
  readonly pops: Pop[] = [];
  readonly rings: Ring[] = [];
  readonly marks: Mark[] = [];
  readonly tracers: Tracer[] = [];
  readonly slashes: Slash[] = [];
  /** Structures that were just hit, and for how long they still tremble. */
  readonly shakes = new Map<number, number>();
  /** Longest pause in milliseconds that the events of this frame ask for. */
  hold = 0;
  private readonly parts: Particles;
  private readonly decals: Decals;
  private readonly lights: Lights;
  private readonly folk: Folk;
  private readonly cam: Camera;
  private readonly scenery: Scenery;
  private foot = 1;

  constructor(parts: Particles, decals: Decals, lights: Lights, folk: Folk, cam: Camera, scenery: Scenery) {
    this.parts = parts;
    this.decals = decals;
    this.lights = lights;
    this.folk = folk;
    this.cam = cam;
    this.scenery = scenery;
  }

  pop(x: number, y: number, text: string, tone: Pop['tone'], item: ItemId | '' = '', n = 0): void {
    // The same thing picked up twice in a row counts up instead of piling up.
    const last = this.pops.at(-1);
    if (last && last.item !== '' && last.item === item && last.t < 0.5) {
      last.n += n;
      last.t = 0;
      return;
    }
    this.pops.push({ x, y, text, item, n, tone, t: 0, perch: new Perch(2, Infinity) });
    if (this.pops.length > 14) this.pops.shift();
  }

  private bleed(x: number, y: number, angle: number, n: number, size: number, on: boolean): void {
    if (!on) {
      this.parts.burst(Bit.Dust, x, y, 12, Math.ceil(n * 0.3), 30, angle, 1.6, 0.4, [0], 2);
      return;
    }
    this.parts.burst(Bit.Blood, x, y, 13, n, 78, angle, 1.1, 0.7, CHIPS.blood, 2);
    if (size > 0)
      this.decals.blot(x + Math.cos(angle) * 7, y + Math.sin(angle) * 7, size, Stain.Blood, n >> 1, angle, 26);
  }

  react(sim: Sim, cfg: Settings): void {
    const { bus, s } = sim;
    const { player: p } = s;
    for (let e = 0; e < bus.n; e++) {
      const x = bus.x(e);
      const y = bus.y(e);
      const a = bus.a(e);
      const b = bus.b(e);
      const near = this.cam.sees(x, y, 60, 60);
      switch (bus.type[e]) {
        case Ev.Shot:
          this.shot(bus, e, cfg);
          break;
        case Ev.Tracer:
          this.tracers.push({
            x0: x,
            y0: y,
            x1: a,
            y1: b,
            t: 0.05,
            nail: bus.c(e) === -2 || WEAPON_IDS[bus.c(e)] === 'nailgun',
          });
          if (bus.c(e) === -2) this.parts.burst(Bit.Spark, x, y, 14, 2, 60, Math.atan2(b - y, a - x), 0.5, 0.12);
          break;
        case Ev.Swing:
          this.slashes.push({ angle: p.angle, reach: b === 1 ? 14 : 22, t: 0, flip: (this.foot = -this.foot) > 0 });
          break;
        case Ev.HitZombie:
          if (near) this.wound(sim, x, y, a, b, bus.c(e), bus.d(e), cfg);
          break;
        case Ev.HitWall: {
          const chips = STONE[b] ?? CHIPS.stone;
          if (near)
            this.parts.burst(
              b === 2 ? Bit.Spark : Bit.Chip,
              x,
              y,
              12,
              b === 3 ? 9 : 6,
              70,
              a + Math.PI,
              1.8,
              0.5,
              chips,
            );
          break;
        }
        case Ev.Killed:
          this.killed(x, y, b, bus.c(e), bus.d(e), cfg);
          break;
        case Ev.Explosion:
          this.blast(x, y, a, b, cfg);
          break;
        case Ev.Landed:
          if (a === 0) {
            this.parts.burst(Bit.Shard, x, y, 3, 8, 70, 0, 6.28, 0.6, CHIPS.glass);
            this.parts.burst(Bit.Flame, x, y, 2, 16, 60, 0, 6.28, 0.6, [0], 4);
            this.lights.flash(x, y, 120, FIRE, 0.35);
          } else if (a === 4) {
            this.parts.burst(Bit.Acid, x, y, 3, 12, 46, 0, 6.28, 0.5, CHIPS.acid);
            this.decals.blot(x, y, 6, Stain.Acid, 10);
          } else this.parts.burst(Bit.Dust, x, y, 1, 3, 20, 0, 6.28, 0.35, [0], 2);
          break;
        case Ev.Step:
          this.step(sim, x, y, b, bus.c(e) === 1, a);
          break;
        case Ev.Roll:
        case Ev.Vault:
          this.parts.burst(Bit.Dust, x, y, 1, 7, 34, Math.atan2(-p.rollY, -p.rollX), 1.6, 0.5, [0], 3);
          break;
        case Ev.Hurt:
          this.folk.flash = 0.14;
          if (cfg.shake) this.cam.shake(Math.min(4, 1 + a * 0.14));
          this.bleed(x, y, b, 7, 2.2, cfg.blood);
          this.hold = Math.max(this.hold, 40);
          break;
        case Ev.Healed:
          this.pop(x, y, `+${Math.round(a)}`, 'good');
          break;
        case Ev.LevelUp:
          this.pop(x, y, 'hud.levelUp', 'gold');
          this.parts.burst(Bit.Spark, x, y, 8, 22, 80, 0, 6.28, 0.7, CHIPS.brass);
          break;
        case Ev.Pickup:
          this.pop(p.x, p.y, '', 'plain', ITEM_IDS[a] ?? '', b);
          break;
        case Ev.Crafted:
          this.pop(p.x, p.y, '', 'plain', ITEM_IDS[a] ?? '', 1);
          break;
        case Ev.Noise:
          if (cfg.noiseRing && a >= 60 && Math.hypot(x - p.x, y - p.y) < 40) this.ring(x, y, a);
          break;
        case Ev.Noticed:
          this.mark(a, bus.c(e) === 1);
          break;
        case Ev.Scream:
          this.ring(x, y, a);
          if (cfg.shake && near) this.cam.shake(2);
          break;
        case Ev.Glass:
          this.parts.burst(Bit.Shard, x, y, 16, 16, 62, 0, 6.28, 0.9, CHIPS.glass);
          for (let k = 0; k < 5; k++)
            this.decals.put(x + (Math.random() - 0.5) * 16, y + (Math.random() - 0.5) * 16, Stain.Glass);
          break;
        case Ev.Door:
          if (a === 2) this.parts.burst(Bit.Chip, x, y, 14, 18, 80, 0, 6.28, 0.8, CHIPS.wood, 2);
          break;
        case Ev.WorldChanged:
          this.scenery.touch(x * TILE + 8, y * TILE + 8, 60);
          break;
        case Ev.StructureHit:
          this.shakes.set(a, 0.16);
          break;
        case Ev.StructureBroken:
          this.parts.burst(Bit.Chip, x, y, 10, 22, 84, 0, 6.28, 0.9, [...CHIPS.wood, ...CHIPS.stone], 2);
          this.parts.burst(Bit.Dust, x, y, 4, 8, 26, 0, 6.28, 0.8, [0], 5);
          break;
        case Ev.Built:
          this.parts.burst(Bit.Dust, x, y, 1, 9, 30, 0, 6.28, 0.6, [0], 3);
          break;
        case Ev.Repairing:
          this.parts.burst(Bit.Spark, x, y, 12, 3, 44, 0, 6.28, 0.25, CHIPS.metal);
          break;
        case Ev.Chop:
          this.parts.burst(Bit.Chip, x, y, 10, a === 1 ? 26 : 7, 60, 0, 6.28, 0.7, CHIPS.wood);
          this.parts.burst(Bit.Leaf, x, y, 34, a === 1 ? 30 : 6, 30, 0, 6.28, 2.6, CHIPS.leaf);
          break;
        case Ev.Charge:
          this.parts.burst(Bit.Dust, x, y, 2, 12, 40, 0, 6.28, 0.8, [0], 5);
          break;
        case Ev.Crash:
          if (cfg.shake) this.cam.shake(1 + a * 5);
          this.parts.burst(Bit.Spark, x, y, 8, 6 + Math.round(a * 16), 90, 0, 6.28, 0.4, CHIPS.metal);
          this.parts.burst(Bit.Dust, x, y, 3, 6, 34, 0, 6.28, 0.7, [0], 4);
          this.hold = Math.max(this.hold, a * 70);
          break;
        case Ev.Skid:
          this.parts.burst(Bit.Dust, x, y, 1, 2, 12, 0, 6.28, 0.5, CHIPS.steam, 3);
          this.skid(x, y, bus.b(e), a);
          break;
        case Ev.Birds:
          this.parts.burst(Bit.Leaf, x, y, 40, 5, 20, 0, 6.28, 2, CHIPS.dark);
          break;
      }
    }
  }

  private ring(x: number, y: number, r: number): void {
    // Rapid fire spreads one ripple after the other, not a flicker of them.
    const last = this.rings.at(-1);
    if (last && last.t < 0.36 && last.r >= r) return;
    if (this.rings.length > 5) this.rings.shift();
    this.rings.push({ x, y, r, t: 0, loud: r > 200 });
  }

  private mark(zombie: number, saw: boolean): void {
    const old = this.marks.find(m => m.zombie === zombie);
    if (old) {
      if (saw && !old.saw) old.t = 0;
      old.saw ||= saw;
      return;
    }
    if (this.marks.length < 40) this.marks.push({ zombie, saw, t: 0 });
  }

  private shot(bus: Bus, e: number, cfg: Settings): void {
    const [x, y, angle, quiet] = [bus.x(e), bus.y(e), bus.b(e), bus.c(e) === 1];
    const id = WEAPON_IDS[bus.a(e)];
    if (!id) return;
    // The last number marks the gun of a guard: it does not kick in the player's hands.
    const mine = bus.d(e) === 0;
    if (mine) this.folk.kick = 0.07;
    const k = KICK[id];
    const mx = x + Math.cos(angle) * 14;
    const my = y + Math.sin(angle) * 14;
    if (id === 'flamer') {
      this.parts.burst(Bit.Flame, mx, my, 10, 3, 190, angle, 0.34, 0.42, [0], 5);
      this.lights.muzzle(mx + Math.cos(angle) * 20, my + Math.sin(angle) * 20, 110, mine, true);
      return;
    }
    if (id === 'bow') return;
    if (k && k.light > 0 && !quiet) {
      this.lights.muzzle(mx, my, k.light, mine);
      this.parts.burst(Bit.Spark, mx, my, 12, 3, 120, angle, 0.5, 0.1);
    }
    this.parts.burst(Bit.Smoke, mx, my, 12, quiet ? 1 : 2, 22, angle, 0.8, 0.5, CHIPS.steam, 1.6);
    if (id !== 'nailgun')
      this.parts.burst(
        Bit.Shell,
        x,
        y,
        12,
        1,
        46,
        angle + Math.PI / 2,
        0.7,
        6,
        id === 'shotgun' ? [0xff2b39b8 & 0xffffff] : CHIPS.brass,
      );
    if (mine && cfg.shake && k) this.cam.shake(k.shake);
  }

  private wound(
    sim: Sim,
    x: number,
    y: number,
    i: number,
    harm: number,
    angle: number,
    how: number,
    cfg: Settings,
  ): void {
    const kind = sim.s.zombies.kind[i];
    const blow = how === HitKind.Blow;
    if (blow) this.hold = Math.max(this.hold, harm > 40 ? 75 : 60);
    if (how === HitKind.Fire) return;
    if (kind === ARMORED && (how === HitKind.Bullet || how === HitKind.Nail))
      this.parts.burst(Bit.Spark, x, y, 14, 5, 90, angle + Math.PI, 1.4, 0.25, CHIPS.metal);
    this.bleed(x, y, angle, Math.min(12, 3 + Math.round(harm * 0.12)), blow ? 1.6 : 1.1, cfg.blood);
    if (cfg.shake && blow) this.cam.shake(0.9);
  }

  private killed(x: number, y: number, kind: number, by: number, angle: number, cfg: Settings): void {
    if (!this.cam.sees(x, y, 60, 60)) return;
    const big = kind === GIANT ? 2.2 : 1;
    this.bleed(x, y, angle, Math.round(10 * big), 3.4 * big, cfg.blood);
    if (kind === BOOMER) {
      this.parts.burst(Bit.Acid, x, y, 14, 26, 90, 0, 6.28, 0.8, CHIPS.acid);
      this.decals.blot(x, y, 13, Stain.Acid, 30);
    }
    if (by === 4) this.parts.burst(Bit.Smoke, x, y, 8, 4, 12, 0, 6.28, 1.4, [0], 4);
  }

  private blast(x: number, y: number, radius: number, what: number, cfg: Settings): void {
    this.lights.flash(x, y, radius * 3.4, what === 1 ? [150, 235, 80] : [255, 190, 110], 0.4);
    const bit = what === 1 ? Bit.Acid : Bit.Flame;
    this.parts.burst(bit, x, y, 10, 34, 120, 0, 6.28, 0.55, what === 1 ? CHIPS.acid : [0], 6);
    this.parts.burst(Bit.Smoke, x, y, 12, 16, 46, 0, 6.28, 1.9, [0], 8);
    this.parts.burst(Bit.Chip, x, y, 6, 22, 130, 0, 6.28, 0.9, CHIPS.stone, 2);
    this.decals.blot(x, y, radius * 0.36, what === 1 ? Stain.Acid : Stain.Scorch, 40, 0, 0);
    const d = Math.hypot(x - this.cam.midX, y - this.cam.midY);
    if (cfg.shake) this.cam.shake(Math.max(0, 6 - d / 70));
    if (d < 260) this.hold = Math.max(this.hold, 80);
  }

  /** Two broken black lines where the back wheels slid. */
  private skid(x: number, y: number, angle: number, strength: number): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const long = 5 + strength * 9;
    for (const side of [-7, 7])
      for (let k = 0; k < long; k++)
        if (Math.random() < 0.45 + strength * 0.4)
          this.decals.put(x - c * k - s * side, y - s * k + c * side, Stain.Scorch);
  }

  /** Boots leave prints on soft ground, and rings in puddles. */
  private step(sim: Sim, x: number, y: number, ground: number, wet: boolean, noise: number): void {
    const { player: p } = sim.s;
    this.foot = -this.foot;
    if (wet) this.parts.burst(Bit.Splash, x, y, 0, 3, 14, 0, 6.28, 0.18);
    const soft =
      ground === Ground.Mud || ground === Ground.Dirt || ground === Ground.Field || ground === Ground.Sand;
    if (noise > 100) this.parts.burst(Bit.Dust, x, y, 1, 1, 10, 0, 6.28, 0.35, wet ? CHIPS.steam : [0], 2);
    if (!soft) return;
    const v = Math.hypot(p.vx, p.vy) || 1;
    const fx = x - (p.vy / v) * 2.4 * this.foot;
    const fy = y + (p.vx / v) * 2.4 * this.foot;
    this.decals.put(fx, fy, Stain.Track);
    this.decals.put(fx + p.vx / v, fy + p.vy / v, Stain.Track);
  }

  update(dt: number): void {
    const age = <T extends { t: number }>(list: T[], life: number): void => {
      for (let i = list.length - 1; i >= 0; i--) {
        list[i].t += dt;
        if (list[i].t > life) list.splice(i, 1);
      }
    };
    age(this.pops, 2);
    age(this.rings, 0.55);
    age(this.marks, 1.1);
    age(this.slashes, 0.13);
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].t -= dt;
      if (this.tracers[i].t < 0) this.tracers.splice(i, 1);
    }
    for (const [id, t] of this.shakes)
      if (t - dt <= 0) this.shakes.delete(id);
      else this.shakes.set(id, t - dt);
  }

  clear(): void {
    this.pops.length = this.rings.length = this.marks.length = this.tracers.length = this.slashes.length = 0;
    this.shakes.clear();
    this.hold = 0;
  }
}

/** Middle of an edge given by its key, in pixels. */
export function edgeMiddle(key: number): { x: number; y: number } {
  const i = key % TILES;
  const tx = i % MAP;
  const ty = (i / MAP) | 0;
  return key < TILES ? { x: tx * TILE + 8, y: ty * TILE } : { x: tx * TILE, y: ty * TILE + 8 };
}
