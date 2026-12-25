import { t, type TextArgs } from '../i18n/index.ts';
import type { GameState } from '../sim/state.ts';
import { h, setText } from './dom.ts';

type News = GameState['news'][number];

/** More than this never wait; what is older than that is no news. */
const QUEUE = 5;
/** Seconds a line stays at least, even when others wait, and the share of its reading time it can count on. */
const LEAST = { time: 2, share: 0.6 } as const;

interface Words {
  key: string;
  text: string;
  /** The whole message, also when only a part of it is said here. */
  of: string;
  /** Put aside while a menu holds the game: it covers nothing there and comes back with it. */
  aside: boolean;
}

interface Line extends Words {
  el: HTMLElement;
  age: number;
  /** Not before this age does it make room for others. */
  least: number;
  left: number;
}

/** Long lines stay longer: about fifteen letters a second, never under three seconds. */
export function readingTime(text: string): number {
  return Math.max(3, 1.6 + text.length / 15);
}

/** The space in a long text where a second part can begin: near the middle, best after a full stop. 0 for a short one. */
function middle(text: string): number {
  const cost = (at: number): number =>
    Math.abs(at - text.length / 2) + (/[.!?:”]/.test(text[at - 1]) ? 0 : text.length / 4);
  if (text.length < 30) return 0;
  return [...text.matchAll(/ /g)].map(m => m.index).reduce((a, b) => (cost(b) < cost(a) ? b : a), 0);
}

const leastOf = (left: number): number => Math.max(LEAST.time, left * LEAST.share);

/** Short messages at the edge of the picture. They are read aloud by screen readers and never take a click. */
export class Toasts {
  readonly el = h('div', {
    class: 'toasts',
    at: { role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions' },
  });
  /** Lines came or went since somebody last looked. */
  changed = false;
  private readonly lines: Line[] = [];
  private waiting: Words[] = [];
  private seen: News | undefined;
  private held = false;
  /** There was no room for another line beside the ones that stand. */
  private full = false;

  say(key: string, args?: TextArgs): void {
    this.queue(key, t(key, args), false);
  }

  private queue(key: string, text: string, aside: boolean): void {
    const same = this.lines.find(l => l.of === text && l.aside === aside);
    // Said again: keep the line a little longer, do not pile it up.
    if (same) same.left = Math.max(same.left, 3);
    else if (!this.waiting.some(w => w.of === text)) this.waiting.push({ key, text, of: text, aside });
    // What was begun is said to the end, however much has come since.
    while (this.waiting.length > QUEUE)
      this.waiting.splice(
        this.waiting.findIndex(w => w.text === w.of),
        1,
      );
  }

  /** A page was opened over half of them: the newest go back and wait, unless there was time to read them. */
  private shrink(room: number): void {
    const shown = this.lines.filter(l => !l.aside);
    for (const l of shown.splice(room).reverse()) {
      this.drop(l);
      if (l.age < l.least) this.waiting.unshift({ key: l.key, text: l.text, of: l.of, aside: false });
    }
  }

  /** The newest line does not fit beside the others: it waits until one has gone. False when there is only one. */
  fewer(): boolean {
    const { length } = this.lines.filter(l => !l.aside);
    if (length < 2) return false;
    this.shrink(length - 1);
    this.full = true;
    return true;
  }

  /** The only line is too long for its room: the second half of it comes afterwards. False when it is short. */
  halve(): boolean {
    const l = this.lines.find(q => !q.aside);
    const at = l ? middle(l.text) : 0;
    if (!l || at === 0) return false;
    this.waiting.unshift({ key: l.key, text: l.text.slice(at + 1), of: l.of, aside: false });
    l.text = l.text.slice(0, at);
    setText(l.el, l.text);
    l.left = readingTime(l.text);
    l.least = leastOf(l.left);
    return true;
  }

  private drop(l: Line): void {
    l.el.remove();
    this.lines.splice(this.lines.indexOf(l), 1);
    this.changed = true;
    this.full = false;
  }

  private fill(room: number): void {
    while (!this.full && this.lines.filter(l => !l.aside).length < room) {
      const next = this.waiting.findIndex(w => !w.aside);
      if (next < 0) return;
      const [words] = this.waiting.splice(next, 1);
      const el = h('p', 'toast', words.text);
      this.el.append(el);
      const left = readingTime(words.text);
      this.lines.push({ ...words, el, age: 0, least: leastOf(left), left });
      this.changed = true;
    }
  }

  /** Takes lines back that somebody can read elsewhere now. */
  unsay(keys: readonly string[]): void {
    for (const l of this.lines.filter(q => keys.includes(q.key))) this.drop(l);
    this.waiting = this.waiting.filter(w => !keys.includes(w.key));
  }

  /** A loaded game brings its old news along; those are not new any more. */
  skip(s: GameState): void {
    this.seen = s.news.at(-1);
  }

  /** A menu holds the game or lets it go. What is said meanwhile, like that a file was read, still shows. */
  hold(on: boolean): void {
    if (on === this.held) return;
    this.held = on;
    this.changed = true;
    this.full = false;
    for (const w of this.waiting) w.aside = on;
    for (const l of this.lines) {
      l.aside = on;
      l.el.hidden = on;
    }
  }

  /** `room` is how many lines fit at once; the others wait for their turn. */
  frame(s: GameState | null, dt: number, room: number): void {
    if (s) {
      const last = s.news.at(-1);
      if (last && last !== this.seen) {
        const from = this.seen ? s.news.lastIndexOf(this.seen) + 1 : 0;
        for (let i = Math.max(from, s.news.length - QUEUE); i < s.news.length; i++)
          this.queue(s.news[i].key, t(s.news[i].key, s.news[i].args), this.held);
        this.seen = last;
      }
    }
    this.shrink(room);
    const eldest = this.lines.find(l => !l.aside);
    if (eldest && eldest.age > eldest.least && this.waiting.some(w => !w.aside))
      eldest.left = Math.min(eldest.left, 0.3);
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      if (l.aside) continue;
      l.age += dt;
      l.left -= dt;
      if (l.left < 0.35) l.el.classList.add('going');
      if (l.left <= 0) this.drop(l);
    }
    this.fill(room);
  }

  clear(): void {
    for (const l of [...this.lines]) this.drop(l);
    this.waiting = [];
  }
}
