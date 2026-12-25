import { ink, Paint } from '../ui/art/paint.ts';
import { drawText, textWidth } from '../render/font.ts';
import type { TouchLayout } from './layout.ts';

/** Room for the picture on the left and the edges, dots of the drawings. */
const LEFT = 22;
const RIGHT = 5;
const LINE = 11;
const LINES = 3;
const TEXT = [1, 1.5, 2] as const;

const widest = (lines: readonly string[]): number => Math.max(...lines.map(l => textWidth(l)));

/** The break into `n` lines whose widest line is the narrowest. That looks calmest. */
function evenly(parts: readonly string[], n: number): string[] {
  let best = [parts.join(' ')];
  if (n === 1) return best;
  for (let i = 1; i < parts.length; i++) {
    const lines = [parts.slice(0, i).join(' '), ...evenly(parts.slice(i), n - 1)];
    if (widest(lines) < widest(best)) best = lines;
  }
  return best;
}

/** Breaks words into as few lines of this width as possible, or null when `most` lines are not enough. */
export function breakLines(text: string, width: number, most: number): string[] | null {
  const parts = text.split(' ');
  for (let n = 1; n <= most; n++) {
    const lines = evenly(parts, n);
    if (widest(lines) <= width) return lines;
  }
  return null;
}

/** The words in lines with dots of this size, or null when they do not fit beside `left` dots of the plate. */
function fit(text: string, { unit, words: room }: TouchLayout, dot: number, left: number): string[] | null {
  const most = Math.min(LINES, Math.floor(((room.h - 4 * unit) / dot - 2) / LINE));
  return breakLines(text, Math.floor((room.w - (left + RIGHT) * unit) / dot), most);
}

/** One word in the letters of the display, and how large a dot of it is on the page. */
export function namePlate(word: string, dpr: number): { p: Paint; dot: number } {
  const p = new Paint(textWidth(word) + 2, LINE + 2);
  drawText(p, word, 1, 2, ink('cream'), 1, ink('ink'));
  return { p, dot: Math.ceil(1.4 * dpr) / dpr };
}

/** The words on the context button, in the letters of the display. */
export class Words {
  readonly el = document.createElement('canvas');
  /** The words need all the room there is and leave none for a picture. */
  bare = false;

  /** Writes them and returns how wide the button has to be, CSS pixels. */
  write(text: string, layout: TouchLayout, size: 0 | 1 | 2, can: boolean): number {
    const { el } = this;
    const { unit, words: room } = layout;
    const { dpr } = layout.shape;
    el.hidden = text === '';
    this.bare = false;
    if (text === '') return 0;
    // As large as the player asked for. The picture goes before the letters get smaller.
    let k = Math.round(Math.ceil(1.4 * dpr) * TEXT[size]);
    let lines = fit(text, layout, k / dpr, LEFT);
    while (!lines && k > 1) {
      this.bare = !this.bare;
      if (!this.bare) k--;
      lines = fit(text, layout, k / dpr, this.bare ? RIGHT : LEFT);
    }
    lines ??= [text];
    const left = (this.bare ? RIGHT : LEFT) * unit;
    const dot = k / dpr;
    const w = widest(lines) + 1;
    const p = new Paint(w, lines.length * LINE + 2);
    lines.forEach((line, i) => drawText(p, line, 0, 2 + i * LINE, ink(can ? 'cream' : 'ash'), 1, ink('ink')));
    p.show(el);
    Object.assign(el.style, {
      left: `${left}px`,
      top: `${Math.round(((room.h - p.h * dot) / 2) * dpr) / dpr}px`,
      width: `${p.w * dot}px`,
      height: `${p.h * dot}px`,
    });
    return left + w * dot + RIGHT * unit;
  }
}
