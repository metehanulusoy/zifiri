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
import { iconPixels, ICON_SIZE } from '../../ui/icons/index.ts';

/** From how far off a hunter that is out of the picture is still announced. */
const NEAR = 260;
const MOST = 6;
const MARGIN = 13;
/** Left, top, right, bottom of a part of the display that has something else to say. */
export type Box = readonly [number, number, number, number];
/** Half of the room a sign needs. */
const ROOM = 9;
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

/** What is going on outside the picture, shown at its rim: hunters, the next wave, the way home. */
export class Edges {
  private readonly groups: Group[] = Array.from({ length: 16 }, () => ({ n: 0, x: 0, y: 0, sure: false }));
  private taken: readonly Box[] = [];

  draw(s: Surface, v: HudView, taken: readonly Box[]): void {
    const { sim, cam } = v;
    this.taken = taken;
    const { player: p } = sim.s;
    if (p.mode === 'dead' || p.mode === 'sleep') return;
    this.wave(s, v);
    this.blows(s, cam);
    this.hunters(s, sim, cam);
    this.home(s, sim, cam);
  }

  /** Where a direction leaves the picture, a little inside of its border. */
  private rim(s: Surface, dx: number, dy: number, margin: number): { x: number; y: number } {
    const w = s.w / 2 - margin;
    const h = s.h / 2 - margin;
    const k = Math.min(w / Math.max(0.001, Math.abs(dx)), h / Math.max(0.001, Math.abs(dy)));
    return { x: Math.round(s.w / 2 + dx * k), y: Math.round(s.h / 2 + dy * k) };
  }

  /** The same for signs: they make room for whatever the corners show. */
  private place(s: Surface, dx: number, dy: number, margin: number): { x: number; y: number } {
    const at = this.rim(s, dx, dy, margin);
    for (const [x0, y0, x1, y1] of this.taken) {
      if (at.x <= x0 - ROOM || at.x >= x1 + ROOM || at.y <= y0 - ROOM || at.y >= y1 + ROOM) continue;
      // Out by the shorter way, always towards the middle of the picture.
      const x = (x0 + x1) / 2 < s.w / 2 ? x1 + ROOM : x0 - ROOM;
      const y = (y0 + y1) / 2 < s.h / 2 ? y1 + ROOM : y0 - ROOM;
      const wide = x0 > 0 && x1 < s.w;
      if (wide || Math.abs(y - at.y) < Math.abs(x - at.x)) at.y = y;
      else at.x = x;
    }
    return at;
  }

  private direction(cam: Camera, x: number, y: number): { x: number; y: number } {
    const dx = x * cam.cos - y * cam.sin;
    const dy = (x * cam.sin + y * cam.cos) * TILT;
    const d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }

  private hunters(s: Surface, sim: Sim, cam: Camera): void {
    const { player: p, zombies: z } = sim.s;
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
      if (dx * dx + dy * dy > NEAR * NEAR || cam.sees(z.x[i], z.y[i], -4, -14)) continue;
      const d = this.direction(cam, dx, dy);
      const g = this.groups[(Math.round(Math.atan2(d.y, d.x) / (Math.PI / 8)) + 16) % 16];
      g.n++;
      g.x += d.x;
      g.y += d.y;
      g.sure ||= sure;
    }
    const list = this.groups.filter(g => g.n > 0).sort((a, b) => Number(b.sure) - Number(a.sure) || b.n - a.n);
    for (const g of list.slice(0, MOST)) {
      const at = this.place(s, g.x / g.n, g.y / g.n, MARGIN);
      const a: Art = g.sure ? ART.eye : ART.eyeOpen;
      stick(s, a.px, a.w, a.h, at.x - (a.w >> 1), at.y - (a.h >> 1));
      if (g.n > 1) {
        const text = String(g.n);
        const w = textWidth(text);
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
        const at = this.rim(s, Math.cos(a), Math.sin(a), 3);
        const deep = Math.round((1 - Math.abs(k) / 28) * (3 + beat * 3));
        for (let q = 0; q < deep; q++) {
          const x = Math.round(at.x - Math.cos(a) * q);
          const y = Math.round(at.y - Math.sin(a) * q);
          if (x >= 0 && y >= 0 && x < s.w && y < s.h) s.px[y * s.w + x] = q === 0 ? INK.red : INK.wave;
        }
      }
      if (w.state !== 1) continue;
      const at = this.place(s, c.x, c.y, MARGIN + 6);
      stick(s, iconPixels('bang'), ICON_SIZE, ICON_SIZE, at.x - 8, at.y - 8);
    }
  }

  /** A blow from outside the picture: that side of the rim glows red and sinks back. */
  private blows(s: Surface, cam: Camera): void {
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
          const dx = x - s.w / 2;
          const dy = y - s.h / 2;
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
    const d = this.direction(cam, dx, dy);
    const at = this.place(s, d.x, d.y, MARGIN + 4);
    stick(s, iconPixels('home'), ICON_SIZE, ICON_SIZE, at.x - 8, at.y - 8);
    // Sixteen pixels are a metre in this town.
    const text = `${Math.round(far / 16)} m`;
    const w = textWidth(text);
    drawText(s, text, Math.max(2, Math.min(s.w - w - 2, at.x - (w >> 1))), at.y + 9, INK.text, 1, INK.dark);
  }
}
