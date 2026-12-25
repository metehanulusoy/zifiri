import type { ActionId } from '../../app/settings.ts';
import { hasText, t } from '../../i18n/index.ts';
import { inBase } from '../../sim/bag.ts';
import { questView } from '../../sim/quest/view.ts';
import { DT, NIGHT_START } from '../../sim/time.ts';
import { iconPixels, ICON_SIZE } from '../../ui/icons/index.ts';
import { MAP, TILE, type Building } from '../../world/grid.ts';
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
/** The head of the player reaches so far over the middle of the picture, in pixels of the world. */
const HEAD = 20;
/** The star keeps this far from the border. */
const RIM = 15;
/** The buttons round a thumb reach so much further in than the small ones in the upper corner. */
const THUMBS = 1.5;
/** Over the place itself hangs a small star. */
const MARK = [
  '....#....',
  '...###...',
  '#########',
  '.#######.',
  '..#####..',
  '..##.##..',
  '.........',
  '...###...',
  '....#....',
];
/** So far over the ground, in pixels of the world: above the words of a prompt, or just above a wall that is cut down. */
const HIGH = 34;
const LOW = 12;
/** The prompt of a thing this close to the goal says more than a star. */
const NEAR = 24;
/** Free of the day, the clock and the bars: so far from the sides, or so far down. */
const BESIDE = 130;
const BELOW = 78;
/** From so many seconds before the night on, and this far away, edges.ts already shows the way home. */
const LATE = 90;
const AWAY = 420;

const room = (caps: readonly string[]): number => caps.reduce((w, c) => w + textWidth(c) + CAP, 0);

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

/** The house in which the player stands. */
function houseAround({ sim }: HudView): Building | undefined {
  const { player: p } = sim.s;
  const id = sim.world.building[Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE)];
  return id === 0 ? undefined : sim.world.buildings.find(q => q.id === id);
}

/** Is the goal the base or a house, and the player already inside? Then its middle is nothing to walk to. */
function isAround({ sim }: HudView, house: Building | undefined, x: number, y: number): boolean {
  const { base } = sim.s;
  if (x === base.x && y === base.y) return inBase(sim.s);
  return !!house && x === (house.x + house.w / 2) * TILE && y === (house.y + house.l / 2) * TILE;
}

/** Whoever is inside sees the near walls cut down, and a star over a door in one of them comes down as well. */
function heightOf({ cam }: HudView, house: Building | undefined, x: number, y: number): number {
  if (!house) return HIGH;
  const { x: tx, y: ty, w, l } = house;
  const faces =
    (y === ty * TILE && cam.cos < 0) ||
    (y === (ty + l) * TILE && cam.cos > 0) ||
    (x === tx * TILE && cam.sin < 0) ||
    (x === (tx + w) * TILE && cam.sin > 0);
  return faces ? LOW : HIGH;
}

/** The upper corners belong to the day and the needs, on glass also to the buttons, and the middle to the words. */
function highest(s: Surface, v: HudView, x: number, top: number): number {
  const free = x > BESIDE && (x < s.w - BESIDE || !v.touch);
  return free ? top : Math.max(top, BELOW + v.inset.top);
}

/** The small star over a goal that is in the picture, or under it when the words are in the way. */
function mark(s: Surface, v: HudView, x: number, y: number, top: number): void {
  const { cam, sim } = v;
  const { focus } = sim.s.player;
  const house = houseAround(v);
  if (isAround(v, house, x, y) || (focus && Math.hypot(focus.x - x, focus.y - y) < NEAR)) return;
  // The picture and the display have pixels of their own size.
  const k = s.w / (cam.w - 1);
  const px = Math.round(cam.sx(x, y) * k);
  const least = highest(s, v, px, top);
  const over = Math.round(cam.sy(x, y, heightOf(v, house, x, y)) * k) - MARK.length;
  const under = Math.max(least, Math.round(cam.sy(x, y) * k) + 6);
  const rows = over < least ? [...MARK].reverse() : MARK;
  const py = (over < least ? under : over) - (Math.floor(v.time * 2) % 2);
  for (const [dx, dy, color] of [
    [0, 1, INK.dark],
    [1, 0, INK.dark],
    [-1, 0, INK.dark],
    [0, -1, INK.dark],
    [0, 0, INK.gold],
  ])
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] === '#') fill(s, px + i - 4 + dx, py + j + dy, 1, 1, color);
    });
}

