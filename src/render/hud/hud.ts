import type { ActionId } from '../../app/settings.ts';
import { BAG, ITEMS } from '../../data/items.ts';
import { HEAT, LIGHTS, NEEDS } from '../../data/player.ts';
import { TRUCK } from '../../data/vehicles.ts';
import { WEAPONS, type WeaponId } from '../../data/weapons.ts';
import { t } from '../../i18n/index.ts';
import { countIn } from '../../sim/bag.ts';
import { isAfraid, isCold, maxHealth, maxStamina } from '../../sim/fitness.ts';
import { glareFactor, isWasted } from '../../sim/glare.ts';
import type { Sim } from '../../sim/sim.ts';
import type { GameState } from '../../sim/state.ts';
import { clockText, DT, isNight, isRed, NIGHT_START, Part, partOf } from '../../sim/time.ts';
import { iconBox, iconPixels, ICON_SIZE, type IconId } from '../../ui/icons/index.ts';
import type { Camera } from '../camera.ts';
import { BAYER } from '../composite.ts';
import { drawText, fill, outlineBox, textWidth, type Surface } from '../font.ts';
import { ART, type ArtId } from './art.ts';
import { Edges, type Box } from './edges.ts';
import { drawGoal } from './goal.ts';
import { blend, gauge, INK, stick, veil } from './ink.ts';

export interface HudView {
  sim: Sim;
  cam: Camera;
  /** Touch screens keep the lower corners free for the thumbs. */
  touch: boolean;
  /** CSS pixels per pixel of the display. */
  css: number;
  /** Small buttons for the fingers in the upper right corner, in pixels of the display. */
  corner: { w: number; h: number };
  /** Notches and rounded corners, in pixels of the display. */
  inset: { top: number; right: number; bottom: number; left: number };
  time: number;
  placing: boolean;
  /** Three, two, one before the game goes on after a pause, else 0. */
  count?: number;
  /** How bright the picture is behind the day and the clock, 0..1: snow swallows letters. */
  bright: number;
  key(action: ActionId): string;
}

const SLOT = 19;
const GAP = 3;
const AMMO_ART: Record<string, ArtId> = {
  ammo9: 'round',
  shells: 'shell',
  rifle: 'rifle',
  nails: 'nail',
  arrows: 'arrow',
  fuel: 'drop',
};

/** Everything the player has to know at a glance, and nothing else. Drawn on its own canvas, at its own size. */
export class Hud {
  readonly s: Surface = { w: 0, h: 0, px: new Uint32Array(0) };
  private readonly edges = new Edges();
  private slots = { x: 0, y: 0, size: SLOT, gap: GAP };

  resize(w: number, h: number): void {
    if (w === this.s.w && h === this.s.h) return;
    this.s.w = w;
    this.s.h = h;
    this.s.px = new Uint32Array(w * h);
  }

  /** Which quick slot is under a point of the display, -1 for none. */
  slotAt(x: number, y: number): number {
    const { slots: q } = this;
    if (y < q.y - 3 || y > q.y + q.size + 3) return -1;
    const i = Math.floor((x - q.x + q.gap / 2) / (q.size + q.gap));
    return i >= 0 && i < BAG.hot ? i : -1;
  }

  draw(v: HudView): void {
    const { s } = this;
    s.px.fill(0);
    const { player: p } = v.sim.s;
    if (v.bright > 0.02) this.shade(v);
    this.edges.draw(s, v, this.corners(v));
    const below = this.top(v);
    if (p.mode === 'dead') return;
    this.body(v, below);
    this.quick(v);
    drawGoal(s, v);
    if (p.vehicle >= 0) this.dash(v);
    else this.ammo(v);
    if (v.placing) this.hints(v);
    if (v.count) {
      // Below the player's feet: news, captions and the names of things have the rest of the picture.
      const text = String(v.count);
      const k = s.h > s.w ? 3 : 5;
      const y = s.h > s.w ? this.slots.y - 7 * k - 6 : Math.round(s.h * 0.6);
      drawText(s, text, (s.w - textWidth(text, k)) >> 1, y, INK.text, k, INK.dark);
    }
  }

  /** The parts of the display that are taken, for the signs at the rim. */
  private corners(v: HudView): Box[] {
    const { s, slots: q } = this;
    const { left, right, top, bottom } = v.inset;
    const end = q.x + BAG.hot * (q.size + q.gap);
    if (v.touch)
      return [
        [0, 0, 100 + left, 92 + top],
        [s.w - v.corner.w, 0, s.w, v.corner.h],
        [q.x, q.y - 40, end, s.h],
      ];
    return [
      [0, 0, 112 + left, 62 + top],
      [0, s.h - 58 - bottom, 98 + left, s.h],
      [q.x, q.y, end, s.h],
      [s.w - 78 - right, s.h - 62 - bottom, s.w, s.h],
    ];
  }

