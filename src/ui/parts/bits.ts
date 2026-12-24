import { t, upper, type TextArgs } from '../../i18n/index.ts';
import { button, h, type ButtonOptions, type Child } from '../dom.ts';
import { iconBox, iconUrl, type IconId, type SignId } from '../icons/index.ts';
import type { Ui } from '../types.ts';

/** A 16 x 16 picture. It is decoration: whoever uses it says the name in words as well. */
export function icon(id: IconId, k = 1): HTMLImageElement {
  return h('img', {
    class: 'ic',
    at: { src: iconUrl(id), alt: '', draggable: 'false' },
    css: k === 1 ? {} : { '--k': String(k) },
  });
}

/** A small sign that sits in a line of text, as tall as the letters. */
export function sign(id: SignId): HTMLImageElement {
  const b = iconBox(id);
  return h('img', {
    class: 'sg',
    at: { src: iconUrl(id, 1, true), alt: '', draggable: 'false' },
    css: { '--w': String(b.w), '--h': String(b.h) },
  });
}

/** Text in capitals. The spoken name stays in normal spelling, some readers spell capitals out. */
export function caps(key: string, args?: TextArgs): HTMLElement {
  const text = t(key, args);
  return h(
    'span',
    { class: 'caps' },
    h('span', { at: { 'aria-hidden': 'true' } }, upper(text)),
    h('span', 'sr', text),
  );
}

export function closeButton(ui: Ui, o: ButtonOptions = {}): HTMLButtonElement {
  return button(sign('cross'), () => ui.close(), {
    kind: 'tin',
    key: 'close',
    ...o,
    class: `x ${o.class ?? ''}`,
    at: { 'aria-label': t('ui.close'), title: t('ui.close') },
  });
}

/** The dialog element every screen starts from. */
export function screen(name: string, label: string, cls: string, ...kids: Child[]): HTMLElement {
  return h(
    'section',
    {
      class: `scr scr-${name} ${cls}`.trim(),
      at: { role: 'dialog', 'aria-modal': 'true', 'aria-label': label, tabindex: -1 },
      data: { pan: '' },
    },
    ...kids,
  );
}
