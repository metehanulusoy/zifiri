import { hasText, t, upper } from '../../i18n/index.ts';
import { h, setAttr, setText, type Child } from '../dom.ts';

/** Embossed label tape: what every machine in this house is marked with. */
export function tape(key: string, tag: 'h3' | 'legend' = 'h3'): HTMLElement {
  const text = t(key);
  return h(tag, 'tape', h('span', { at: { 'aria-hidden': 'true' } }, upper(text)), h('span', 'sr', text));
}

const labelOf = (key: string, more = key + '.d'): Child[] => [
  h('span', 'ctl-name', t(key)),
  hasText(more) && h('span', 'ctl-more', t(more)),
];

/** Something that cannot be set here, only told. `more` is the line below it, if not the usual one. */
export const notice = (key: string, more?: string): HTMLElement =>
  h('div', 'ctl', h('span', 'ctl-text', ...labelOf(key, more)));

/** A rocker switch. It says on or off in words, because its position alone would not be enough. */
export function flip(key: string, on: boolean, set: (on: boolean) => void): HTMLElement {
  const word = h('span', { class: 'flip-word cap', at: { 'aria-hidden': 'true' } });
  const b = h(
    'button',
    {
      class: 'ctl flip',
      at: { type: 'button', role: 'switch' },
      data: { key },
      click: () => {
        on = !on;
        show();
        set(on);
      },
    },
    h('span', 'ctl-text', ...labelOf(key)),
    word,
    h('span', { class: 'rocker', at: { 'aria-hidden': 'true' } }),
  );
  const show = (): void => {
    setAttr(b, 'aria-checked', on ? 'true' : 'false');
    setText(word, upper(t(on ? 'ui.on' : 'ui.off')));
  };
  show();
  return b;
}

export interface Pick<T> {
  id: T;
  label: Child;
  /** What a screen reader says when the label is a drawing. */
  say?: string;
  lang?: string;
}

/** Push buttons in a row, of which exactly one stays down. */
export function pushRow<T extends string | number>(
  key: string,
  list: readonly Pick<T>[],
  now: T,
  set: (id: T) => void,
  name: Child = t(key),
): HTMLElement {
  const more = hasText(key + '.d') ? t(key + '.d') : '';
  const mark = (id: T): void =>
    buttons.forEach((b, i) => setAttr(b, 'aria-checked', list[i].id === id ? 'true' : 'false'));
  const buttons = list.map(o =>
    h(
      'button',
      {
        class: 'btn btn-paper push',
        at: { type: 'button', role: 'radio', 'aria-label': o.say, lang: o.lang },
        data: { key: `${key}-${o.id}` },
        click: () => {
          mark(o.id);
          set(o.id);
        },
      },
      o.label,
    ),
  );
  mark(now);
  // Four that find no room in one line stand two and two, never three and one.
  const pairs = buttons.length === 4 ? [0, 2].map(i => h('span', 'pair', ...buttons.slice(i, i + 2))) : buttons;
  return h(
    'div',
    'ctl',
    h('span', 'ctl-text', h('span', 'ctl-name', name), more !== '' && h('span', 'ctl-more', more)),
    h('div', { class: 'pushes', at: { role: 'radiogroup', 'aria-label': t(key) } }, ...pairs),
  );
}
