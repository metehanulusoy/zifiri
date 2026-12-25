import { hasText, t } from '../i18n/index.ts';
import { TICKS } from '../data/game.ts';
import type { ItemId } from '../data/items.ts';
import { STRUCTURES } from '../data/structures.ts';
import { SPECIAL } from '../data/zombies.ts';
import { REASONS } from '../sim/interact.ts';
import type { Sim } from '../sim/sim.ts';
import { GRAVITY } from '../sim/throw.ts';
import { iconBox, iconPixels, ICON_SIZE } from '../ui/icons/index.ts';
import { placeOf } from './actors/things.ts';
import { TILT } from './bake.ts';
import type { Camera } from './camera.ts';
import { drawText, fill, textWidth, type Surface } from './font.ts';
import type { Frame } from './frame.ts';
import type { Effects, Pop } from './fx/react.ts';
import type { Box } from './hud/edges.ts';
import { blend, INK, veil } from './hud/ink.ts';
import { Perch, touch } from './hud/places.ts';
import { threshold } from './threshold.ts';

const TONES: Record<Pop['tone'], number> = { good: INK.good, bad: INK.red, plain: INK.text, gold: INK.gold };
const BLACK = INK.dark;
/** Height of a line of words with accents and tails. */
const LETTER = 11;

/** A dotted line from the player to where the shot goes, for hands without a mouse. */
export interface AimDots {
  /** Direction in the world. */
  angle: number;
  /** Steady enough for a critical hit. */
  steady: boolean;
}

export interface SignView {
  /** Name of the interact key; empty on touch screens, where a button says what it does. */
  key: string;
  /** 2 for players who chose large letters, and on tiny screens. */
  scale: number;
  noiseRing: boolean;
  aim: AimDots | null;
  /** Parts of the picture that words cover, and everybody on his feet who matters. */
  taken: readonly Box[];
  /** The figure of the player. It is laid over the picture afterwards, so words under it could not be read. */
  body: Box | null;
  /** A page lies over the picture. What one could do out there waits until it is closed. */
  covered: boolean;
  /** Nothing hops for players who asked for a quiet picture. */
  calm: boolean;
  /** Seconds since the last picture. */
  dt: number;
}

/** The lower edge of rising words, just over the head of whoever they are about. */
const OVER = 33;
/** So long a new game tells the newcomer which figure is his, in seconds, and how high over his feet. */
const MEET = 8;
const MEET_AT = 27;

/** Signs that belong to a place in the world. They are drawn after the light, so darkness never hides them. */
export class Signs {
  /** Where the prompt of this picture stands. Rising words and the star of the goal keep clear of it. */
  readonly plate = { x: 0, y: 0, w: 0, h: 0 };
  private perch = new Perch(8, 0.4);
  /** What the prompt was about in the last picture. */
  private about = '';

  draw(sim: Sim, cam: Camera, f: Frame, fx: Effects, out: Surface, v: SignView): void {
    if (v.noiseRing || fx.rings.some(r => r.loud)) this.rings(cam, fx, out);
    this.landings(sim, cam, out);
    if (v.aim) this.dots(sim, cam, out, v.aim);
    this.tracers(cam, f, fx, out);
    this.slashes(sim, cam, fx, out);
    this.bars(sim, cam, fx, out);
    this.marks(sim, cam, fx, out, v.scale);
    const you = this.meet(sim, cam, out, v);
    const view = you ? { ...v, taken: [...v.taken, you] } : v;
    this.prompt(sim, cam, out, view);
    this.pops(cam, fx, out, view);
  }

  /** The first seconds of a game: a word over the head of the player, with an arrow down to him. */
  private meet({ s }: Sim, cam: Camera, out: Surface, { scale, calm, covered }: SignView): Box | null {
    const { player: p } = s;
    if (covered || s.day > 1 || s.tick > MEET * TICKS || p.mode !== 'free') return null;
    const text = t('hud.you');
    const w = textWidth(text, scale);
    const x = Math.round(cam.sx(p.x, p.y));
    const hop = calm ? 0 : Math.round(Math.abs(Math.sin(s.tick * 0.08)) * 3);
    const tip = Math.round(cam.sy(p.x, p.y, MEET_AT)) - hop;
    for (let j = 0; j < 6; j++) fill(out, x - 5 + j, tip - 5 + j, 11 - 2 * j, 1, BLACK);
    for (let j = 0; j < 4; j++) fill(out, x - 3 + j, tip - 4 + j, 7 - 2 * j, 1, INK.gold);
    const top = tip - 6 - 9 * scale;
    drawText(out, text, x - (w >> 1), top, INK.gold, scale, BLACK);
    return [x - Math.max(6, w >> 1) - 1, top - 1, x + Math.max(6, w >> 1) + 1, tip + hop];
  }

