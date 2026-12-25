import { getLang, t } from '../i18n/index.ts';
import { RING } from '../input/names.ts';
import { fill, h } from './dom.ts';
import type { ScreenId, Ui } from './types.ts';

/** The two buttons that leaf through the pages of the game go from tab to tab where a page has some. */
export function turnTab(page: HTMLElement, by: number): void {
  const tabs = [...page.querySelectorAll<HTMLElement>('[role="tab"]')];
  const at = tabs.findIndex(e => e.getAttribute('aria-selected') === 'true');
  if (at >= 0) tabs[(at + by + tabs.length) % tabs.length].click();
}

/**
 * On a pad the pages of the running game have no buttons of their own, one leafs through them. So their names stand
 * below the open one, between the two buttons that do it: to the left what the left button leads to.
 */
export class RingBar {
  readonly el = h('div', { class: 'ring', at: { 'aria-hidden': 'true', hidden: true } });
  private seen = '';

  /** Once per drawn frame. True while the page has to leave room for it. */
  show(ui: Ui, page: ScreenId | null): boolean {
    const at = (RING as readonly (ScreenId | null)[]).indexOf(page);
    const here = at >= 0 && ui.input.device === 'pad';
    const [left, right] = (['turnLeft', 'turnRight'] as const).map(a => (here ? ui.input.labelOf(a) : ''));
    const seen = here ? [page, getLang(), left, right, innerWidth, ui.app.settings.textSize].join() : '';
    if (seen === this.seen) return here;
    this.seen = seen;
    this.el.hidden = !here;
    if (!here) return false;
    const name = (by: number, cls: string): HTMLElement =>
      h('span', cls, t('set.act.' + RING[(at + by + RING.length) % RING.length]));
    fill(
      this.el,
      left && h('kbd', 'keycap', left),
      name(-2, 'far'),
      name(-1, ''),
      name(0, 'here'),
      name(1, ''),
      name(2, 'far'),
      right && h('kbd', 'keycap', right),
    );
    // Large letters leave room for the two neighbours at least, if need be in smaller ones.
    const less = ['few', 'two', 'small'];
    this.el.classList.remove(...less);
    for (const cls of less) if (this.el.scrollWidth > innerWidth) this.el.classList.add(cls);
    return true;
  }
}
