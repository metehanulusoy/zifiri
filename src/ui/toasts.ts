import { t, type TextArgs } from '../i18n/index.ts';
import type { GameState } from '../sim/state.ts';
import { h } from './dom.ts';

type News = GameState['news'][number];

/** More than this never wait; what is older than that is no news. */
const QUEUE = 5;
/** Seconds a line stays at least, even when others wait, and the share of its reading time it can count on. */
const LEAST = { time: 2, share: 0.6 } as const;

interface Line {
  el: HTMLElement;
  id: string;
  age: number;
  /** Not before this age does it make room for others. */
  least: number;
  left: number;
  /** Put aside while a menu holds the game: it covers nothing there and comes back with it. */
  aside: boolean;
}

/** Long lines stay longer: about fifteen letters a second, never under three seconds. */
export function readingTime(text: string): number {
  return Math.max(3, 1.6 + text.length / 15);
}

/** Short messages at the edge of the picture. They are read aloud by screen readers and never take a click. */
export class Toasts {
  readonly el = h('div', {
    class: 'toasts',
    at: { role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions' },
  });
  private readonly lines: Line[] = [];
  private waiting: { text: string; aside: boolean }[] = [];
  private seen: News | undefined;
  private held = false;

  say(key: string, args?: TextArgs): void {
    this.queue(t(key, args), false);
  }

  private queue(text: string, aside: boolean): void {
    const same = this.lines.find(l => l.id === text && l.aside === aside);
    // Said again: keep the line a little longer, do not pile it up.
    if (same) same.left = Math.max(same.left, 3);
    else if (!this.waiting.some(w => w.text === text)) this.waiting.push({ text, aside });
    while (this.waiting.length > QUEUE) this.waiting.shift();
  }

  /** A page was opened over half of them: the newest go back and wait, unless there was time to read them. */
  private shrink(room: number): void {
    const shown = this.lines.filter(l => !l.aside);
    for (const l of shown.splice(room).reverse()) {
      l.el.remove();
      this.lines.splice(this.lines.indexOf(l), 1);
      if (l.age < l.least) this.waiting.unshift({ text: l.id, aside: false });
    }
  }

  private fill(room: number): void {
    while (this.lines.filter(l => !l.aside).length < room) {
      const next = this.waiting.findIndex(w => !w.aside);
      if (next < 0) return;
      const [{ text }] = this.waiting.splice(next, 1);
      const el = h('p', 'toast', text);
      this.el.append(el);
      const left = readingTime(text);
      const least = Math.max(LEAST.time, left * LEAST.share);
      this.lines.push({ el, id: text, age: 0, least, left, aside: false });
    }
  }

  /** A loaded game brings its old news along; those are not new any more. */
  skip(s: GameState): void {
    this.seen = s.news.at(-1);
  }

  /** A menu holds the game or lets it go. What is said meanwhile, like that a file was read, still shows. */
  hold(on: boolean): void {
    if (on === this.held) return;
    this.held = on;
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
          this.queue(t(s.news[i].key, s.news[i].args), this.held);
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
      if (l.left > 0) continue;
      l.el.remove();
      this.lines.splice(i, 1);
    }
    this.fill(room);
  }

  clear(): void {
    for (const l of this.lines) l.el.remove();
    this.lines.length = 0;
    this.waiting = [];
  }
}
