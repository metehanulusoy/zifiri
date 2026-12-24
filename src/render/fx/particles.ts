import { BASE } from '../../data/palette.ts';
import type { Camera } from '../camera.ts';
import { FLAG, hex, shade } from '../color.ts';
import type { Frame } from '../frame.ts';
import { Stain, type Decals } from './decals.ts';

/** Kinds of small things in the air. */
export const Bit = {
  Spark: 0,
  Chip: 1,
  Blood: 2,
  Smoke: 3,
  Dust: 4,
  Shell: 5,
  Flame: 6,
  Leaf: 7,
  Splash: 8,
  Ember: 9,
  Shard: 10,
  Acid: 11,
  Paper: 12,
  Snowflake: 13,
} as const;
type BitId = (typeof Bit)[keyof typeof Bit];

interface Law {
  gravity: number;
  /** Share of speed left after a second in the air. */
  drag: number;
  bounce: number;
  /** Stays on the ground until its time is over. */
  rests: boolean;
  glow: boolean;
}

const law = (gravity: number, drag: number, bounce: number, rests: boolean, glow = false): Law => ({
  gravity,
  drag,
  bounce,
  rests,
  glow,
});

const LAWS: Record<BitId, Law> = {
  [Bit.Spark]: law(260, 0.5, 0.3, false, true),
  [Bit.Chip]: law(330, 0.5, 0.35, true),
  [Bit.Blood]: law(330, 0.7, 0, false),
  [Bit.Smoke]: law(-16, 0.35, 0, false),
  [Bit.Dust]: law(-6, 0.1, 0, false),
  [Bit.Shell]: law(360, 0.6, 0.45, true),
  [Bit.Flame]: law(-70, 0.2, 0, false, true),
  [Bit.Leaf]: law(14, 0.3, 0, true),
  [Bit.Splash]: law(0, 1, 0, false),
  [Bit.Ember]: law(-46, 0.4, 0, false, true),
  [Bit.Shard]: law(330, 0.5, 0.3, true),
  [Bit.Acid]: law(300, 0.7, 0, false, true),
  [Bit.Paper]: law(20, 0.25, 0, true),
  [Bit.Snowflake]: law(0, 1, 0, false),
};

const ink = (c: number, f = 1): number => hex(f === 1 ? c : shade(c, f));
const FIRE = [BASE.lamp, BASE.gold, BASE.orange, BASE.ember, BASE.brick].map(c => ink(c));
const GLOW = (FLAG.GLOW << 24) >>> 0;
const MOVING = (FLAG.SHADE << 24) >>> 0;
const SMOKE = [ink(BASE.soot), ink(BASE.iron), ink(BASE.steel)];
const DUST = [ink(BASE.felt, 0.9), ink(BASE.felt)];
const STEAM = ink(BASE.ash);

/** All of them in flat arrays, so a fight does not feed the garbage collector. */
export class Particles {
  n = 0;
  max = 1400;
  private readonly kind = new Uint8Array(1400);
  private readonly x = new Float32Array(1400);
  private readonly y = new Float32Array(1400);
  private readonly z = new Float32Array(1400);
  private readonly vx = new Float32Array(1400);
  private readonly vy = new Float32Array(1400);
  private readonly vz = new Float32Array(1400);
  private readonly t = new Float32Array(1400);
  private readonly life = new Float32Array(1400);
  private readonly size = new Float32Array(1400);
  private readonly color = new Uint32Array(1400);
  private readonly decals: Decals;
  windX = 0;
  windY = 0;

  constructor(decals: Decals) {
    this.decals = decals;
  }

  add(
    kind: BitId,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    color = 0,
    size = 1,
  ): void {
    let i = this.n;
    if (i >= this.max) i = Math.floor(Math.random() * this.max);
    else this.n++;
    this.kind[i] = kind;
    this.x[i] = x;
    this.y[i] = y;
    this.z[i] = z;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.t[i] = 0;
    this.life[i] = life;
    this.size[i] = size;
    this.color[i] = color;
  }

