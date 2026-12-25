import type { AimContext } from '../app/contracts.ts';
import type { InputFrame } from '../sim/input.ts';
import type { Sim } from '../sim/sim.ts';
import type { Actions } from './actions.ts';
import { assistFrame, nearestTarget, pointedAt } from './assist.ts';
import { length, screenToWorld, type Vec } from './math.ts';
import type { Mouse } from './mouse.ts';
import type { Pads } from './pads.ts';
import { Steer } from './steer.ts';
import { walkSpeed } from './stick.ts';
import type { Thumbs } from './thumbs.ts';
import { AIM, STICK } from './tuning.ts';

/** Fingers are thicker than zombies: a tap this near still means one of them, world pixels. */
const THICK = 24;
const at: Vec = { x: 0, y: 0 };

/** Where the feet go and what the eyes look at, from whatever the player has in the hands. */
export class Body {
  /** The running game, if anybody has shown it: for help with the aim and for the end of a held work. */
  sim: Sim | null = null;
  placing = false;
  help: 0 | 1 | 2 = 0;
  /** The left stick of a pad was pressed in: it runs until the stick rests. */
  stickRuns = false;
  /** The mouse points at things itself; everybody else needs a direction. */
  byMouse = false;
  private readonly actions: Actions;
  private readonly thumbs: Thumbs;
  private readonly pads: Pads;
  private readonly mouse: Mouse;
  private readonly steer = new Steer();
  private went = false;
  private work: object | null = null;
  /** Number of the zombie under the pointer, -1 for none. */
  private held = -1;

  constructor(actions: Actions, thumbs: Thumbs, pads: Pads, mouse: Mouse) {
    this.actions = actions;
    this.thumbs = thumbs;
    this.pads = pads;
    this.mouse = mouse;
  }

  /** Fills the frame of one step. Runs sixty times a second and creates nothing. */
  step(ctx: AimContext, out: InputFrame, now: number): void {
    const { actions, steer, thumbs } = this;
    actions.driving = ctx.inVehicle;
    const work = this.sim?.s.player.action ?? null;
    if (work && work !== this.work) actions.begins(now);
    this.work = work;
    actions.busy = this.sim === null || work !== null;
    thumbs.touch.tick(now);
    thumbs.settle();
    const run = this.feet(ctx, out);
    const goes = out.mx !== 0 || out.my !== 0;
    if (actions.latched) actions.watch(goes && !this.went, now);
    this.went = goes;
    if (thumbs.strike.on) this.strike(ctx, now);
    else this.eyes(ctx, out, now);
    out.ax = steer.ax;
    out.ay = steer.ay;
    out.buttons = actions.buttons(now, run);
    if (this.sim && !this.byMouse && !this.placing && !ctx.inVehicle) assistFrame(this.sim, out, this.help);
  }

  /** Fills the way of the feet and tells whether a stick makes them run. */
  private feet(ctx: AimContext, out: InputFrame): boolean {
    const { actions, steer } = this;
    const { move } = this.thumbs.touch;
    if (move.finger >= 0) {
      const speed = move.loud ? 1 : walkSpeed(length(move.x, move.y));
      steer.walk(move.x, move.y, speed, ctx.angle, out);
      // Whoever sneaks stays quiet, however far the thumb slides.
      return move.loud && !actions.crouches;
    }
    const { x, y } = this.pads.move;
    const push = length(x, y);
    if (push === 0) this.stickRuns = false;
    const dx = (actions.isDown('right') ? 1 : 0) - (actions.isDown('left') ? 1 : 0);
    const dy = (actions.isDown('down') ? 1 : 0) - (actions.isDown('up') ? 1 : 0);
    if (dx !== 0 || dy !== 0) steer.walk(dx, dy, 1, ctx.angle, out);
    else steer.walk(x, y, push, ctx.angle, out);
    return this.stickRuns;
  }

  private eyes(ctx: AimContext, out: InputFrame, now: number): void {
    const { steer, mouse } = this;
    const { aim } = this.thumbs.touch;
    if (aim.finger >= 0) {
      if (length(aim.x, aim.y) > STICK.deadAim) steer.push(aim.x, aim.y, ctx.angle, AIM.slackTouch, now);
      else steer.hold(now);
      return;
    }
    if (this.byMouse && mouse.seen) {
      const x = (mouse.x - ctx.px) / ctx.scale;
      const y = (mouse.y - ctx.py) / ctx.scale;
      steer.point(x, y, ctx.angle);
      const { sim } = this;
      this.held = sim && !this.placing && !ctx.inVehicle ? pointedAt(sim, x, y, ctx.angle, this.held) : -1;
      if (this.held >= 0) steer.aimAt(sim!, this.held);
      return;
    }
    const { x, y } = this.pads.aim;
    if (x !== 0 || y !== 0) {
      steer.push(x, y, ctx.angle, AIM.slackPad, now);
      return;
    }
    if (this.actions.isDown('fire')) steer.hold(now);
    steer.follow(out.mx, out.my, now);
  }

  /** A short touch or a flick: turn there and strike once. */
  private strike(ctx: AimContext, now: number): void {
    const { steer, sim } = this;
    const { strike: s, touch } = this.thumbs;
    s.on = false;
    if (s.flick) steer.push(s.x, s.y, ctx.angle, 0, now);
    else {
      const { shape, band } = touch.layout;
      const onPicture = s.y < shape.h - band;
      if (onPicture) screenToWorld((s.x - ctx.px) / ctx.scale, (s.y - ctx.py) / ctx.scale, ctx.angle, at);
      else at.x = at.y = 0;
      const { player: p, zombies: z } = sim?.s ?? NOBODY;
      const seek = !s.only && (s.sure || this.help > 0);
      const i = sim && seek ? nearestTarget(sim, p.x + at.x, p.y + at.y, THICK, s.sure) : -1;
      if (s.sure && !s.only && i < 0) return;
      if (i >= 0 && this.help > 0) steer.lookAt(z.x[i] - p.x, z.y[i] - p.y, now);
      else if (onPicture) steer.lookAt(at.x, at.y, now);
    }
    if (!s.only) this.thumbs.poke('fire');
  }
}

const NOBODY: { player: { x: number; y: number }; zombies: { x: ArrayLike<number>; y: ArrayLike<number> } } = {
  player: { x: 0, y: 0 },
  zombies: { x: [], y: [] },
};
