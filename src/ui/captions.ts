import { t, type TextArgs } from '../i18n/index.ts';
import { h, setText } from './dom.ts';

const STAY = 2;
const REPEAT = 3;
/** More than this at once nobody can follow. */
const MOST = 2;

interface Line {
  el: HTMLElement;
  text: HTMLElement;
  arrow: HTMLElement;
  count: HTMLElement;
  key: string;
  n: number;
  left: number;
  age: number;
}

/** Eight directions, clockwise from the right, as people say them. */
export const DIRECTIONS = [
  'ui.dir.right',
  'ui.dir.downRight',
  'ui.dir.down',
  'ui.dir.downLeft',
  'ui.dir.left',
  'ui.dir.upLeft',
  'ui.dir.up',
  'ui.dir.upRight',
] as const;

/** What the sound tells about its distance, each with a text of its own. */
const HOW = ['near', 'far', 'behind'] as const;

/** Index into DIRECTIONS for an angle on the screen, 0 = right, growing downwards. */
export function directionOf(angle: number): number {
  return ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
}

/**
 * Sounds in words, with an arrow that points to them. `angle` is a direction on the screen; without one
 * the sound is all around. Every caption also names the direction, because the arrow is only a picture.
 */
export class Captions {
  readonly el = h('div', { class: 'captions', at: { role: 'log', 'aria-live': 'polite' } });
  /** Lines came, grew or went since somebody last looked. */
  changed = false;
  private readonly lines: Line[] = [];

  say(key: string, args: TextArgs = {}): void {
    this.changed = true;
    const angle = typeof args.angle === 'number' ? args.angle : null;
    const dir = angle === null ? -1 : directionOf(angle);
    const id = `${key} ${dir}`;
    const again = this.lines.find(l => l.key === id && l.age < REPEAT);
    if (again) {
      again.n++;
      again.left = STAY;
      again.age = 0;
      setText(again.count, `×${again.n}`);
      return;
    }
    const arrow = h('span', { class: 'cap-arrow', at: { 'aria-hidden': 'true' }, data: { dir } });
    const text = h('span', 'cap-text', t(key, args));
    const count = h('span', 'cap-count');
    const where = dir >= 0 ? h('span', 'sr', ', ' + t(DIRECTIONS[dir])) : null;
    const how = HOW.filter(k => args[k] === 1).map(k => h('span', `cap-how ${k}`, t('sub.' + k)));
    const el = h('p', 'caption', dir >= 0 && arrow, text, where, ...how, count);
    this.el.append(el);
    this.lines.push({ el, text, arrow, count, key: id, n: 1, left: STAY, age: 0 });
    if (this.lines.length > MOST) this.fewer();
  }

  /** Forgets the older one of two lines. False when there is only one. */
  fewer(): boolean {
    if (this.lines.length < 2) return false;
    this.lines.shift()!.el.remove();
    return true;
  }

  frame(dt: number): void {
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.age += dt;
      l.left -= dt;
      if (l.left > 0) continue;
      l.el.remove();
      this.lines.splice(i, 1);
      this.changed = true;
    }
  }

  clear(): void {
    for (const l of this.lines) l.el.remove();
    this.lines.length = 0;
    this.changed = true;
  }
}
