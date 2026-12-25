import type { Caption } from '../audio/captions.ts';
import { t } from '../i18n/index.ts';
import { h, setText } from './dom.ts';

/** A caption on the page. */
interface Row {
  el: HTMLElement;
  arrow: HTMLElement;
  /** The direction in words, for whoever has the page read aloud. */
  where: HTMLElement;
  how: Record<How, HTMLElement>;
  /** What stands there now. */
  dir: number;
  words: string;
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

/** What a caption tells about the distance, each with a text of its own. */
const HOW = ['near', 'far', 'behind'] as const;
type How = (typeof HOW)[number];
/** An arrow turns when its source has gone so far into the next eighth, in radians. It would tremble at the border. */
const TURNS = Math.PI / 8 + 0.12;

/** Index into DIRECTIONS for an angle on the screen, 0 = right, growing downwards. */
export function directionOf(angle: number): number {
  return ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
}

/**
 * Sounds in words, with an arrow that points to them. The sound engine says which lines stand and where their sources are
 * now, see audio/captions.ts. Every line also names the direction, because the arrow is only a picture.
 */
export class Captions {
  readonly el = h('div', {
    class: 'captions',
    at: { role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions' },
  });
  /** Lines came, changed or went since somebody last looked. */
  changed = false;
  private readonly rows = new Map<Caption, Row>();

  show(lines: readonly Caption[]): void {
    for (const [c, row] of this.rows) if (!lines.includes(c)) this.drop(c, row);
    for (const c of lines) {
      let row = this.rows.get(c);
      if (!row) {
        this.rows.set(c, (row = this.write(c)));
        this.el.append(row.el);
      }
      this.turn(row, c);
    }
  }

  private write(c: Caption): Row {
    const arrow = h('span', { class: 'cap-arrow', at: { 'aria-hidden': 'true' } });
    const where = h('span', 'sr');
    const how = { near: h('span', 'cap-how near'), far: h('span', 'cap-how'), behind: h('span', 'cap-how behind') };
    for (const k of HOW) setText(how[k], t(`sub.${k}`));
    const el = h('p', 'caption', arrow, h('span', 'cap-text', t(c.key)), where, how.near, how.far, how.behind);
    return { el, arrow, where, how, dir: -1, words: '' };
  }

  /** Where the sound is now. */
  private turn(row: Row, c: Caption): void {
    let { dir } = row;
    if (c.angle === null) dir = -1;
    else {
      const off = c.angle - dir * (Math.PI / 4);
      if (dir < 0 || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > TURNS) dir = directionOf(c.angle);
    }
    const words = [dir, c.near, c.far, c.behind].join();
    if (words === row.words) return;
    Object.assign(row, { dir, words });
    row.arrow.hidden = dir < 0;
    row.arrow.dataset.dir = String(dir);
    setText(row.where, dir < 0 ? '' : ', ' + t(DIRECTIONS[dir]));
    for (const k of HOW) row.how[k].hidden = !c[k];
    row.el.classList.toggle('walled', c.behind);
    this.changed = true;
  }

  private drop(c: Caption, row: Row): void {
    row.el.remove();
    this.rows.delete(c);
    this.changed = true;
  }

  /** There is room for one line only: the older one leaves the page. False when there is no second one. */
  fewer(): boolean {
    const { children } = this.el;
    if (children.length < 2) return false;
    children[0].remove();
    return true;
  }

  clear(): void {
    for (const [c, row] of this.rows) this.drop(c, row);
  }
}
