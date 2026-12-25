import type { Sim } from '../../sim/sim.ts';
import { ZState } from '../../sim/state.ts';
import { DT, NIGHT_START, Part, partOf } from '../../sim/time.ts';
import { nextWave } from '../../sim/waves.ts';
import { TILT } from '../bake.ts';
import { BLOW_TIME, type Camera } from '../camera.ts';
import { BAYER } from '../composite.ts';
import { drawText, textWidth, type Surface } from '../font.ts';
import { ART, type Art } from './art.ts';
import { INK, stick } from './ink.ts';
import type { HudView } from './hud.ts';
import { freeNear } from './places.ts';
import { iconPixels, ICON_SIZE } from '../../ui/icons/index.ts';

/** From how far off a hunter that is out of the picture is still announced. */
export const NEAR = 260;
const MOST = 6;
const MARGIN = 13;
/** Left, top, right, bottom of a part of the display that has something else to say. */
export type Box = readonly [number, number, number, number];
/** Depth of the arc of a blow in its middle, and how wide it is: half a radian to each side. */
const DEEP = 12;
const WIDE = 1 - Math.cos(0.5);
/** Away from home by this much, the way back is shown from dusk on. */
const HOME = 420;

interface Group {
  n: number;
  /** Sum of directions on the screen. */
  x: number;
  y: number;
  sure: boolean;
}

/** Where the player stands on the display. */
export function middleOf(s: Surface, cam: Camera): { x: number; y: number } {
  const k = s.h / cam.h;
  return { x: s.w / 2 + cam.offX * k, y: s.h / 2 + cam.offY * k };
}

/** Where a direction from the player leaves the display, a little inside of its border. */
function rimOf(s: Surface, cam: Camera, dx: number, dy: number, margin: number): { x: number; y: number } {
  const { x, y } = middleOf(s, cam);
  const w = dx < 0 ? x - margin : s.w - margin - x;
  const h = dy < 0 ? y - margin : s.h - margin - y;
  const k = Math.min(w / Math.max(0.001, Math.abs(dx)), h / Math.max(0.001, Math.abs(dy)));
  return { x: Math.round(x + dx * k), y: Math.round(y + dy * k) };
}

const isAway = ({ sim }: HudView): boolean => sim.s.player.mode === 'dead' || sim.s.player.mode === 'sleep';

/** What is going on outside the picture, shown at its rim: hunters, the next wave, the way home. */
export class Edges {
  private readonly groups: Group[] = Array.from({ length: 16 }, () => ({ n: 0, x: 0, y: 0, sure: false }));
  /** What the display shows already. Every sign adds its own place. */
  private taken: Box[] = [];

  /** The rim lights up under everything else. */
  glow(s: Surface, v: HudView): void {
    if (isAway(v)) return;
    this.wave(s, v);
    this.blows(s, v.cam);
  }

  /** The signs come last: they look for a place that is not `taken`. Nobody can be seen under the boxes in `over`. */
  draw(s: Surface, v: HudView, taken: readonly Box[], over: readonly Box[] = []): void {
    const { sim, cam } = v;
    if (isAway(v)) return;
    this.taken = [...taken];
    this.waves(s, v);
    this.hunters(s, sim, cam, over);
    this.home(s, sim, cam);
  }

  /** Where a sign for this direction stands: its middle, with so much room to the sides and below. */
  private place(
    s: Surface,
    cam: Camera,
    d: { x: number; y: number },
    margin: number,
    wide: number,
    low: number,
  ): { x: number; y: number } {
    const { x, y } = rimOf(s, cam, d.x, d.y, margin);
    const at = freeNear([x - wide, y - 8, x + wide, y + low], this.taken, s.w, s.h);
    this.taken.push(at);
    return { x: at[0] + wide, y: at[1] + 8 };
  }

  private direction(cam: Camera, x: number, y: number): { x: number; y: number } {
    const dx = x * cam.cos - y * cam.sin;
    const dy = (x * cam.sin + y * cam.cos) * TILT;
    const d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }

