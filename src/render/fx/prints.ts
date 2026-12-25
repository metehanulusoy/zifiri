import { ZOMBIE_KINDS } from '../../data/zombies.ts';
import { animalsOf } from '../../sim/animals.ts';
import { showPerson } from '../../sim/people.ts';
import type { Sim } from '../../sim/sim.ts';
import { ZState } from '../../sim/state.ts';
import { MAP, SIZE, TILE } from '../../world/grid.ts';
import { TILT } from '../bake.ts';
import type { Camera } from '../camera.ts';
import { FLAG } from '../color.ts';
import type { Frame } from '../frame.ts';

/** So many pressed pixels are kept. Beyond that the oldest fill up with snow again. */
const MOST = 16384;
/** Farther away from the player nobody leaves prints: they would never be seen. */
const REACH = 520;
/** Whoever is suddenly this much farther on was carried there. */
const JUMP = 40;

/** How somebody walks: pixels from print to print, half the way between left and right, and the length of a print. */
interface Gait {
  pace: number;
  side: number;
  long: number;
}

const BOOTS: Gait = { pace: 7, side: 2.4, long: 3 };
const PAWS: Gait = { pace: 5, side: 1.2, long: 1 };
/** The dead hardly lift their feet. */
const DRAG: Gait = { pace: 7, side: 2.4, long: 5 };
const GAITS: Partial<Record<(typeof ZOMBIE_KINDS)[number], Gait>> = {
  runner: BOOTS,
  crawler: { pace: 2, side: 1.6, long: 2 },
  giant: { pace: 13, side: 5, long: 5 },
};
const OF_KIND = ZOMBIE_KINDS.map(k => GAITS[k] ?? DRAG);
/** Half the distance between the wheels, and the way from one bar of the tread to the next. */
const AXLE = 7;
const TREAD = 2;

/** Numbers of those who leave traces: the dead go by their place in the pool, everybody else comes after them. */
const ME = -1;
const PEOPLE = 10000;
const ANIMALS = 20000;
const CARS = 30000;

interface Trail {
  x: number;
  y: number;
  foot: number;
}

/**
 * Prints and wheel tracks in lying snow. They live in the world and look the same from every side, and they are
 * pressed into the finished ground picture by picture, so they need no part of the town drawn again.
 */
export class Prints {
  private readonly at = new Float32Array(MOST * 2);
  private next = 0;
  /** How many pressed pixels there are. */
  count = 0;
  private readonly trails = new Map<number, Trail>();

  clear(): void {
    if (this.count === 0 && this.trails.size === 0) return;
    this.next = this.count = 0;
    this.trails.clear();
  }

  private press(sim: Sim, x: number, y: number): void {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    if (sim.world.building[((y / TILE) | 0) * MAP + ((x / TILE) | 0)] !== 0) return;
    this.at[this.next * 2] = x;
    this.at[this.next * 2 + 1] = y;
    this.next = (this.next + 1) % MOST;
    this.count = Math.min(MOST, this.count + 1);
  }

  /** The way since the last print, or null while it is still too short. */
  private way(who: number, x: number, y: number, pace: number): (Trail & { d: number }) | null {
    const t = this.trails.get(who);
    if (!t) {
      this.trails.set(who, { x, y, foot: 1 });
      return null;
    }
    const dx = x - t.x;
    const dy = y - t.y;
    const d = Math.hypot(dx, dy);
    if (d < pace) return null;
    t.x = x;
    t.y = y;
    t.foot = -t.foot;
    return d > JUMP ? null : { x: dx / d, y: dy / d, foot: t.foot, d };
  }

  private walk(sim: Sim, who: number, x: number, y: number, gait: Gait): void {
    const w = this.way(who, x, y, gait.pace);
    if (!w) return;
    for (let k = 0; k < gait.long; k++)
      this.press(sim, x - w.y * gait.side * w.foot + w.x * k, y + w.x * gait.side * w.foot + w.y * k);
  }

  private drive(sim: Sim, who: number, x: number, y: number, angle: number): void {
    const w = this.way(who, x, y, TREAD);
    if (!w) return;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let k = 0; k < w.d; k += TREAD)
      for (const side of [-AXLE, AXLE]) this.press(sim, x - w.x * k - sin * side, y - w.y * k + cos * side);
  }

  /** Looks who has walked on since the last picture. */
  follow(sim: Sim): void {
    const { player: p, zombies: z, people, vehicles } = sim.s;
    const near = (x: number, y: number): boolean => Math.abs(x - p.x) + Math.abs(y - p.y) < REACH;
    if (p.vehicle < 0) this.walk(sim, ME, p.x, p.y, BOOTS);
    for (const o of people) {
      const w = showPerson(sim, o);
      if (!w.hidden && w.lift === 0 && near(w.x, w.y)) this.walk(sim, PEOPLE + o.id, w.x, w.y, BOOTS);
    }
    for (let i = 0; i < z.n; i++)
      if (z.alive[i] !== 0 && z.state[i] !== ZState.Sleep && near(z.x[i], z.y[i]))
        this.walk(sim, i, z.x[i], z.y[i], OF_KIND[z.kind[i]]);
    for (const a of animalsOf(sim)) if (a.z <= 0 && near(a.x, a.y)) this.walk(sim, ANIMALS + a.id, a.x, a.y, PAWS);
    for (const c of vehicles) if (near(c.x, c.y)) this.drive(sim, CARS + c.id, c.x, c.y, c.angle);
  }

  /** Marks the pressed pixels of open ground; the light then shows them darker, wherever snow covers them. */
  draw(f: Frame, cam: Camera): void {
    const { C, stride, origin, w, h } = f;
    const { cos, sin, u0, v0 } = cam;
    const { at, count } = this;
    for (let k = 0; k < count; k++) {
      const x = at[k * 2];
      const y = at[k * 2 + 1];
      const sx = Math.floor(x * cos - y * sin) - u0;
      const sy = Math.floor((x * sin + y * cos) * TILT) - v0;
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      const i = origin + sy * stride + sx;
      if (((C[i] >>> 24) & (FLAG.GROUND | FLAG.INDOOR)) === FLAG.GROUND) C[i] |= FLAG.HIGH << 24;
    }
  }
}