  /** `n` of them from one point, thrown around `angle` within `spread`. */
  burst(
    kind: BitId,
    x: number,
    y: number,
    z: number,
    n: number,
    speed: number,
    angle: number,
    spread: number,
    life: number,
    colors: readonly number[] = [0],
    size = 1,
  ): void {
    const share = this.max / 1400;
    const count = Math.max(1, Math.round(n * (share < 1 ? 0.3 + share * 0.5 : 1)));
    for (let k = 0; k < count; k++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const v = speed * (0.35 + Math.random() * 0.9);
      this.add(
        kind,
        x,
        y,
        z,
        Math.cos(a) * v,
        Math.sin(a) * v,
        speed * (0.2 + Math.random() * 0.75),
        life * (0.6 + Math.random() * 0.7),
        colors[Math.floor(Math.random() * colors.length)],
        size,
      );
    }
  }

  private drop(i: number): void {
    const j = --this.n;
    if (i === j) return;
    for (const a of [this.x, this.y, this.z, this.vx, this.vy, this.vz, this.t, this.life, this.size]) a[i] = a[j];
    this.kind[i] = this.kind[j];
    this.color[i] = this.color[j];
  }

  update(dt: number): void {
    for (let i = this.n - 1; i >= 0; i--) {
      this.t[i] += dt;
      if (this.t[i] >= this.life[i]) {
        this.drop(i);
        continue;
      }
      const kind = this.kind[i] as BitId;
      const l = LAWS[kind];
      const resting = this.z[i] <= 0 && l.rests && this.vz[i] === 0;
      if (resting && kind !== Bit.Paper) continue;
      const k = Math.pow(l.drag, dt);
      this.vx[i] *= k;
      this.vy[i] *= k;
      if (l.gravity < 60) {
        this.vx[i] += (this.windX - this.vx[i]) * dt * 0.9;
        this.vy[i] += (this.windY - this.vy[i]) * dt * 0.9;
      }
      if (kind === Bit.Leaf || kind === Bit.Paper) {
        this.vz[i] = Math.max(-18, this.vz[i] - l.gravity * dt) + Math.sin(this.t[i] * 5 + i) * 9 * dt;
      } else this.vz[i] -= l.gravity * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;
      if (this.z[i] > 0) continue;
      this.z[i] = 0;
      if (kind === Bit.Blood) {
        this.decals.put(this.x[i], this.y[i], Stain.Blood);
        if (i & 1) this.decals.put(this.x[i] + 1, this.y[i], Stain.Blood);
        this.drop(i);
      } else if (kind === Bit.Acid) {
        this.decals.put(this.x[i], this.y[i], Stain.Acid);
        this.drop(i);
      } else if (kind === Bit.Paper) {
        // A sheet of newspaper rests a while and is lifted again by the wind.
        this.vz[i] = Math.random() < dt * 0.8 ? 16 + Math.random() * 20 : 0;
        if (this.vz[i] === 0) this.vx[i] = this.vy[i] = 0;
      } else if (l.bounce > 0 && this.vz[i] < -30) {
        this.vz[i] *= -l.bounce;
        this.vx[i] *= 0.6;
        this.vy[i] *= 0.6;
      } else if (l.rests) this.vx[i] = this.vy[i] = this.vz[i] = 0;
      else if (l.gravity > 0) this.drop(i);
    }
  }