  private hunters(s: Surface, sim: Sim, cam: Camera, over: readonly Box[]): void {
    const { player: p, zombies: z } = sim.s;
    // Whoever stands under the goal or a button is as good as out of the picture.
    const dot = s.h / cam.h;
    const covered = (x: number, y: number): boolean =>
      over.some(([x0, y0, x1, y1]) => x * dot > x0 && x * dot < x1 && y * dot > y0 && y * dot < y1);
    for (const g of this.groups) {
      g.n = g.x = g.y = 0;
      g.sure = false;
    }
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0 || z.prey[i] !== 0) continue;
      const state = z.state[i];
      const sure = state === ZState.Chase || state === ZState.Attack;
      if (!sure && state !== ZState.Investigate) continue;
      const dx = z.x[i] - p.x;
      const dy = z.y[i] - p.y;
      if (dx * dx + dy * dy > NEAR * NEAR) continue;
      if (cam.sees(z.x[i], z.y[i], -4, -14) && !covered(cam.sx(z.x[i], z.y[i]), cam.sy(z.x[i], z.y[i], 10)))
        continue;
      const d = this.direction(cam, dx, dy);
      const g = this.groups[(Math.round(Math.atan2(d.y, d.x) / (Math.PI / 8)) + 16) % 16];
      g.n++;
      g.x += d.x;
      g.y += d.y;
      g.sure ||= sure;
    }
    const list = this.groups.filter(g => g.n > 0).sort((a, b) => Number(b.sure) - Number(a.sure) || b.n - a.n);
    for (const g of list.slice(0, MOST)) {
      const text = g.n > 1 ? String(g.n) : '';
      const w = textWidth(text);
      const at = this.place(s, cam, { x: g.x / g.n, y: g.y / g.n }, MARGIN, text ? 8 + w : 8, 8);
      const a: Art = g.sure ? ART.eye : ART.eyeOpen;
      stick(s, a.px, a.w, a.h, at.x - (a.w >> 1), at.y - (a.h >> 1));
      if (text) {
        const left = at.x > s.w - 30 ? at.x - 7 - w : at.x + 7;
        drawText(s, text, left, at.y - 3, g.sure ? INK.gold : INK.clock, 1, INK.dark);
      }
    }
  }

  /** An arc lights up where the next wave will come from, a thin one when only the radio knows of it. */
  private wave(s: Surface, v: HudView): void {
    const w = nextWave(v.sim.s);
    if (!w) return;
    const beat = w.state === 1 ? 0.5 + 0.5 * Math.sin(v.time * 5) : 0;
    for (const way of w.ways) {
      const c = this.direction(v.cam, Math.cos(way), Math.sin(way));
      const mid = Math.atan2(c.y, c.x);
      for (let k = -26; k <= 26; k++) {
        if ((k & 3) === 3) continue;
        const a = mid + (k / 26) * 0.42;
        const at = rimOf(s, v.cam, Math.cos(a), Math.sin(a), 3);
        const deep = Math.round((1 - Math.abs(k) / 28) * (3 + beat * 3));
        for (let q = 0; q < deep; q++) {
          const x = Math.round(at.x - Math.cos(a) * q);
          const y = Math.round(at.y - Math.sin(a) * q);
          if (x >= 0 && y >= 0 && x < s.w && y < s.h) s.px[y * s.w + x] = q === 0 ? INK.red : INK.wave;
        }
      }
    }
  }

  /** While it comes, a red sign says so as well. */
  private waves(s: Surface, { sim, cam }: HudView): void {
    const w = nextWave(sim.s);
    if (w?.state !== 1) return;
    for (const way of w.ways) {
      const at = this.place(s, cam, this.direction(cam, Math.cos(way), Math.sin(way)), MARGIN + 6, 8, 8);
      stick(s, iconPixels('bang'), ICON_SIZE, ICON_SIZE, at.x - 8, at.y - 8);
    }
  }

  /** A blow from outside the picture: that side of the rim glows red and sinks back. */
  private blows(s: Surface, cam: Camera): void {
    const mid = middleOf(s, cam);
    for (const b of cam.blows) {
      const c = this.direction(cam, b.x, b.y);
      const left = b.t / BLOW_TIME;
      const deep = DEEP * left;
      const wide = WIDE * (0.3 + 0.7 * left);
      // Every pixel near the border asks for itself, so the arc has no gaps where it goes around a corner.
      for (let y = 0; y < s.h; y++) {
        const across = y < DEEP || y >= s.h - DEEP;
        for (let x = 0; x < s.w; x++) {
          if (!across && x === DEEP) x = s.w - DEEP;
          const dx = x - mid.x;
          const dy = y - mid.y;
          // One in the middle of the arc, nothing at its ends.
          const near = 1 - (1 - (dx * c.x + dy * c.y) / Math.sqrt(dx * dx + dy * dy)) / wide;
          if (near <= 0) continue;
          const k = 1 - Math.min(x, y, s.w - 1 - x, s.h - 1 - y) / (deep * near);
          if (k * 20 <= BAYER[((y & 3) << 2) | (x & 3)]) continue;
          s.px[y * s.w + x] = k > 0.75 ? INK.red : INK.hp;
        }
      }
    }
  }

  private home(s: Surface, sim: Sim, cam: Camera): void {
    const g = sim.s;
    const part = partOf(g.t);
    if (part !== Part.Dusk && part !== Part.Night && (NIGHT_START - g.t) * DT > 90) return;
    if (part === Part.Dawn) return;
    const dx = g.base.x - g.player.x;
    const dy = g.base.y - g.player.y;
    const far = Math.hypot(dx, dy);
    if (far < HOME || cam.sees(g.base.x, g.base.y, 0, 0)) return;
    // Sixteen pixels are a metre in this town.
    const text = `${Math.round(far / 16)} m`;
    const w = textWidth(text);
    const at = this.place(s, cam, this.direction(cam, dx, dy), MARGIN + 4, Math.max(8, (w + 1) >> 1), 18);
    stick(s, iconPixels('home'), ICON_SIZE, ICON_SIZE, at.x - 8, at.y - 8);
    drawText(s, text, at.x - (w >> 1), at.y + 9, INK.text, 1, INK.dark);
  }
}
