import type { ActionId } from '../../app/settings.ts';
import { hintKey, t } from '../../i18n/index.ts';
import { inBase } from '../../sim/bag.ts';
import { questView } from '../../sim/quest/view.ts';
import { DT, NIGHT_START, Part, partOf } from '../../sim/time.ts';
import { iconPixels, ICON_SIZE } from '../../ui/icons/index.ts';
import { MAP, TILE, type Building } from '../../world/grid.ts';
import { TILT } from '../bake.ts';
import { drawText, fill, textWidth, type Surface } from '../font.ts';
import { middleOf, type Box } from './edges.ts';
import type { HudView } from './hud.ts';
import { INK, stick, veil } from './ink.ts';
import { freeNear, touch } from './places.ts';
import { nextDoor } from './way.ts';

/** Room the day and the clock need in the upper left corner, and the widest line that is still read at a glance. */
const CORNER = 84;
const WIDEST = 236;
const LINE = 11;
/** The goal and its hint fill about so many lines. */
const ROWS = 3;
/** How dark the plate behind the words is, 0..256: grass and snow are bright. */
const PLATE = 150;
/** What a key cap needs besides its letters. */
const CAP = 9;
/** The bars of a touch screen end here. */
const BARS = 62;
/** The player reaches so far over the middle of the picture and below it, in pixels of the world. */
const HEAD = 20;
const FEET = 12;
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
/** On the way through a house only these words do, not those about the drawers beside the door or about shutting it. */
const OPENS: ReadonlySet<string> = new Set(['act.open', 'act.garage', 'act.force', 'act.locked']);
/** Whoever is this close to the middle of a doorway is on his way through it. */
const THROUGH = 12;
/** Free of the day, the clock and the bars: so far from the sides, or so far down. */
const BESIDE = 130;
const BELOW = 78;
/** From so many seconds before the night on, and this far away, edges.ts already shows the way home. */
const LATE = 90;
const AWAY = 420;

interface Point {
  x: number;
  y: number;
}

const room = (caps: readonly string[]): number => caps.reduce((w, c) => w + textWidth(c) + CAP, 0);

/**
 * Breaks a sentence so that no line is wider than `most`. The first one may have less, because the caps stand there
 * as well; where not even one word fits beside them they stand alone.
 */
export function wrap(text: string, most: number, first = most): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    const free = out.length > 0 ? most : first;
    if (textWidth(longer) > free && (line || free < most)) {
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

/** Whoever is inside sees the near walls and those between the rooms cut down, and a star over a door in one as well. */
function heightOf({ cam }: HudView, house: Building | undefined, x: number, y: number): number {
  if (!house) return HIGH;
  const { x: tx, y: ty, w, l } = house;
  const inside = x > tx * TILE && x < (tx + w) * TILE && y > ty * TILE && y < (ty + l) * TILE;
  if (inside && (x % TILE === 0 || y % TILE === 0)) return LOW;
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

/** The small star over a goal or a door that is in the picture, or under it when the words are in the way. */
function mark(
  s: Surface,
  v: HudView,
  { x, y }: Point,
  house: Building | undefined,
  top: number,
  taken: Box[],
): void {
  const { cam, prompt } = v;
  // The picture and the display have pixels of their own size.
  const k = s.w / (cam.w - 1);
  const px = Math.round(cam.sx(x, y) * k);
  const least = highest(s, v, px, top);
  const over = Math.round(cam.sy(x, y, heightOf(v, house, x, y)) * k) - MARK.length;
  const under = Math.max(least, Math.round(cam.sy(x, y) * k) + 6);
  const rows = over < least ? [...MARK].reverse() : MARK;
  let at = over < least ? under : over;
  if (prompt && touch([px - 6, at - 3, px + 7, at + MARK.length + 2], prompt)) {
    // Words say more than a star. It sits on top of them, or leaves the place to them.
    at = Math.floor(prompt[1]) - MARK.length - 3;
    if (at < least) return;
  }
  // A button or the rounds may lie over the place. Then the star hangs beside them.
  const free = freeNear([px - 6, at - 3, px + 7, at + MARK.length + 2], taken, s.w, s.h);
  taken.push(free);
  const sx = free[0] + 6;
  const py = free[1] + 3 - (Math.floor(v.time * 2) % 2);
  for (const [dx, dy, color] of [
    [0, 1, INK.dark],
    [1, 0, INK.dark],
    [-1, 0, INK.dark],
    [0, -1, INK.dark],
    [0, 0, INK.gold],
  ])
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] === '#') fill(s, sx + i - 4 + dx, py + j + dy, 1, 1, color);
    });
}

