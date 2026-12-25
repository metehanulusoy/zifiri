import { TILT } from './bake.ts';
import { GUARD } from './frame.ts';

/** The eight sides from which the world can be seen. The first one shows two walls of every house. */
export const VIEW_ANGLES = Array.from({ length: 8 }, (_, k) => ((-35 + 45 * k) * Math.PI) / 180);
export const TURNS = VIEW_ANGLES.length;

/** Length of a quarter-turn's cross-fade, seconds. */
const TURN_TIME = 0.25;

/** Seconds for which the rim of the picture shows from where a blow came. */
export const BLOW_TIME = 1.2;

/** A blow from somebody the picture does not show. */
export interface Blow {
  /** Direction from the player to whoever did it, in the world. */
  x: number;
  y: number;
  /** Seconds it is still shown. */
  t: number;
}

/**
 * Looks down on the world at a slant. All drawing happens on whole pixels; the fraction that is left over
 * moves the finished canvas, so slow scrolling stays smooth without blurring anything.
 */
export class Camera {
  /** Which of the eight views is shown. */
  turn = 0;
  cos = 1;
  sin = 0;
  /** Size of the visible picture in game pixels. */
  w = 480;
  h = 270;
  /** Top-left corner on the view plane: whole pixels and the rest. */
  u0 = 0;
  v0 = 0;
  fracX = 0;
  fracY = 0;
  /** 1 right after a turn, falling to 0. */
  fade = 0;
  /** So far beside the middle of the picture stands what it follows, in game pixels. See `freeMiddle`. */
  offX = 0;
  offY = 0;
  /** What hit the player from outside the picture, the oldest first. */
  readonly blows: Blow[] = [];
  private x = 0;
  private y = 0;
  private leadX = 0;
  private leadY = 0;
  private shakeT = 0;
  private shakePower = 0;
  private seed = 1;

  constructor() {
    this.setTurn(0);
  }

  get angle(): number {
    return VIEW_ANGLES[this.turn];
  }

  setTurn(turn: number): void {
    this.turn = ((turn % TURNS) + TURNS) % TURNS;
    this.cos = Math.cos(this.angle);
    this.sin = Math.sin(this.angle);
  }

  rotate(by: number): void {
    this.setTurn(this.turn + by);
    this.fade = 1;
  }

  /** Top-left corner of the picture if the camera looked from another side. */
  corner(turn: number): { u: number; v: number } {
    const a = VIEW_ANGLES[turn];
    const u = this.midX * Math.cos(a) - this.midY * Math.sin(a) - this.w / 2 - this.offX;
    const v = (this.midX * Math.sin(a) + this.midY * Math.cos(a)) * TILT - this.h / 2 - 8 - this.offY;
    return { u: Math.floor(u), v: Math.floor(v) };
  }

  /** Jumps to a place without gliding there. */
  jump(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.leadX = this.leadY = 0;
  }

  /** The spot in the world the picture is about. */
  get midX(): number {
    return this.x + this.leadX;
  }
  get midY(): number {
    return this.y + this.leadY;
  }

  shake(power: number): void {
    this.shakePower = Math.min(6, Math.max(this.shakePower, power));
    this.shakeT = 0.28;
  }

  /** Follows a point; `lead` is where the picture should lean, in world pixels. */
  follow(x: number, y: number, leadX: number, leadY: number, dt: number, calm: boolean): void {
    // The player himself is followed exactly, only the lean glides. That keeps the figure still in the picture.
    const far = Math.abs(x - this.x) + Math.abs(y - this.y) > 400;
    const k = far ? 1 : 1 - Math.exp(-dt * 14);
    this.x += (x - this.x) * k;
    this.y += (y - this.y) * k;
    const m = far ? 1 : 1 - Math.exp(-dt * (calm ? 2.2 : 4.5));
    this.leadX += (leadX - this.leadX) * m;
    this.leadY += (leadY - this.leadY) * m;
    if (this.fade > 0) this.fade = Math.max(0, this.fade - dt / TURN_TIME);
    let sx = 0;
    let sy = 0;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const p = this.shakePower * Math.max(0, this.shakeT / 0.28);
      sx = (this.noise() - 0.5) * 2 * p;
      sy = (this.noise() - 0.5) * 2 * p;
    } else this.shakePower = 0;
    const wx = this.x + this.leadX;
    const wy = this.y + this.leadY;
    const u = wx * this.cos - wy * this.sin - this.w / 2 - this.offX + sx;
    // The point on the ground sits a little below the middle: heads and walls need room above.
    const v = (wx * this.sin + wy * this.cos) * TILT - this.h / 2 - 8 - this.offY + sy;
    this.u0 = Math.floor(u);
    this.v0 = Math.floor(v);
    this.fracX = u - this.u0;
    this.fracY = v - this.v0;
  }

  /**
   * Follows a point, but shows it beside the words of the title. They cover the top of a tall picture and the first 180
   * pixels of a wide one. On a `low` one, a phone lying on its side, only the corner below the signs is free.
   */
  beside(x: number, y: number, dt: number, low = false): void {
    const { w, h } = this;
    const tall = h >= w;
    const right = w > h * 2 ? 0 : Math.min(Math.max(w * 0.73, 300), w * 0.88) - w / 2;
    const u = tall ? 0 : low ? w * 0.31 : right;
    const v = (tall ? h * 0.35 : low ? h * 0.385 : 0) / TILT;
    // The game before left it leaning away from the thumbs.
    this.offX = this.offY = 0;
    this.follow(x - u * this.cos - v * this.sin, y + u * this.sin - v * this.cos, 0, 0, dt, true);
  }

  private noise(): number {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) >>> 0;
    return (this.seed >>> 8) / 16777216;
  }

  /** Position on the picture, before rounding. */
  sx(x: number, y: number): number {
    return x * this.cos - y * this.sin - this.u0;
  }
  sy(x: number, y: number, z = 0): number {
    return (x * this.sin + y * this.cos) * TILT - this.v0 - z;
  }

  /** The point on the ground under a pixel of the picture. */
  toWorld(sx: number, sy: number): { x: number; y: number } {
    const u = sx + this.u0 + this.fracX;
    const w = (sy + this.v0 + this.fracY) / TILT;
    return { x: u * this.cos + w * this.sin, y: -u * this.sin + w * this.cos };
  }

  /** Is something of this size around a ground point worth drawing? */
  sees(x: number, y: number, reach = 40, up = 60): boolean {
    const sx = this.sx(x, y);
    const sy = this.sy(x, y);
    const r = Math.min(reach, GUARD - 8);
    return sx > -r && sx < this.w + r && sy > -r && sy < this.h + r + up;
  }
}