  private icon(id: IconId, x: number, y: number): number {
    const b = iconBox(id);
    const px = iconPixels(id);
    for (let j = 0; j < b.h; j++)
      for (let i = 0; i < b.w; i++) {
        const c = px[(b.y + j) * ICON_SIZE + b.x + i];
        if (c !== 0) fill(this.s, x + i, y + j, 1, 1, c);
      }
    return b.w;
  }

  private art(id: ArtId, x: number, y: number): number {
    const a = ART[id];
    stick(this.s, a.px, a.w, a.h, x, y);
    return a.w;
  }

  /** The brighter the picture behind the letters, the darker the corner gets. Mixed like every other shade. */
  private shade(v: HudView): void {
    const { w, px } = this.s;
    const wide = Math.min(w, 132 + v.inset.left);
    const tall = 74 + v.inset.top;
    for (let y = 0; y < tall; y++)
      for (let x = 0; x < wide; x++) {
        const far = Math.max(x / wide, y / tall);
        const k = (1 - far * far) * v.bright * 5 + BAYER[((y & 3) << 2) | (x & 3)] / 16;
        if (k >= 1) px[y * w + x] = blend(0, INK.dark, Math.min(4, k | 0) * 42);
      }
  }

  /** Day, clock and wave, and the two things that make a night worse: noise and glare. */
  private top(v: HudView): number {
    const { s } = this;
    const g = v.sim.s;
    const x = 10 + v.inset.left;
    let y = 13 + v.inset.top;
    const red = isRed(g.day);
    const day = t('hud.day', { n: g.day });
    drawText(s, day, x, y, red ? INK.red : INK.text, 2, INK.dark);
    if (red) this.icon('redMoon', x + textWidth(day, 2) + 7, y);
    y += 19;
    const clock = clockText(g);
    drawText(s, clock, x, y, INK.clock, 1, INK.dark);
    let cx = x + textWidth(clock) + 8;
    const part = partOf(g.t);
    const { waves, calm } = g.night;
    const now = waves.filter(w => w.state > 0).length;
    if (part === Part.Dusk) {
      const left = Math.max(0, Math.ceil((NIGHT_START - g.t) * DT));
      cx += this.icon('moon', cx, y - 2) + 3;
      drawText(s, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, cx, y, INK.wave, 1, INK.dark);
    } else if (part === Part.Night && now > 0 && !calm) {
      const text = t('hud.wave', { n: now, m: waves.length });
      drawText(s, text, cx, y, INK.wave, 1, INK.dark);
      cx += textWidth(text) + 5;
      if (waves[now - 1].state === 1 && Math.floor(v.time * 3) % 2 === 0)
        drawText(s, '!', cx, y, INK.red, 1, INK.dark);
    } else if (g.player.mode === 'sleep') {
      cx += this.art('next', cx, y) + 3;
      drawText(s, t('hud.fast'), cx, y, INK.clock, 1, INK.dark);
    } else if (calm) drawText(s, t('hud.quiet'), cx, y, INK.clock, 1, INK.dark);
    y += 12;
    return this.dangers(g, x, y) ? y + 13 : y;
  }

  private dangers(g: GameState, x: number, y: number): boolean {
    const { s } = this;
    const { player: p } = g;
    let cx = x;
    const cell = Math.floor(p.y / HEAT.cell) * HEAT.cells + Math.floor(p.x / HEAT.cell);
    const heat = g.heat[cell] ?? 0;
    if (heat >= HEAT.calls * 0.6) {
      cx += this.art('ear', cx, y - 1) + 2;
      // Three waves beside the ear: one is a warning, three is a horde on its way.
      const level = heat >= 90 ? 3 : heat >= HEAT.calls ? 2 : 1;
      for (let k = 0; k < level; k++) {
        const h = 3 + k * 2;
        const color = level === 1 ? INK.text : INK.red;
        fill(s, cx + k * 3 + 1, y + 4 - (h >> 1), 1, h, INK.dark);
        fill(s, cx + k * 3, y + 3 - (h >> 1), 1, h, color);
      }
      cx += level * 3 + 5;
    }
    const share = Math.round((glareFactor(g) - 1) * 100);
    // It turns red while the number is growing: that is the moment for the switch.
    const grows = isWasted(g);
    if ((share > 0 || grows) && (isNight(g) || partOf(g.t) === Part.Dusk)) {
      cx += this.icon('bulb', cx, y - 3) + 3;
      const text = t('hud.glare', { n: share });
      drawText(s, text, cx, y, grows ? INK.wave : INK.text, 1, INK.dark);
      cx += textWidth(text);
    }
    return cx > x;
  }