  /** How far a noise carried: a thin broken circle lying on the ground. */
  private rings(cam: Camera, fx: Effects, out: Surface): void {
    for (const r of fx.rings) {
      const k = r.t / 0.55;
      const radius = r.r * (1 - (1 - k) * (1 - k));
      const a = Math.round((r.loud ? 170 : 130) * (1 - k));
      const cx = cam.sx(r.x, r.y);
      const cy = cam.sy(r.x, r.y);
      const n = Math.max(24, Math.min(720, Math.ceil(radius * 6.3)));
      for (let i = 0; i < n; i++) {
        if (((i * 32) / n) % 1 > 0.55) continue;
        const w = (i / n) * Math.PI * 2;
        this.spot(
          out,
          cx + Math.cos(w) * radius,
          cy + Math.sin(w) * radius * TILT,
          r.loud ? INK.wave : INK.clock,
          a,
        );
      }
    }
  }

  /**
   * Where a gob of acid will come down: a ring on the ground, and a second one that closes in on it. The first stays
   * as long as the puddle burns: behind one's own wall nothing else of it can be seen.
   */
  private landings(sim: Sim, cam: Camera, out: Surface): void {
    for (const q of sim.s.patches)
      if (q.kind === 'acid') this.hoop(cam, out, q.x, q.y, q.radius, 230 * Math.min(1, q.t));
    for (const q of sim.s.shots) {
      if (q.kind !== 'acid') continue;
      const left = (q.vz + Math.sqrt(Math.max(0, q.vz * q.vz + 2 * GRAVITY * q.z))) / GRAVITY;
      const x = q.x + q.vx * left;
      const y = q.y + q.vy * left;
      this.hoop(cam, out, x, y, SPECIAL.acidRadius, 230);
      this.hoop(cam, out, x, y, SPECIAL.acidRadius + Math.min(1, left) * 22, 130);
    }
  }

  private hoop(cam: Camera, out: Surface, x: number, y: number, r: number, a: number): void {
    for (let k = 0; k < 40; k++) {
      if (k % 5 > 2) continue;
      const w = (k / 40) * Math.PI * 2;
      const px = cam.sx(x + Math.cos(w) * r, y + Math.sin(w) * r);
      const py = cam.sy(x + Math.cos(w) * r, y + Math.sin(w) * r);
      this.spot(out, px, py, INK.acid, a);
      this.spot(out, px + 1, py, INK.acid, a);
    }
  }

