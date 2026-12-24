import { t } from '../../i18n/index.ts';
import { button, h, setText } from '../dom.ts';
import { sign } from './bits.ts';

/** Three brass wheels with digits. Digits that are known already stand in place. */
export function safeDial(found: readonly number[]): { el: HTMLElement; value: () => number } {
  const digits = found.map(n => (n >= 0 && n <= 9 ? n : 0));
  const el = h('div', { class: 'safe', at: { role: 'group', 'aria-label': t('ui.safe') } });
  digits.forEach((_, i) => {
    const name = t('ui.safe.wheel', { n: i + 1 });
    const face = h('output', { class: 'safe-digit', at: { 'aria-label': name } }, digits[i]);
    const turn = (by: number) => (): void => {
      digits[i] = (digits[i] + by + 10) % 10;
      setText(face, String(digits[i]));
    };
    const arrow = (by: 1 | -1): HTMLElement =>
      button(sign(by > 0 ? 'up' : 'down'), turn(by), {
        kind: 'tin',
        class: 'x',
        key: `wheel${i}${by > 0 ? 'up' : 'down'}`,
        first: i === 0 && by > 0,
        at: { 'aria-label': `${name}, ${t(by > 0 ? 'ui.safe.up' : 'ui.safe.down')}` },
      });
    el.append(h('div', 'safe-wheel', arrow(1), face, arrow(-1)));
  });
  return { el, value: () => digits[0] * 100 + digits[1] * 10 + digits[2] };
}