  /** Health and breath, and the needs that have become urgent. */
  private body(v: HudView, below: number): void {
    const { s } = this;
    const g = v.sim.s;
    const { player: p } = g;
    const x = 12 + v.inset.left;
    const w = v.touch ? 58 : 70;
    const y = v.touch ? below + 2 : s.h - 29 - v.inset.bottom;
    const step = v.touch ? 9 : 11;
    this.art('heart', x, y - 1);
    gauge(s, x + 10, y, w, 5, p.hp / maxHealth(g), INK.hp, INK.hpTop);
    this.art('bolt', x, y + step - 1);
    gauge(s, x + 10, y + step, w, 5, p.stamina / maxStamina(g), INK.stamina, INK.staminaTop);
    const list: { icon?: IconId; art?: ArtId; level: number }[] = [];
    const need = (icon: IconId, value: number): void => {
      if (value <= NEEDS.warnAt) list.push({ icon, level: value <= 0 ? 3 : value <= NEEDS.badAt ? 2 : 1 });
    };
    need('drop', p.water);
    need('bread', p.food);
    need('sleep', p.sleep);
    if (p.infection >= NEEDS.biteInfection)
      list.push({ art: 'germ', level: p.infection > 70 ? 3 : p.infection > NEEDS.infectionRunsAt ? 2 : 1 });
    if (p.bleed > 0) list.push({ art: 'blood', level: 3 });
    if (isCold(g)) list.push({ icon: 'snow', level: 2 });
    if (isAfraid(g)) list.push({ art: 'eye', level: 2 });
    let cx = x;
    const cy = v.touch ? y + step + 9 : y - 22;
    for (const q of list) {
      const wide = q.icon ? this.icon(q.icon, cx, cy) : this.art(q.art!, cx, cy + 2);
      // Dots under the picture say how bad it is.
      for (let k = 0; k < 3; k++) {
        const color = k < q.level ? (q.level === 1 ? INK.text : INK.red) : INK.line;
        fill(s, cx + (wide >> 1) - 4 + k * 3, cy + 15, 2, 2, color);
      }
      cx += Math.max(12, wide) + 5;
    }
  }

  private quick(v: HudView): void {
    const { s } = this;
    const { player: p } = v.sim.s;
    const n = BAG.hot;
    const free = s.w - v.inset.left - v.inset.right;
    // A finger needs 44 CSS pixels; a mouse needs nothing.
    const want = v.touch ? Math.ceil(44 / v.css) : SLOT;
    const gap = v.touch ? 2 : GAP;
    const size = Math.max(SLOT, Math.min(want, Math.floor((free - 8) / n) - gap));
    const x = v.inset.left + ((free - n * (size + gap) + gap) >> 1);
    const y = s.h - 9 - size - v.inset.bottom + (v.touch ? 5 : 0);
    this.slots = { x, y, size, gap };
    for (let i = 0; i < n; i++) {
      const sx = x + i * (size + gap);
      const on = i === p.hot;
      fill(s, sx - 1, y - 1, size + 2, size + 2, INK.dark);
      fill(s, sx, y, size, size, INK.slot);
      outlineBox(s, sx, y, size, size, on ? INK.text : INK.line);
      const st = p.slots[i];
      if (!st) continue;
      const at = (size - ICON_SIZE) >> 1;
      stick(s, iconPixels(st.id), ICON_SIZE, ICON_SIZE, sx + at, y + at);
      if (st.n > 1) {
        const text = String(st.n);
        drawText(s, text, sx + size - 2 - textWidth(text), y + size - 9, INK.text, 1, INK.dark);
      }
      if (ITEMS[st.id].group === 'weapon' && (st.q ?? 1) < 0.5) {
        const q = Math.max(0, st.q ?? 1);
        fill(s, sx + 2, y + size - 4, size - 4, 2, INK.dark);
        fill(s, sx + 2, y + size - 4, Math.max(1, Math.round((size - 4) * q)), 2, q < 0.2 ? INK.red : INK.stamina);
      }
    }
  }