  private dots(sim: Sim, cam: Camera, out: Surface, aim: AimDots): void {
    const { player: p } = sim.s;
    for (const d of [40, 60, 80, 100]) {
      const x = Math.floor(cam.sx(p.x + Math.cos(aim.angle) * d, p.y + Math.sin(aim.angle) * d));
      const y = Math.floor(cam.sy(p.x + Math.cos(aim.angle) * d, p.y + Math.sin(aim.angle) * d, 12));
      const a = 210 - d;
      const color = aim.steady ? INK.gold : INK.text;
      for (const [i, j] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ])
        this.spot(out, x + i, y + j, color, a);
    }
  }

  private spot(out: Surface, x: number, y: number, color: number, a: number): void {
    const px = Math.floor(x);
    const py = Math.floor(y);
    if (px < 0 || py < 0 || px >= out.w || py >= out.h) return;
    const i = py * out.w + px;
    out.px[i] = blend(out.px[i], color, a);
  }

  /** Bullets: a bright thread at chest height that walls and bodies in front of it hide. */
  private tracers(cam: Camera, f: Frame, fx: Effects, out: Surface): void {
    const z = 13;
    for (const q of fx.tracers) {
      const ax = cam.sx(q.x0, q.y0);
      const ay = cam.sy(q.x0, q.y0, z);
      const bx = cam.sx(q.x1, q.y1);
      const by = cam.sy(q.x1, q.y1, z);
      const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)));
      const a = Math.round(230 * Math.min(1, q.t / 0.035));
      for (let i = 6; i < n; i++) {
        const k = i / n;
        const x = Math.floor(ax + (bx - ax) * k);
        const y = Math.floor(ay + (by - ay) * k);
        if (x < 0 || y < 0 || x >= out.w || y >= out.h) continue;
        if (f.Z[f.origin + y * f.stride + x] > z + 8) continue;
        this.spot(out, x, y, q.nail ? INK.clock : INK.gold, Math.round(a * (0.25 + 0.75 * k)));
      }
    }
  }

  /** The path of a blow, a pale sickle in front of the player. */
  private slashes(sim: Sim, cam: Camera, fx: Effects, out: Surface): void {
    const { player: p } = sim.s;
    for (const q of fx.slashes) {
      const k = q.t / 0.13;
      const from = -0.95 + k * 1.1;
      const to = -0.2 + k * 1.15;
      for (let w = from; w < to; w += 0.05)
        for (let r = q.reach - 5; r <= q.reach; r++) {
          const a = q.angle + (q.flip ? w : -w);
          const thin = (r - (q.reach - 5)) / 5;
          if (thin < 0.75 - ((w - from) / (to - from)) * 0.75) continue;
          this.spot(
            out,
            cam.sx(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r),
            cam.sy(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 11),
            INK.text,
            Math.round(190 * (1 - k)),
          );
        }
    }
  }

  /** How much a wall or a machine still takes: shown while it is being hit, or damaged and close. */
  private bars(sim: Sim, cam: Camera, fx: Effects, out: Surface): void {
    const { player: p, structures } = sim.s;
    for (const st of structures) {
      if (!st) continue;
      const full = STRUCTURES[st.kind].hp;
      const share = st.hp / full;
      const hit = fx.shakes.has(st.id);
      if (!hit && share > 0.97) continue;
      const { x, y } = placeOf(st);
      if (!hit && Math.abs(x - p.x) + Math.abs(y - p.y) > 70) continue;
      if (!cam.sees(x, y, 0, 40)) continue;
      const sx = Math.round(cam.sx(x, y)) - 8;
      const sy = Math.round(cam.sy(x, y, 28));
      fill(out, sx - 1, sy - 1, 18, 4, BLACK);
      fill(out, sx, sy, 16, 2, INK.empty);
      fill(
        out,
        sx,
        sy,
        Math.max(1, Math.round(16 * share)),
        2,
        share > 0.5 ? INK.good : share > 0.25 ? INK.stamina : INK.red,
      );
      // The quarter marks make the length readable without the colour.
      for (const q of [4, 8, 12]) fill(out, sx + q, sy + 1, 1, 1, BLACK);
    }
  }

  private marks(sim: Sim, cam: Camera, fx: Effects, out: Surface, scale: number): void {
    const { zombies: z } = sim.s;
    for (const m of fx.marks) {
      if (z.alive[m.zombie] === 0) continue;
      const x = Math.round(cam.sx(z.x[m.zombie], z.y[m.zombie]));
      const jump = m.t < 0.12 ? Math.round((1 - m.t / 0.12) * -4) : 0;
      const y = Math.round(cam.sy(z.x[m.zombie], z.y[m.zombie], 40 + scale * 4)) - jump;
      const text = m.saw ? '!' : '?';
      drawText(out, text, x - (textWidth(text, scale) >> 1), y, m.saw ? INK.red : INK.clock, scale, BLACK);
    }
  }

  /** Rising lines: what was picked up with its number and name, or only words. The newest stands at its own place. */
  private pops(cam: Camera, fx: Effects, out: Surface, { scale, taken, dt }: SignView): void {
    if (fx.pops.length === 0) return;
    const { plate } = this;
    const full = [...taken];
    if (plate.w > 0) full.push([plate.x, plate.y, plate.x + plate.w, plate.y + plate.h]);
    for (const q of fx.pops.toReversed()) {
      const thing = q.item !== '';
      const text = thing ? `+${q.n}` : hasText(q.text) ? t(q.text) : q.text;
      const name = thing ? t('item.' + q.item) : '';
      const b = thing ? iconBox(q.item as ItemId) : { x: 0, y: 0, w: 0, h: 0 };
      const width = (k: number): number => textWidth(text, k) + (thing ? b.w + 5 + textWidth(name, k) : 0);
      const k = width(scale) > out.w - 4 ? 1 : scale;
      const w = width(k);
      const h = Math.max(b.h, LETTER * k);
      const x = Math.max(2, Math.min(out.w - w - 2, Math.round(cam.sx(q.x, q.y)) - (w >> 1)));
      const y = Math.round(cam.sy(q.x, q.y, OVER + Math.min(1, q.t / 0.5) * 9)) - h;
      const at = q.perch.find([x, y, x + w, y + h], full, out.w, out.h, dt);
      full.push(at);
      const [left, top] = at;
      const line = top + ((h - LETTER * k) >> 1);
      drawText(out, text, left, line, TONES[q.tone], k, BLACK);
      if (!thing) continue;
      const icon = left + textWidth(text, k) + 2;
      const px = iconPixels(q.item as ItemId);
      for (let j = 0; j < b.h; j++)
        for (let i = 0; i < b.w; i++) {
          const c = px[(b.y + j) * ICON_SIZE + b.x + i];
          if (c !== 0) fill(out, icon + i, top + ((h - b.h) >> 1) + j, 1, 1, c);
        }
      drawText(out, name, icon + b.w + 3, line, TONES[q.tone], k, BLACK);
    }
  }

  /** Key cap and what it does, over the thing it is about. While the work runs, a bar fills up instead. */
  private prompt(sim: Sim, cam: Camera, out: Surface, v: SignView): void {
    const { player: p } = sim.s;
    this.plate.w = 0;
    if (p.mode === 'dead') return;
    if (p.action && p.action.total > 0.05) {
      const w = 26;
      const x = Math.round(cam.sx(p.x, p.y)) - w / 2;
      const y = Math.round(cam.sy(p.x, p.y, 40));
      fill(out, x - 1, y - 1, w + 2, 5, BLACK);
      fill(out, x, y, w, 3, INK.empty);
      fill(out, x, y, Math.round((w * p.action.t) / p.action.total), 3, INK.gold);
      return;
    }
    const f = p.focus;
    const { key } = v;
    // The keys belong to an open page.
    if (!f || p.mode !== 'free' || v.covered) return;
    threshold(sim, cam, out);
    const label = t(f.label, { arg: f.arg });
    const can = !REASONS.has(f.label);
    const capOf = (k: number): number => (can && key !== '' ? textWidth(key, k) + 6 * k : 0);
    const wide = (k: number): number => capOf(k) + textWidth(label, k) + 8 * k;
    // Smaller letters are better than half a sentence.
    const k = wide(v.scale) > out.w - 4 ? 1 : v.scale;
    const w = wide(k);
    const h = 13 * k;
    const sx = Math.round(cam.sx(f.x, f.y));
    const sy = Math.round(cam.sy(f.x, f.y));
    const left = Math.max(2, Math.min(out.w - w - 2, sx - (w >> 1)));
    let own: Box = [left, Math.max(2, sy - 34 - h), left + w, Math.max(2, sy - 34 - h) + h];
    if (v.body && touch(own, v.body) && v.body[1] - 4 >= h)
      own = [left, v.body[1] - 2 - h, left + w, v.body[1] - 2];
    const about = `${f.kind}${f.id}${f.label}`;
    if (about !== this.about) this.perch = new Perch(8, 0.4);
    this.about = about;
    // Neither over the thing itself, when the place above it is taken.
    const at = this.perch.find(own, [...v.taken, [sx - 7, sy - 14, sx + 7, sy + 4]], out.w, out.h, v.dt);
    // On glass the button says the same, so there it need not look for another place.
    if (at !== own && key === '') return;
    const [x, y] = at;
    const cap = capOf(k);
    Object.assign(this.plate, { x, y, w, h });
    veil(out, x, y, w, h, BLACK, 214);
    if (cap > 0) {
      fill(out, x + 2 * k, y + 2 * k, cap - 2 * k, 9 * k, INK.text);
      fill(out, x + 2 * k, y + 10 * k, cap - 2 * k, k, INK.dim);
      drawText(out, key, x + 4 * k, y + 3 * k, BLACK, k);
    }
    drawText(out, label, x + cap + 4 * k, y + 3 * k, can ? INK.text : INK.dim, k);
  }
}
