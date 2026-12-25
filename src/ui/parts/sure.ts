import { t } from '../../i18n/index.ts';
import { notice } from '../art/board.ts';
import { panel } from '../art/panel.ts';
import { button, h, type ButtonOptions, type Child } from '../dom.ts';
import { focusOn, rectOf, type Rect } from '../focus.ts';
import type { Ui } from '../types.ts';

/** Whoever taps a button twice must not answer its question with the second tap. */
export const DEAF_MS = 500;
const GAP = 8;

export interface Question {
  text: string;
  /** What the red button says. */
  yes: Child[];
  run: () => void;
}

/**
 * Where the slip of a question stands, `w` x `h` large in a window of `width` x `height`: above the button at `b`,
 * where no hand covers it, else below. It never lies on that button, unless the window has no room at all; then
 * the words cover it and not the answers.
 */
export function beside(b: Rect, w: number, h: number, width: number, height: number): { x: number; y: number } {
  const keep = (v: number, most: number): number => Math.max(GAP, Math.min(most - GAP, v));
  const above = b.y - GAP - h;
  return {
    x: keep(b.x + b.w / 2 - w / 2, width - w),
    y: above >= GAP ? above : keep(b.y + b.h + GAP, height - h),
  };
}

let asked: { shade: HTMLElement; end: () => void } | null = null;

/** Escape and the back button take an open question back. */
export function takeBack(): boolean {
  if (!asked?.shade.isConnected) return false;
  asked.end();
  return true;
}

/** A button for what cannot be undone: it asks on a slip of paper beside it, and only the answer does it. */
export function sureButton(ui: Ui, label: Child[], q: Question, o: ButtonOptions): HTMLButtonElement {
  const b: HTMLButtonElement = button(label, () => ask(ui, b, q), o);
  return b;
}

function ask(ui: Ui, from: HTMLElement, q: Question): void {
  const page = from.closest<HTMLElement>('.scr');
  if (!page) return;
  const rest = [...page.children];
  let at = rectOf(from);
  let deaf = true;
  const end = (): void => {
    asked = null;
    shade.remove();
    for (const e of rest) e.removeAttribute('inert');
    focusOn(from);
  };
  const answer = (run?: () => void): void => {
    if (deaf) return;
    end();
    run?.();
  };
  const no = button(t('ui.no'), () => answer(), { kind: 'tin', key: 'sure-no', first: true });
  const slip = panel(
    h(
      'div',
      {
        class: 'sure on-paper deaf',
        at: { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': q.text },
      },
      h('p', {}, q.text),
      h(
        'div',
        'sure-acts',
        no,
        button(q.yes, () => answer(q.run), { kind: 'red', key: 'sure-yes' }),
      ),
    ),
    'sure',
    notice('cream', 7, 'tape'),
    () => ui.scale.px,
  );
  const shade = h('div', { class: 'sure-shade', click: e => e.target === shade && answer() }, slip);
  for (const e of rest) e.setAttribute('inert', '');
  page.append(shade);
  asked = { shade, end };
  // Runs at once, and again when the phone is turned.
  new ResizeObserver(() => {
    if (from.isConnected) at = rectOf(from);
    const { x, y } = beside(at, slip.offsetWidth, slip.offsetHeight, shade.clientWidth, shade.clientHeight);
    slip.style.left = `${Math.round(x)}px`;
    slip.style.top = `${Math.round(y)}px`;
  }).observe(shade);
  no.focus({ preventScroll: true });
  setTimeout(() => {
    deaf = false;
    slip.classList.remove('deaf');
  }, DEAF_MS);
}
