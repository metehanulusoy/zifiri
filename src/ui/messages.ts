import type { Settings } from '../app/settings.ts';
import { t, type TextArgs } from '../i18n/index.ts';
import { textWidth } from '../render/font.ts';
import { questView } from '../sim/quest/view.ts';
import type { Sim } from '../sim/sim.ts';
import type { GameState } from '../sim/state.ts';
import { Captions } from './captions.ts';
import { h } from './dom.ts';
import { Toasts } from './toasts.ts';

/** The plate of the goal as render/hud/goal.ts writes it: its widest line, what the corners need, its lines. */
const PLATE = { most: 236, corner: 92, line: 11, rim: 9 } as const;

function linesOf(text: string, most: number): number {
  let n = 0;
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (n > 0 && textWidth(longer) <= most) line = longer;
    else {
      line = word;
      n++;
    }
  }
  return n;
}

/** Everything that shows up over the running game by itself: the news, and sounds in words. */
export class Messages {
  private readonly root: HTMLElement;
  private readonly toasts = new Toasts();
  private readonly captions = new Captions();
  /** How many lines fit. Large screens have room for three, a phone or an open page for one or two. */
  private room = 3;
  private sounds = 2;
  private frames = 0;
  private display = '';

  constructor(root: HTMLElement) {
    this.root = root;
    root.append(h('div', 'messages', this.toasts.el, this.captions.el));
  }

  say(key: string, args: TextArgs | undefined, subtitles: Settings['subtitles']): void {
    if (!key.startsWith('sub.')) this.toasts.say(key, args);
    else if (subtitles !== 'off') this.captions.say(key, args, this.sounds);
  }

  frame(sim: Sim | null, dt: number, paused: boolean, touch: boolean): void {
    if (sim && this.frames++ % 30 === 0) this.keepClear(sim, touch);
    this.toasts.hold(paused);
    // Nothing makes a sound while the game is held, and what was heard before would only cover the page.
    this.captions.el.hidden = paused;
    this.toasts.frame(sim?.s ?? null, dt, this.room);
    this.captions.frame(dt);
  }

  /** Forgets everything. The old news of a game that was just loaded are not news any more. */
  clear(s: GameState | null = null): void {
    this.toasts.clear();
    this.captions.clear();
    if (s) this.toasts.skip(s);
  }

  /**
   * The display of the game is drawn on a canvas of its own with its own scale, and messages have to stay
   * clear of it. How large one of its pixels is can be read off that canvas. Fingers need room as well.
   */
  private keepClear(sim: Sim, touch: boolean): void {
    const { root } = this;
    root.classList.toggle('touch', touch);
    const c = root.parentElement?.querySelector<HTMLCanvasElement>('canvas#hud');
    const px = c && c.width > 0 ? parseFloat(c.style.width) / c.width : 0;
    const plate = touch && c ? this.plate(sim, c.width) : 0;
    const phone = Math.min(innerWidth, innerHeight) < 480;
    const open = root.classList.contains('open');
    const free = root.dataset.size === '0' && innerWidth > innerHeight;
    this.sounds = !phone || (free && !open) ? 2 : 1;
    this.room = !phone && !open ? 3 : free && (phone ? plate === 0 && !open : innerHeight > 800) ? 2 : 1;
    const now = `${px > 0 ? px.toFixed(3) + 'px' : ''} ${plate}`;
    if (now === this.display) return;
    this.display = now;
    root.style.setProperty('--plate', String(plate));
    if (px > 0) root.style.setProperty('--hud', px.toFixed(3) + 'px');
    else root.style.removeProperty('--hud');
  }

  /** Height of the goal at the upper rim in pixels of the display, 0 while none is written there. */
  private plate(sim: Sim, width: number): number {
    const q = questView(sim);
    if (q.part !== 'first' && !q.tip) return 0;
    const most = Math.min(PLATE.most, width - PLATE.corner);
    const goal = t(q.key) + (q.need > 0 ? ` ${q.have}/${q.need}` : '');
    return (linesOf(goal, most) + (q.tip ? linesOf(t(q.tip), most) : 0)) * PLATE.line + PLATE.rim;
  }
}
