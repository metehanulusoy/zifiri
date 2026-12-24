import type { RegionKey } from '../../data/regions.ts';
import { textWidth } from '../../render/font.ts';
import { iconBox, iconPixels, ICON_SIZE, type IconId } from '../icons/index.ts';
import { MARGIN } from './townmap.ts';
import { ink, Paint } from './paint.ts';

/** Side of a heat cell in tiles. */
const CELL = 16;

/**
 * Where the name of a part of the town stands, in tiles. The parts always lie in the same places; the
 * names keep clear of the streets people use most.
 */
export const NAME_AT: Record<RegionKey, readonly [number, number]> = {
  station: [129, 136],
  market: [176, 92],
  houses: [76, 146],
  school: [90, 54],
  forest: [203, 170],
  industry: [226, 98],
  teaFactory: [96, 214],
  hospital: [197, 36],
  checkpoint: [142, 11],
  tower: [31, 72],
  lab: [231, 213],
};

/** An icon without its empty border, centred on a point. */
export function stampIcon(p: Paint, id: IconId, cx: number, cy: number): void {
  const px = iconPixels(id);
  const b = iconBox(id);
  const x0 = Math.round(cx - b.w / 2);
  const y0 = Math.round(cy - b.h / 2);
  for (let j = 0; j < b.h; j++)
    for (let i = 0; i < b.w; i++) {
      const c = px[(b.y + j) * ICON_SIZE + b.x + i];
      if (c !== 0) p.dot(x0 + i, y0 + j, c);
    }
}

/** What a label covers. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Text on bare paper: a rim of white keeps the drawing away from the letters. */
export function label(p: Paint, text: string, cx: number, y: number, c = ink('ink')): Box {
  const w = textWidth(text);
  const x = Math.max(MARGIN + 2, Math.min(p.w - MARGIN - 2 - w, Math.round(cx - w / 2)));
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) p.write(text, x + i, y + j, ink('snow'));
  p.write(text, x, y, c);
  return { x, y, w, h: 10 };
}

/** Name of a place in one or two lines with its danger below. */
export function placeName(p: Paint, key: RegionKey, name: string, danger: number, z: number): Box {
  const [tx, ty] = NAME_AT[key];
  const x = MARGIN + tx * z;
  let y = MARGIN + ty * z;
  const box: Box = { x, y, w: 0, h: 0 };
  const words = name.split(' ');
  const lines = words.length > 1 && textWidth(name) > 48 ? split(words) : [name];
  for (const line of lines) {
    const b = label(p, line, x, y);
    if (b.w > box.w) Object.assign(box, { x: b.x, w: b.w });
    y += 11;
  }
  const n = danger;
  const w = n * 6 - 1;
  const left = Math.max(MARGIN + 3, Math.min(p.w - MARGIN - 3 - w, Math.round(x - w / 2)));
  for (let i = 0; i < n; i++) triangle(p, left + i * 6, y - 1);
  return { ...box, h: y + 4 - box.y };
}

function split(words: string[]): string[] {
  let best = 1;
  let gap = Infinity;
  for (let k = 1; k < words.length; k++) {
    const d = Math.abs(words.slice(0, k).join(' ').length - words.slice(k).join(' ').length);
    if (d < gap) [best, gap] = [k, d];
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

/** One mark of danger, 5 x 4. */
export function triangle(p: Paint, x: number, y: number): void {
  p.rect(x - 1, y - 1, 7, 6, ink('snow'));
  for (let j = 0; j < 4; j++) p.rect(x + 2 - Math.min(2, j), y + j, Math.min(2, j) * 2 + 1, 1, ink('brick'));
}

/** Noise and light have made this cell warm: a loose or a tight hatch, and one or two flames. */
export function heatCell(p: Paint, cx: number, cy: number, hot: boolean, z: number): void {
  const n = CELL * z;
  const x0 = MARGIN + cx * n;
  const y0 = MARGIN + cy * n;
  const c = ink(hot ? 'brick' : 'red');
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = (x + y) % (hot ? 4 : 6) === 0;
      const b = hot && (x - y + n) % 4 === 0;
      if (a || b) p.dot(x0 + x, y0 + y, c);
    }
  const mid = y0 + Math.round(n / 2);
  const flames = hot ? [-4, 5] : [0];
  for (const dx of flames) stampIcon(p, 'flame', x0 + n / 2 + dx, mid);
}

/** The player: an arrow that points where they look. */
export function arrow(p: Paint, cx: number, cy: number, angle: number): void {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const inside = (x: number, y: number, k: number): boolean => {
    // Turned back, so that the arrow always points along +x here.
    const u = (x * c + y * s) / k;
    const v = Math.abs(-x * s + y * c) / k;
    return u > -5 && u < 7 && v < (7 - u) * 0.46 && !(u < -2 && v < (-2 - u) * 1.5);
  };
  for (let y = -10; y <= 10; y++)
    for (let x = -10; x <= 10; x++) {
      if (inside(x, y, 1)) p.dot(cx + x, cy + y, ink('brick'));
      else if (inside(x, y, 1.28)) p.dot(cx + x, cy + y, ink('ink'));
      else if (inside(x, y, 1.5)) p.dot(cx + x, cy + y, ink('snow'));
    }
}

/** A numbered pin for one of the jobs of the day. A name in its way is not covered: the pin stands on top of it. */
export function pin(p: Paint, x: number, spot: number, n: number, names: readonly Box[]): void {
  const over = names.find(b => x + 6 > b.x && x - 6 < b.x + b.w && spot > b.y - 1 && spot - 14 < b.y + b.h);
  const y = over ? over.y - 1 : spot;
  p.rect(x - 5, y - 14, 11, 11, ink('ink'));
  p.rect(x - 4, y - 13, 9, 9, ink('signblue'));
  p.rect(x - 1, y - 3, 3, 3, ink('ink'));
  p.dot(x, y, ink('ink'));
  p.write(String(n), x - 2 + (n === 1 ? 1 : 0), y - 12, ink('snow'));
}