/**
 * Shows where the goal lies: a star at the rim with the way there in metres, or a small one over the place itself.
 * Inside a house it hangs over the next door on the way, for a place behind a wall tells nobody how to get there.
 */
function pointTo(s: Surface, v: HudView, x: number, y: number, top: number, taken: Box[]): void {
  const { cam, sim } = v;
  const { player: p, base, t: now } = sim.s;
  if (Number.isNaN(x)) return;
  const house = houseAround(v);
  const around = isAround(v, house, x, y);
  const door = around ? null : nextDoor(sim, x, y);
  if (door && Math.hypot(door.x - p.x, door.y - p.y) < THROUGH) return;
  const to = door ?? { x, y };
  if (cam.sees(to.x, to.y, -12, 0)) {
    const { focus } = p;
    const named = focus && Math.hypot(focus.x - to.x, focus.y - to.y) < NEAR && (!door || OPENS.has(focus.label));
    if (!around && !named) mark(s, v, to, house, top, taken);
    return;
  }
  const wx = to.x - p.x;
  const wy = to.y - p.y;
  const atHome = Math.abs(x - base.x) + Math.abs(y - base.y) < 320;
  const away = Math.hypot(base.x - p.x, base.y - p.y) >= AWAY;
  if (atHome && away && (NIGHT_START - now) * DT <= LATE) return;
  const dx = wx * cam.cos - wy * cam.sin;
  const dy = (wx * cam.sin + wy * cam.cos) * TILT;
  // Lying down both sides of a phone belong to the thumbs.
  const side = v.touch && s.w > s.h ? v.corner.w * THUMBS : v.inset.right;
  const mid = middleOf(s, cam);
  const k = Math.min(
    (s.w / 2 - RIM - side) / Math.max(0.001, Math.abs(dx)),
    (s.h / 2 - RIM - v.inset.bottom) / Math.max(0.001, Math.abs(dy)),
  );
  const ax = Math.round(mid.x + dx * k);
  const least = highest(s, v, ax, top);
  const ay = Math.max(least, Math.min(s.h - 64 - v.inset.bottom, Math.round(mid.y + dy * k)));
  const text = `${Math.round(Math.hypot(x - p.x, y - p.y) / TILE)} m`;
  const w = textWidth(text);
  const half = Math.max(8, (w + 1) >> 1);
  const at = freeNear([ax - half, ay - 8, ax + half, ay + 18], taken, s.w, s.h);
  taken.push(at);
  stick(s, iconPixels('star'), ICON_SIZE, ICON_SIZE, at[0] + half - 8, at[1]);
  drawText(s, text, at[0] + half - (w >> 1), at[1] + 17, INK.text, 1, INK.dark);
}

/** On a small phone lying down buttons of the thumb hang beside the words. For these the corners begin there. */
function forWords(s: Surface, v: HudView): HudView {
  if (s.h > s.w) return v;
  const { corner, inset, bow = [] } = v;
  let { w } = corner;
  let { left } = inset;
  for (const [x0, y0, x1] of bow) {
    if (y0 > 12 + inset.top + ROWS * LINE) continue;
    if (x0 > s.w / 2) w = Math.max(w, Math.ceil(s.w - x0));
    else left = Math.max(left, Math.ceil(x1) + 6 - CORNER);
  }
  return { ...v, corner: { ...corner, w }, inset: { ...inset, left } };
}