  private ammo(v: HudView): void {
    const { s } = this;
    const { player: p } = v.sim.s;
    const st = p.slots[p.hot];
    const right = v.touch
      ? this.slots.x + BAG.hot * (this.slots.size + this.slots.gap) - 2
      : s.w - 11 - v.inset.right;
    let y = v.touch ? this.slots.y - 20 : s.h - 26 - v.inset.bottom;
    const w = st && ITEMS[st.id].group === 'weapon' ? WEAPONS[st.id as WeaponId] : null;
    if (st && w?.type === 'gun') {
      const spare = countIn(p.slots, w.ammo);
      const text = `${Math.floor(st.mag ?? 0)}/${spare}`;
      const dry = (st.mag ?? 0) < 1;
      const x = right - textWidth(text, 2);
      drawText(s, text, x, y, dry && spare === 0 ? INK.red : INK.text, 2, INK.dark);
      const a = ART[AMMO_ART[w.ammo]];
      stick(s, a.px, a.w, a.h, x - a.w - 4, y + ((14 - a.h) >> 1));
      if (p.reload > 0) {
        gauge(s, x, y + 17, right - x, 2, 1 - Math.min(1, p.reload / w.reload), INK.text, INK.text);
        const word = t('hud.reload');
        drawText(s, word, right - textWidth(word), y - 11, INK.clock, 1, INK.dark);
      } else if (dry) {
        const word = spare > 0 ? v.key('reload') : t('hud.empty');
        drawText(s, word, right - textWidth(word), y - 11, INK.wave, 1, INK.dark);
      }
      y -= dry || p.reload > 0 ? 24 : 13;
    } else y += 4;
    const { light } = p;
    if (!light.owned) return;
    const share = light.charge / LIGHTS.flashlight.life;
    if (!light.on && share > 0.2) return;
    // The torch: a bulb and a cell with four quarters.
    const cells = Math.ceil(share * 4 - 0.01);
    const x = right - 17;
    fill(s, x - 1, y - 1, 18, 7, INK.dark);
    fill(s, x + 16, y + 1, 2, 3, INK.dark);
    const full = cells <= 1 ? INK.red : light.dim ? INK.clock : INK.text;
    for (let k = 0; k < 4; k++) fill(s, x + 1 + k * 4, y + 1, 3, 3, k < cells ? full : INK.empty);
    // Turned down the bulb hangs lower and half in the dark.
    this.icon('bulb', x - 13, y - 3);
    if (light.dim) veil(s, x - 14, y - 4, 12, 13, INK.dark, 128);
  }

  /** Behind the wheel the lower right corner is the dashboard. */
  private dash(v: HudView): void {
    const { s } = this;
    const car = v.sim.s.vehicles[v.sim.s.player.vehicle];
    if (!car) return;
    const right = v.touch
      ? this.slots.x + BAG.hot * (this.slots.size + this.slots.gap) - 2
      : s.w - 11 - v.inset.right;
    const y = v.touch ? this.slots.y - 34 : s.h - 26 - v.inset.bottom;
    const unit = t('hud.speed');
    const speed = String(Math.round(Math.abs(car.speed) * 0.3));
    const x = right - textWidth(unit) - 4 - textWidth(speed, 2);
    drawText(s, speed, x, y, INK.text, 2, INK.dark);
    drawText(s, unit, right - textWidth(unit), y + 7, INK.clock, 1, INK.dark);
    if (car.kind !== 'truck') return;
    const line = (icon: IconId, share: number, k: number): void => {
      const gy = y - 10 - k * 12;
      const b = iconBox(icon);
      this.icon(icon, right - 46 - b.w, gy + 2 - (b.h >> 1));
      gauge(
        s,
        right - 42,
        gy,
        42,
        4,
        share,
        share < 0.2 ? INK.hp : INK.stamina,
        share < 0.2 ? INK.hpTop : INK.staminaTop,
      );
    };
    line('fuel', car.fuel / TRUCK.tank, 0);
    line('truck', car.hp / TRUCK.hp, 1);
  }

  private hints(v: HudView): void {
    const parts = [
      `${v.key('fire')}: ${t('hud.place')}`,
      `${v.key('reload')}: ${t('hud.rotate')}`,
      `${v.key('pause')}: ${t('hud.cancel')}`,
    ];
    const text = parts.join('   ');
    const w = textWidth(text);
    const x = (this.s.w - w) >> 1;
    drawText(this.s, text, x, this.slots.y - 14, INK.text, 1, INK.dark);
  }
}
