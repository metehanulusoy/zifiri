import { h, setAttr, type Child } from '../dom.ts';
import { sign } from './bits.ts';

/** A ruled line with a box to tick. Used for one of several (`radio`) and for yes or no (`checkbox`). */
export function tick(
  kind: 'radio' | 'checkbox',
  key: string,
  label: Child,
  text: Child,
  on: boolean,
  go: () => void,
): HTMLButtonElement {
  return h(
    'button',
    {
      class: 'tick',
      at: { type: 'button', role: kind, 'aria-checked': on ? 'true' : 'false' },
      data: { key },
      click: go,
    },
    h('span', { class: 'tick-box', at: { 'aria-hidden': 'true' } }, sign('cross')),
    h('span', 'tick-text', h('span', 'tick-name', label), text ? h('span', 'tick-line dim', text) : null),
  );
}

export function setTick(b: HTMLElement, on: boolean): void {
  setAttr(b, 'aria-checked', on ? 'true' : 'false');
}

/** One of several, as a group; `key` starts the names of its boxes. Returns the element and a way to move the mark. */
export function tickGroup<T extends string>(
  key: string,
  label: string,
  list: readonly { id: T; label: string; text: string }[],
  now: T,
  go: (id: T) => void,
): { el: HTMLElement; set: (id: T) => void } {
  const buttons = list.map(o =>
    tick('radio', `${key}-${o.id}`, o.label, o.text, o.id === now, () => {
      set(o.id);
      go(o.id);
    }),
  );
  const set = (id: T): void => buttons.forEach((b, i) => setTick(b, list[i].id === id));
  return { el: h('div', { class: 'ticks', at: { role: 'radiogroup', 'aria-label': label } }, ...buttons), set };
}

export interface SliderOptions {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  /** How the number is written beside the slider. */
  show: (v: number) => string;
  set: (v: number) => void;
}

/** A slider with its name and value; the notches on the track are drawn by the style sheet. */
export function slider(o: SliderOptions): HTMLElement {
  const out = h('output', 'slide-out', o.show(o.value));
  const place = (v: number): string => String((v - o.min) / (o.max - o.min));
  const field = h('input', {
    class: 'slide',
    at: {
      type: 'range',
      min: o.min,
      max: o.max,
      step: o.step,
      'aria-label': o.label,
      'aria-valuetext': o.show(o.value),
    },
    data: { key: o.key },
    css: { '--v': place(o.value) },
    input: () => {
      const v = Number(field.value);
      out.textContent = o.show(v);
      field.style.setProperty('--v', place(v));
      field.setAttribute('aria-valuetext', o.show(v));
      o.set(v);
    },
  });
  field.value = String(o.value);
  return h('label', 'slide-row', h('span', 'slide-name', o.label), field, out);
}
