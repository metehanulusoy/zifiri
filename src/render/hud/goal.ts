import type { ActionId } from '../../app/settings.ts';
import { t } from '../../i18n/index.ts';
import { questView } from '../../sim/quest/view.ts';
import { DT, NIGHT_START } from '../../sim/time.ts';
import { iconPixels, ICON_SIZE } from '../../ui/icons/index.ts';
import { TILT } from '../bake.ts';
import { drawText, fill, textWidth, type Surface } from '../font.ts';
import type { HudView } from './hud.ts';
import { INK, stick, veil } from './ink.ts';

/** Room the day and the clock need in the upper left corner, and the widest line that is still read at a glance. */
const CORNER = 84;
const WIDEST = 236;
const LINE = 11;
/** How dark the plate behind the words is, 0..256: grass and snow are bright. */
const PLATE = 150;
/** What a key cap needs besides its letters. */
const CAP = 9;
/** The bars of a touch screen end here. */
const BARS = 62;
/** The star keeps this far from the border. */
const RIM = 15;
/** Free of the day, the clock and the bars: so far from the sides, or so far down. */
const BESIDE = 130;
const BELOW = 78;
/** From so many seconds before the night on, and this far away, edges.ts already shows the way home. */
const LATE = 90;
const AWAY = 420;

/** Breaks a sentence so that no line is wider than `most`. */
function wrap(text: string, most: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (line && textWidth(longer) > most) {
      out.push(line);
      line = word;
    } else line = longer;
  }
  if (line) out.push(line);
  return out;
}

/** A star at the rim of the picture while the place of the goal lies outside of it, with the way there in metres. */
function pointTo(s: Surface, v: HudView, x: number, y: number, top: number): void {
  const { cam, sim } = v;
  const { player: p, base, t: now } = sim.s;
  if (Number.isNaN(x) || cam.sees(x, y, -12, 0)) return;
  const wx = x - p.x;
  const wy = y - p.y;
  const atHome = Math.abs(x - base.x) + Math.abs(y - base.y) < 320;
  const away = Math.hypot(base.x - p.x, base.y - p.y) >= AWAY;
  if (atHome && away && (NIGHT_START - now) * DT <= LATE) return;
  const dx = wx * cam.cos - wy * cam.sin;
  const dy = (wx * cam.sin + wy * cam.cos) * TILT;
  const k = Math.min(
    (s.w / 2 - RIM - v.inset.right) / Math.max(0.001, Math.abs(dx)),
    (s.h / 2 - RIM - v.inset.bottom) / Math.max(0.001, Math.abs(dy)),
  );
  // The corners belong to the day, the needs and the ammunition, the middle of the upper rim to the words.
  const ax = Math.round(s.w / 2 + dx * k);
  const least = Math.abs(ax - s.w / 2) < s.w / 2 - BESIDE ? top : Math.max(top, BELOW + v.inset.top);
  const ay = Math.max(least, Math.min(s.h - 64 - v.inset.bottom, Math.round(s.h / 2 + dy * k)));
  stick(s, iconPixels('star'), ICON_SIZE, ICON_SIZE, ax - 8, ay - 8);
  const text = `${Math.round(Math.hypot(wx, wy) / 16)} m`;
  const w = textWidth(text);
  drawText(s, text, Math.max(2, Math.min(s.w - w - 2, ax - (w >> 1))), ay + 9, INK.text, 1, INK.dark);
}

/** The goal of the moment in the middle of the upper rim and, for a few seconds, how to reach it. */
export function drawGoal(s: Surface, v: HudView): void {
  const { mode } = v.sim.s.player;
  if (mode === 'dead' || mode === 'sleep') return;
  const q = questView(v.sim);
  // After the first day the goal waits in the notebook, and only its hint is worth the room.
  if (q.part !== 'first' && !q.tip) return;
  // A phone standing up has buttons beside the day, so there the goal gets a line of its own below both.
  const below = v.touch && s.h > s.w;
  const right = s.w - (below ? 8 + v.inset.right : Math.max(8 + v.inset.right, v.corner.w + 6));
  const left = v.inset.left + (below ? 8 : 0);
  const wide = below || right - left > WIDEST + 2 * CORNER;
  const most = Math.min(WIDEST, right - left - (below ? 0 : CORNER));
  const lines: { text: string; color: number; cap: string }[] = [];
  const count = q.need > 0 ? ` ${q.have}/${q.need}` : '';
  for (const text of wrap(t(q.key) + count, most)) lines.push({ text, color: INK.text, cap: '' });
  if (q.tip) {
    // The key stands on a small cap in front of the hint. Touch screens have no keys to name.
    const key = q.action && !v.touch ? v.key(q.action as ActionId) : '';
    wrap(t(q.tip), most - (key ? textWidth(key) + CAP : 0)).forEach((text, i) =>
      lines.push({ text, color: INK.gold, cap: i === 0 ? key : '' }),
    );
  }
  const width = (l: (typeof lines)[number]): number => textWidth(l.text) + (l.cap ? textWidth(l.cap) + CAP : 0);
  const widest = Math.max(...lines.map(width));
  const x0 = wide ? (left + right - widest) >> 1 : right - widest;
  let y = below ? Math.max(BARS + v.inset.top, v.corner.h) + 9 : 12 + v.inset.top;
  const tall = lines.length * LINE + 5;
  pointTo(s, v, q.x, q.y, y + tall + 8);
  veil(s, x0 - 5, y - 4, widest + 10, tall, INK.dark, PLATE);
  for (const l of lines) {
    let x = wide ? x0 + ((widest - width(l)) >> 1) : right - width(l);
    if (l.cap) {
      const w = textWidth(l.cap) + 5;
      fill(s, x, y - 1, w, 9, INK.text);
      drawText(s, l.cap, x + 3, y, INK.dark);
      x += w + CAP - 5;
    }
    drawText(s, l.text, x, y, l.color, 1, INK.dark);
    y += LINE;
  }
}