/**
 * The goal of the moment in the middle of the upper rim and, for a few seconds, how to reach it. Tells where that is
 * written, also while words from the page cover the place. Its star looks for a place that is not `taken` and adds it.
 * With large letters an upright phone has more room between the feet of the player and `floor` than above his head.
 * There the bars reach down to `roof`.
 */
export function drawGoal(s: Surface, view: HudView, taken: Box[] = [], floor = s.h, roof = 0): Box | null {
  const v = forWords(s, view);
  const { mode } = v.sim.s.player;
  if (mode === 'dead' || mode === 'sleep') return null;
  const q = questView(v.sim);
  // A phone standing up has bars and buttons beside the day, so there the goal gets a line of its own below both.
  const below = s.h > s.w;
  const top = below ? Math.max(BARS + v.inset.top, v.corner.h, roof) + 9 : 12 + v.inset.top;
  // After the first day the goal waits in the notebook, and only its hint is worth the room. The star stays as long as
  // it is light. From dusk on the way home counts.
  const first = q.part === 'first';
  const points = first || (q.tip !== '' && !q.aside) || partOf(v.sim.s.t) === Part.Day;
  if (!first && !q.tip) {
    if (points) pointTo(s, view, q.x, q.y, top + 8, taken);
    return null;
  }
  const right = s.w - (below ? 8 + v.inset.right : Math.max(8 + v.inset.right, v.corner.w + 6));
  const left = v.inset.left + (below ? 8 : 0);
  const wide = below || right - left > WIDEST + 2 * CORNER;
  const free = right - left - (below ? 0 : wide ? 2 * CORNER : CORNER);
  const lines: { text: string; color: number; caps: string[] }[] = [];
  const count = q.need > 0 ? ` ${q.have}/${q.need}` : '';
  const most = Math.min(WIDEST, free);
  if (first || !q.aside)
    for (const text of wrap(t(q.key) + count, most)) lines.push({ text, color: INK.text, caps: [] });
  if (q.tip) {
    // What to press stands on small caps in front of the hint, one for each press.
    const caps = q.action
      ? v
          .key(q.action as ActionId)
          .split('\n')
          .filter(Boolean)
      : [];
    wrap(t(hintKey(q.tip, v.touch, v.holds === true)), most, Math.min(most, free - room(caps))).forEach((text, i) =>
      lines.push({ text, color: INK.gold, caps: i === 0 ? caps : [] }),
    );
  }
  // How far so many lines would hang over the player: down to his head, and on an upright phone up to his feet.
  const { y: middle } = middleOf(s, v.cam);
  const dot = s.h / v.cam.h;
  const over = (n: number): number => top + n * LINE - middle + HEAD * dot;
  const under = (n: number): number => (below ? middle + FEET * dot + n * LINE + 5 - floor : Infinity);
  // Where both find no room, the hint alone stays: the goal is in the notebook as well.
  const hint = lines.findIndex(l => l.color === INK.gold);
  if (hint > 0 && Math.min(over(lines.length), under(lines.length)) > 0) lines.splice(0, hint);
  const width = (l: (typeof lines)[number]): number => textWidth(l.text) + room(l.caps);
  const widest = Math.max(...lines.map(width));
  const x0 = wide ? (left + right - widest) >> 1 : right - widest;
  const tall = lines.length * LINE + 5;
  const low = over(lines.length) > Math.max(0, under(lines.length));
  let y = low ? floor - tall + 4 : top;
  const plate: Box = [x0 - 5, y - 4, x0 + widest + 5, y - 4 + tall];
  if (low) taken.push(plate);
  if (points) pointTo(s, view, q.x, q.y, low ? top + 8 : y + tall + 8, taken);
  // News have come over it. Half a sentence helps nobody, and it is back in a moment.
  if (v.words?.some(b => touch(b, plate))) return plate;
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
  return plate;
}
