import type { InputFrame } from '../sim/input.ts';
import type { Sim } from '../sim/sim.ts';
import { angleBetween, clamp, length, screenToWorld, type Vec } from './math.ts';
import { AIM } from './tuning.ts';

const v: Vec = { x: 0, y: 0 };

/** Where the feet go and where the eyes look, turned from the screen onto the ground. */
export class Steer {
  /** Aim point relative to the player, world pixels. Kept on the ground: turning the camera turns nobody. */
  ax: number = AIM.walk;
  ay = 0;
  /** The aim rests until then, before it follows the feet. */
  private rests = 0;

  /**
   * Walks towards a direction on the screen. The way over the ground has the same speed in all directions;
   * on the slanted picture steps up and down look shorter, as they should.
   */
  walk(x: number, y: number, speed: number, angle: number, out: InputFrame): void {
    screenToWorld(x, y, angle, v);
    const l = length(v.x, v.y);
    const k = l > 0 ? Math.min(1, speed) / l : 0;
    out.mx = v.x * k;
    out.my = v.y * k;
  }

  /** The mouse knows the point itself. Coordinates in game pixels on the screen, relative to the player. */
  point(x: number, y: number, angle: number): void {
    screenToWorld(x, y, angle, v);
    if (length(v.x, v.y) < 1) return;
    this.ax = v.x;
    this.ay = v.y;
  }

  /** Exactly at the feet of a zombie, whatever part of him the pointer is on. */
  aimAt({ s: { player: p, zombies: z } }: Sim, i: number): void {
    this.ax = z.x[i] - p.x;
    this.ay = z.y[i] - p.y;
  }

  /** A stick knows a direction, and its push tells how far a throw goes. */
  push(x: number, y: number, angle: number, slack: number, now: number): void {
    const far = AIM.near + (AIM.far - AIM.near) * Math.min(1, length(x, y));
    screenToWorld(x, y, angle, v);
    const from = Math.atan2(this.ay, this.ax);
    const by = angleBetween(from, Math.atan2(v.y, v.x));
    // A small tremble is held back, everything else is followed at once.
    this.look(from + (Math.abs(by) <= slack ? 0 : by - Math.sign(by) * slack), far);
    this.rests = now + AIM.keep;
  }

  /** Looks at a point relative to the player and stays there for a moment. */
  lookAt(x: number, y: number, now: number): void {
    const l = length(x, y);
    if (l >= 1) {
      const k = Math.max(l, AIM.tap) / l;
      this.ax = x * k;
      this.ay = y * k;
    }
    this.rests = now + AIM.keep;
  }

  /** The hand is busy: the aim does not follow the feet for a while. */
  hold(now: number): void {
    this.rests = now + AIM.keep;
  }

  /** Nobody aims: after a rest the eyes turn to where the feet go. */
  follow(mx: number, my: number, now: number): void {
    if (now < this.rests || length(mx, my) < 0.08) return;
    const from = Math.atan2(this.ay, this.ax);
    const by = angleBetween(from, Math.atan2(my, mx));
    this.look(from + clamp(by, -AIM.turn, AIM.turn), AIM.walk);
  }

  private look(angle: number, far: number): void {
    this.ax = Math.cos(angle) * far;
    this.ay = Math.sin(angle) * far;
  }
}
