import type { Caption } from '../audio/captions.ts';
import type { TextArgs } from '../i18n/index.ts';
import type { Box } from '../render/hud/edges.ts';
import { freeNear, type Rooms } from '../render/hud/places.ts';
import type { GameState } from '../sim/state.ts';
import { Captions } from './captions.ts';
import { h } from './dom.ts';
import { Toasts } from './toasts.ts';
import type { Ui } from './types.ts';

/** A place for words. They stand at the lower or at the upper end of the box and at one of its sides. */
interface Place {
  box: Box;
  up: boolean;
  side: 'left' | 'mid' | 'right';
}

/** Sizes of letters in CSS pixels per dot, from the wish down to the least that can be read. */
interface Letters {
  most: number;
  least: number;
  step: number;
}

const PHONE = 480;
/** The least on glass, where a letter is as large as on the display. */
const TINY = 1.4;
/** Widest line over an open page, in pixels of the drawings. */
const WIDEST = 240;
/** Seconds between two looks at the page under the words: a tab or a card brings other buttons. */
const LOOK = 0.1;

/** How much of a box lies under others, square CSS pixels. Neighbours may share a border. */
function under(a: Box, others: readonly Box[]): number {
  let sum = 0;
  for (const b of others) {
    const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]) - 1;
    const tall = Math.min(a[3], b[3]) - Math.max(a[1], b[1]) - 1;
    if (w > 0 && tall > 0) sum += w * tall;
  }
  return sum;
}

const boxOf = (e: Element): Box => {
  const { left, top, right, bottom } = e.getBoundingClientRect();
  return [left, top, right, bottom];
};

/** The titles of a page and everything on it that can be pressed. Of a list only the part that can be seen counts. */
function neededOf(page: HTMLElement): Box[] {
  const seen = [...page.querySelectorAll('h1, h2, button, input, a')].filter(e => e.getClientRects().length > 0);
  return seen.map(e => {
    const b = boxOf(e);
    const list = e.closest('[data-scroll]');
    const c = list ? boxOf(list) : b;
    return [Math.max(b[0], c[0]), Math.max(b[1], c[1]), Math.min(b[2], c[2]), Math.min(b[3], c[3])];
  });
}

/** What a page shows better than the news that led to it. */
const SHOWN: Readonly<Record<string, readonly string[]>> = { switches: ['say.lampsWait'] };

/** Does more than half of a box look out beside the page that lies over it? */
const looksOut = (b: Box, page: Box): boolean => under(b, [page]) * 2 < (b[2] - b[0]) * (b[3] - b[1]);

/** The box around all lines of a list. */
const around = (lines: readonly Box[]): Box => [
  Math.min(...lines.map(b => b[0])),
  Math.min(...lines.map(b => b[1])),
  Math.max(...lines.map(b => b[2])),
  Math.max(...lines.map(b => b[3])),
];

/** The box without a strip where its words begin and another one at the far end. */
const cut = ([l, t, r, b]: Box, up: boolean, near: number, far: number): Box =>
  up ? [l, t + far, r, b - near] : [l, t + near, r, b - far];