/** Shows where the goal lies: a star at the rim with the way there in metres, or a small one over the place itself. */
function pointTo(s: Surface, v: HudView, x: number, y: number, top: number): void {
  const { cam, sim } = v;
  const { player: p, base, t: now } = sim.s;
  if (Number.isNaN(x)) return;
  if (cam.sees(x, y, -12, 0)) {
    mark(s, v, x, y, top);
    return;
  }
  const wx = x - p.x;
  const wy = y - p.y;
  const atHome = Math.abs(x - base.x) + Math.abs(y - base.y) < 320;
  const away = Math.hypot(base.x - p.x, base.y - p.y) >= AWAY;
  if (atHome && away && (NIGHT_START - now) * DT <= LATE) return;
  const dx = wx * cam.cos - wy * cam.sin;
  const dy = (wx * cam.sin + wy * cam.cos) * TILT;
  // Lying down both sides of a phone belong to the thumbs.
  const side = v.touch && s.w > s.h ? v.corner.w * THUMBS : v.inset.right;
  const k = Math.min(
    (s.w / 2 - RIM - side) / Math.max(0.001, Math.abs(dx)),
    (s.h / 2 - RIM - v.inset.bottom) / Math.max(0.001, Math.abs(dy)),
  );
  const ax = Math.round(s.w / 2 + dx * k);
  const least = highest(s, v, ax, top);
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
  // A phone standing up has bars and buttons beside the day, so there the goal gets a line of its own below both.
  const below = s.h > s.w;
  const right = s.w - (below ? 8 + v.inset.right : Math.max(8 + v.inset.right, v.corner.w + 6));
  const left = v.inset.left + (below ? 8 : 0);
  const wide = below || right - left > WIDEST + 2 * CORNER;
  const free = right - left - (below ? 0 : wide ? 2 * CORNER : CORNER);
  const lines: { text: string; color: number; caps: string[] }[] = [];
  const count = q.need > 0 ? ` ${q.have}/${q.need}` : '';
  for (const text of wrap(t(q.key) + count, Math.min(WIDEST, free)))
    lines.push({ text, color: INK.text, caps: [] });
  if (q.tip) {
    // What to press stands on small caps in front of the hint, one for each press.
    const caps = q.action
      ? v
          .key(q.action as ActionId)
          .split('\n')
          .filter(Boolean)
      : [];
    const own = q.tip + '.touch';
    wrap(t(v.touch && hasText(own) ? own : q.tip), Math.min(WIDEST, free - room(caps))).forEach((text, i) =>
      lines.push({ text, color: INK.gold, caps: i === 0 ? caps : [] }),
    );
  }
  const top = below ? Math.max(BARS + v.inset.top, v.corner.h) + 9 : 12 + v.inset.top;
  // Where both would hang down to the player, the hint alone stays: the goal is in the notebook as well.
  const hint = lines.findIndex(l => l.color === INK.gold);
  if (hint > 0 && top + lines.length * LINE > s.h / 2 - (HEAD * s.h) / v.cam.h) lines.splice(0, hint);
  const width = (l: (typeof lines)[number]): number => textWidth(l.text) + room(l.caps);
  const widest = Math.max(...lines.map(width));
  const x0 = wide ? (left + right - widest) >> 1 : right - widest;
  let y = top;
  const tall = lines.length * LINE + 5;
  pointTo(s, v, q.x, q.y, y + tall + 8);
  veil(s, x0 - 5, y - 4, widest + 10, tall, INK.dark, PLATE);
  for (const l of lines) {
    let x = wide ? x0 + ((widest - width(l)) >> 1) : right - width(l);
    for (const cap of l.caps) {
      const w = textWidth(cap) + 5;
      fill(s, x, y - 1, w, 9, INK.text);
      drawText(s, cap, x + 3, y, INK.dark);
      x += w + CAP - 5;
    }
    drawText(s, l.text, x, y, l.color, 1, INK.dark);
    y += LINE;
  }
}