  draw(f: Frame, cam: Camera): void {
    for (let i = 0; i < this.n; i++) {
      const sx = Math.floor(cam.sx(this.x[i], this.y[i]));
      const sy = Math.floor(cam.sy(this.x[i], this.y[i]));
      if (sx < -20 || sy < -20 || sx > f.w + 20 || sy > f.h + 60) continue;
      const z = Math.floor(this.z[i]) + 1;
      const age = this.t[i] / this.life[i];
      const kind = this.kind[i] as BitId;
      switch (kind) {
        case Bit.Smoke:
        case Bit.Dust:
          this.puff(f, sx, sy, z, age, i);
          break;
        case Bit.Flame:
        case Bit.Spark:
        case Bit.Ember: {
          const c = this.color[i] || FIRE[Math.min(FIRE.length - 1, Math.floor(age * FIRE.length))];
          if (kind === Bit.Flame) this.lick(f, sx, sy, z, age, i);
          else f.dot(sx, sy, z, (c | GLOW) >>> 0);
          break;
        }
        case Bit.Splash: {
          const c = (STEAM | MOVING) >>> 0;
          if (age < 0.4) f.dot(sx, sy, 2, c);
          else {
            f.dot(sx - 1, sy, 1, c);
            f.dot(sx + 1, sy, 1, c);
          }
          break;
        }
        case Bit.Paper: {
          const c = (this.color[i] | MOVING) >>> 0;
          const flat = Math.sin(this.t[i] * 7) > 0 && this.z[i] > 0;
          for (let a = 0; a < (flat ? 2 : 4); a++) for (let b = 0; b < 3; b++) f.dot(sx + a, sy + b, z, c);
          break;
        }
        case Bit.Leaf:
        case Bit.Shell:
          f.dot(sx, sy, z, (this.color[i] | MOVING) >>> 0);
          f.dot(sx + 1, sy, z, (this.color[i] | MOVING) >>> 0);
          break;
        default:
          f.dot(sx, sy, z, (this.color[i] | (LAWS[kind].glow ? GLOW : MOVING)) >>> 0);
          if (this.size[i] > 1) f.dot(sx + 1, sy, z, (this.color[i] | (LAWS[kind].glow ? GLOW : MOVING)) >>> 0);
      }
    }
  }

  /** A flake of fire: a ball that shrinks and cools, hotter inside than at its rim. */
  private lick(f: Frame, sx: number, sy: number, z: number, age: number, i: number): void {
    const r = (this.size[i] * (1 - age)) / 2;
    const n = Math.ceil(r);
    const cool = age * 3.4;
    for (let b = -n; b <= n; b++)
      for (let a = -n; a <= n; a++) {
        const d = Math.sqrt(a * a + b * b);
        if (d > r + 0.2) continue;
        const c = FIRE[Math.min(FIRE.length - 1, Math.floor(cool + (d / (r + 0.5)) * 1.6))];
        f.dot(sx + a, sy, Math.max(1, z + b + n), (c | GLOW) >>> 0);
      }
  }

  /** Smoke is a soft ball in three steps. It grows, thins out and never hides what stands behind it. */
  private puff(f: Frame, sx: number, sy: number, z: number, age: number, i: number): void {
    const dust = this.kind[i] === Bit.Dust;
    const r = Math.max(1, this.size[i] * (0.55 + age * 0.8));
    const n = Math.ceil(r);
    const own = this.color[i];
    const thick = (dust ? 120 : 176) * Math.min(1, (1 - age) * 1.5);
    for (let b = -n; b <= n; b++)
      for (let a = -n; a <= n; a++) {
        const d = Math.sqrt(a * a + b * b) / r;
        if (d > 1.05) continue;
        const share = thick * (d < 0.45 ? 1 : d < 0.8 ? 0.66 : 0.34);
        const c = own || (dust ? DUST[b < 0 ? 1 : 0] : SMOKE[b - a > r * 0.5 ? 2 : b > -r * 0.3 ? 1 : 0]);
        f.haze(sx + a, sy, Math.max(1, z + b + n), c, share | 0);
      }
  }

  clear(): void {
    this.n = 0;
  }
}

export const CHIPS = {
  wood: [ink(BASE.oak), ink(BASE.wood), ink(BASE.bark)],
  stone: [ink(BASE.ash), ink(BASE.steel), ink(BASE.bone)],
  metal: [ink(BASE.gold), ink(BASE.lamp)],
  glass: [ink(BASE.sky), ink(BASE.snow), ink(BASE.glass)],
  blood: [ink(BASE.blood), ink(BASE.gore)],
  ooze: [ink(BASE.zdark), ink(BASE.moss)],
  acid: [ink(BASE.acid)],
  brass: [ink(BASE.gold), ink(BASE.mustard)],
  leaf: [ink(BASE.leaf), ink(BASE.lime), ink(BASE.sand)],
  paper: [ink(BASE.bone), ink(BASE.cream)],
  steam: [STEAM],
  dark: [ink(BASE.coal)],
} as const;