/** Everything that shows up over the running game by itself: the news, and sounds in words. */
export class Messages {
  /** Where words stand, CSS pixels. The picture keeps its own signs clear of them. */
  boxes: readonly Box[] = [];
  private readonly root: HTMLElement;
  private readonly toasts = new Toasts();
  private readonly captions = new Captions();
  private readonly el = h('div', 'messages', this.toasts.el, this.captions.el);
  private rooms: Rooms | null = null;
  private page: HTMLElement | null = null;
  private last = '';
  /** Where the buttons of the page lay at the last look, and where they lay when that was last judged. */
  private lay = '';
  private judged = '';
  /** Seconds until the next look. */
  private wait = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    root.append(this.el);
  }

  say(key: string, args?: TextArgs): void {
    this.toasts.say(key, args);
  }

  /** The sounds that have words at this moment. */
  hear(lines: readonly Caption[]): void {
    this.captions.show(lines);
  }

  /** What the display of the game leaves free. */
  keepClear(rooms: Rooms | null): void {
    if (!rooms) return;
    this.rooms = rooms;
    this.root.style.setProperty('--hud', `${rooms.dot.toFixed(3)}px`);
  }

  /** `page` is the one that lies open over the game. */
  frame(ui: Ui, dt: number, page: HTMLElement | null): void {
    const { toasts, captions, rooms } = this;
    const { sim, paused } = ui.app;
    const touch = ui.input.device === 'touch';
    if (page && page !== this.page) toasts.unsay(SHOWN[page.dataset.screen ?? ''] ?? []);
    this.root.classList.toggle('touch', touch);
    toasts.hold(paused);
    // Nothing makes a sound while the game is held, and what was heard before would only cover the page.
    captions.el.hidden = paused;
    // On a phone two of them would stand where somebody has to see what comes.
    toasts.frame(sim?.s ?? null, dt, page || Math.min(innerWidth, innerHeight) < PHONE ? 1 : 3);
    const free =
      page || !rooms
        ? ''
        : [rooms.news, rooms.sounds, rooms.beside, rooms.goal].map(b => b?.map(Math.round)).join();
    const now = [innerWidth, innerHeight, ui.scale.fp, touch, paused, free].join(' ');
    const same = now === this.last && page === this.page && !toasts.changed && !captions.changed;
    if (same && !(page && this.isInTheWay(page, dt))) return;
    this.last = now;
    this.page = page;
    const step = 1 / (devicePixelRatio || 1);
    if (page) this.overPage(page, ui.scale.px, { most: ui.scale.fp, least: ui.scale.px, step });
    else if (rooms && touch)
      this.overGame(rooms, ui.scale.px, { most: rooms.dot, least: Math.ceil(TINY / step) * step, step });
    else if (rooms) this.overGame(rooms, ui.scale.px, { most: ui.scale.fp, least: ui.scale.px, step });
    this.boxes = [...this.lines(toasts.el), ...this.lines(captions.el)];
    toasts.changed = captions.changed = false;
  }

  /** Forgets everything. The old news of a game that was just loaded are not news any more. */
  clear(s: GameState | null = null): void {
    this.toasts.clear();
    this.captions.clear();
    if (s) this.toasts.skip(s);
  }

  /** What the words over a page must not hide: its buttons, and on a pad the strip with the names of its neighbours. */
  private takenBy(page: HTMLElement): Box[] {
    const strips = [...this.root.querySelectorAll('.ring')].filter(e => e.getClientRects().length > 0);
    return [...neededOf(page), ...strips.map(boxOf)];
  }

  /** Has the page come to lie differently under the words, and do they hide something now? */
  private isInTheWay(page: HTMLElement, dt: number): boolean {
    this.wait -= dt;
    if (this.boxes.length === 0 || this.wait > 0) return false;
    this.wait = LOOK;
    const taken = this.takenBy(page);
    const lies = taken.join();
    const rests = lies === this.lay;
    this.lay = lies;
    // Not while a list glides along below them, and only once: where nothing better is free, the words stay.
    if (!rests || lies === this.judged) return false;
    this.judged = lies;
    return this.boxes.some(b => under(b, taken) > 0);
  }

  /** News and sounds stand in the rooms that the display leaves free. */
  private overGame(rooms: Rooms, px: number, letters: Letters): void {
    const { toasts, captions } = this;
    const { news, sounds, beside, goal, up } = rooms;
    const gap = 3 * px;
    const side = news[2] < innerWidth / 2 ? 'left' : 'mid';
    // Standing up the sounds have a strip below the news. A long one needs a second line, and the news make room for it.
    if (up && sounds && sounds[1] >= news[3] - 1) {
      this.fit(captions, [{ box: sounds, up, side: 'mid' }], letters);
      const heard = this.lines(captions.el);
      const over = heard.length > 0 ? Math.max(0, news[3] - around(heard)[1] + gap) : 0;
      this.fit(toasts, [{ box: cut(news, up, over, 0), up, side }], letters);
      return;
    }
    // On a phone lying down all words hang from the upper rim: first the goal, then the news, then the sounds. Where not
    // even one small line has room between the goal and the player, the news take its place. It is back right after them.
    const under = goal && !up && goal[0] < news[2] && goal[2] > news[0] ? goal[3] + gap - news[1] : 0;
    const below = news[3] - news[1] - under < 13 * letters.least + 5 * px - 1 ? 0 : under;
    // Where both share a room, the news leave one line for the sounds.
    const line = sounds || beside ? 0 : 13 * letters.most + gap * 2;
    this.fit(toasts, [{ box: cut(news, up, below, line), up, side }], letters);
    const lines = this.lines(toasts.el);
    const own = around(lines);
    const after = lines.length === 0 ? under : gap + (up ? own[3] - own[1] : own[3] - news[1]);
    // Sounds come all the time and would hide the goal for good. So they rather stand beside the player, as small as they
    // can, and only where that is too narrow in the place of the goal.
    const first: Place = { box: sounds ?? cut(news, up, after, 0), up, side: sounds ? 'mid' : side };
    const tries: [Place, Letters][] = [[first, letters]];
    const small = { ...letters, most: letters.least };
    if (beside) tries.push([{ box: cut(beside, up, after, 0), up, side: 'left' }, small]);
    if (!sounds && lines.length === 0) tries.push([{ box: news, up, side }, letters]);
    tries.some(([place, sizes]) => this.fit(captions, [place], sizes));
  }

  /**
   * While a page is open the words stand at its rim, clear of its titles and buttons, and of what still looks out of the
   * display beside it: the clock runs on, and it is the reason why many a page is closed again.
   */
  private overPage(page: HTMLElement, px: number, letters: Letters): void {
    const { offsetLeft: x, offsetTop: y, clientWidth: w, clientHeight: tall } = this.el;
    const thin = innerWidth < PHONE;
    const wide = Math.min(w, WIDEST * px);
    const rim = (up: boolean, side: Place['side']): Place => {
      const l = x + (side === 'left' ? 0 : side === 'right' ? w - wide : (w - wide) / 2);
      return { box: [l, up ? y + tall / 2 : y, l + wide, up ? y + tall : y + tall / 2], up, side };
    };
    // An upright phone has most room at the lower end. On a large screen sounds have the corners.
    const ends = [thin, !thin];
    const news = ends.flatMap(up => (['mid', 'right', 'left'] as const).map(side => rim(up, side)));
    const sounds = thin ? news : ends.flatMap(up => (['right', 'left', 'mid'] as const).map(side => rim(up, side)));
    const paper = boxOf(page.firstElementChild ?? page);
    const { signs = [], goal = null } = this.rooms ?? {};
    const taken = this.takenBy(page);
    taken.push(...[...signs, ...(goal ? [goal] : [])].filter(b => looksOut(b, paper)));
    this.fit(this.toasts, news, letters, taken, paper);
    taken.push(...this.lines(this.toasts.el));
    this.fit(this.captions, sounds, letters, taken, paper);
  }

  /**
   * Several lines stand together only in letters of the wished size. For a single one they may be smaller, then it moves
   * to the nearest free place, and at last it comes in two parts. False when even that is too much.
   */
  private fit(
    words: Toasts | Captions,
    places: readonly Place[],
    letters: Letters,
    taken: readonly Box[] = [],
    paper?: Box,
  ): boolean {
    const { el } = words;
    while (this.settle(el, places, { ...letters, least: letters.most }, taken, paper) > 0) {
      if (words.fewer()) continue;
      if (this.settle(el, places, letters, taken, paper) === 0) return true;
      if (taken.length > 0 && this.settle(el, places, letters, taken, paper, true) === 0) return true;
      if (words !== this.toasts || !this.toasts.halve()) return false;
    }
    return true;
  }

  /**
   * Puts words where they fit and hide nothing that is `taken`, in the largest letters that do. Of two such places the
   * one that covers less of the paper is better, then the one closer to the rim, then the earlier one. Returns how much
   * is still wrong.
   */
  private settle(
    el: HTMLElement,
    places: readonly Place[],
    { most, least, step }: Letters,
    taken: readonly Box[],
    paper?: Box,
    slides = false,
  ): number {
    if (this.lines(el).length === 0) return 0;
    let best = { place: places[0], size: most, wrong: Infinity, less: 0, far: 0 };
    for (let size = most; size > least - step / 2 && best.wrong > 0; size -= step) {
      const tried = places.map(({ box: [l, t, r, b], up, side }) => {
        this.put(el, { box: [l, t, r, b], up, side }, size);
        const lines = this.lines(el);
        const own = around(lines);
        const [dx, dy] = slides ? freeNear(own, taken, innerWidth, innerHeight).map((v, i) => v - own[i]) : [0, 0];
        const place: Place = { box: [l + dx, t + dy, r + dx, b + dy], up, side };
        let wrong = Math.max(0, own[3] - own[1] - (b - t) - 1) * (r - l);
        let less = 0;
        for (const q of lines) {
          const line: Box = [q[0] + dx, q[1] + dy, q[2] + dx, q[3] + dy];
          wrong += under(line, taken);
          if (paper) less += under(line, [paper]);
        }
        return { place, size, wrong, less, far: Math.abs(dx) + Math.abs(dy) };
      });
      tried.sort((x, y) => x.wrong - y.wrong || x.less - y.less || x.far - y.far);
      if (tried[0].wrong < best.wrong) best = tried[0];
    }
    this.put(el, best.place, best.size);
    return best.wrong;
  }

  private put(el: HTMLElement, { box: [l, t, r, b], up, side }: Place, size: number): void {
    const { style, dataset } = el;
    dataset.end = up ? 'low' : 'high';
    dataset.side = side;
    style.left = `${l - this.el.offsetLeft}px`;
    style.top = `${t - this.el.offsetTop}px`;
    style.width = `${r - l}px`;
    style.height = `${Math.max(0, b - t)}px`;
    style.setProperty('--word', `${size.toFixed(3)}px`);
  }

  /** The lines as they stand on the page, without the little movements they come and go with. */
  private lines(el: HTMLElement): Box[] {
    const x = this.el.offsetLeft + el.offsetLeft;
    const y = this.el.offsetTop + el.offsetTop;
    return ([...el.children] as HTMLElement[])
      .filter(e => e.offsetHeight > 0)
      .map(({ offsetLeft: l, offsetTop: t, offsetWidth: w, offsetHeight: tall }) => [
        x + l,
        y + t,
        x + l + w,
        y + t + tall,
      ]);
  }
}
