import { hasText, t, type TextArgs } from '../../i18n/index.ts';
import type { Dialog, GameState } from '../../sim/state.ts';
import { clipboard } from '../art/machines.ts';
import { panel } from '../art/panel.ts';
import { button, h, type Child } from '../dom.ts';
import { screen, sign } from '../parts/bits.ts';
import { fullName, photo, roleOf, whoText } from '../parts/people.ts';
import { safeDial } from '../parts/safe.ts';
import type { MakeScreen } from '../types.ts';

/** Areas that may hold the words for a question, first one wins. */
const AREAS = ['event.', 'people.', 'who.', 'say.', 'ui.ask.'];

function find(kind: string, tail: string): string | null {
  for (const a of AREAS) if (hasText(a + kind + tail)) return a + kind + tail;
  return null;
}

/** Index into WHO of the person a question is about, or -1 when it is not about anybody. */
function whoIn(s: GameState, d: Dialog): number {
  if (typeof d.data.who === 'number') return d.data.who;
  if (PERSONAL.has(d.kind)) return s.people[d.id]?.who ?? -1;
  return -1;
}

/** Digits, or the gaps where one is still missing, stay on one line. */
const together = (text: string): string => text.replace(/([\d_]) (?=[\d_])/g, '$1\u00a0');

/** Questions whose `id` is a person. */
const PERSONAL = new Set(['meet', 'bitten', 'full']);

/**
 * A sheet on a clipboard. Notes, people at the door, the safe and the last decision all come this way;
 * every kind the game asks about works as long as there are words for it.
 */
export const makeDialog: MakeScreen = ui => {
  const { sim } = ui.app;
  const el = screen('dialog', t('ui.ask'), '');
  const d = sim?.s.dialog;
  if (!sim || !d) return { el };
  const { s } = sim;
  const answer = (choice: number): void => {
    ui.app.send({ type: 'answer', choice });
    ui.answered();
    ui.close();
  };

  const who = whoIn(s, d);
  const args: TextArgs = { ...d.data, ...(who >= 0 ? { name: whoText(who, 'name') } : {}) };
  const word = (tail: string): string => {
    const key = find(d.kind, tail);
    return key ? t(key, args) : '';
  };
  const option = (
    i: number,
    label: Child | Child[],
    kind: 'wood' | 'paper' = 'paper',
    first = i === 0,
  ): HTMLButtonElement => button(label, () => answer(i), { kind, key: 'o' + i, first, class: 'ask-option' });

  let title = word('');
  let must = d.options > 1;
  const body: Child[] = [];
  const acts: Child[] = [];

  if (d.kind === 'note') {
    title = t('note.' + d.id);
    must = false;
    body.push(h('p', 'note-text', t(`note.${d.id}.d`, args)));
    acts.push(option(0, t('ui.note.keep'), 'wood'));
  } else if (d.kind === 'safe') {
    must = false;
    const found = ['d0', 'd1', 'd2'].map(k => Number(d.data[k] ?? -1));
    const shown = Object.fromEntries(found.map((n, i) => ['d' + i, n < 0 ? '_' : n]));
    const wheel = safeDial(found);
    body.push(h('p', {}, word('.d')), wheel.el, h('p', 'dim', together(t('event.safe.known', shown))));
    acts.push(
      button(word('.o0') || t('ui.ok'), () => answer(wheel.value()), {
        kind: 'wood',
        key: 'turn',
        class: 'ask-option',
      }),
      button(word('.o1') || t('ui.no'), () => answer(-1), { kind: 'paper', key: 'leave', class: 'ask-option' }),
    );
  } else if (d.kind === 'ending') {
    body.push(h('p', {}, word('.d')));
    for (let i = 0; i < d.options; i++) {
      const id = String(d.data['o' + i] ?? '');
      acts.push(
        option(i, h('span', 'ask-end', h('b', 'cap', t('ending.' + id)), h('span', {}, t(`ending.${id}.line`)))),
      );
    }
  } else {
    const p = PERSONAL.has(d.kind) ? s.people[d.id] : undefined;
    if (who >= 0 && d.kind !== 'full') {
      title = p ? fullName(p) : whoText(who, 'full');
      body.push(
        h(
          'div',
          'ask-person',
          photo(who),
          h(
            'div',
            'grow',
            h('p', 'dim', roleOf(who)),
            d.kind === 'meet' && whoText(who, 'hi') ? h('p', 'ask-hi', `“${whoText(who, 'hi')}”`) : null,
          ),
        ),
        d.kind === 'meet' && h('p', {}, whoText(who, 'past')),
      );
    }
    const text = word('.d');
    if (text) body.push(h('p', {}, text));
    // Sending somebody away must never be the answer that a hasty key press gives.
    const main = d.kind === 'full' ? d.options - 1 : 0;
    for (let i = 0; i < Math.max(1, d.options); i++) {
      const label = word('.o' + i) || (i === 0 ? t('ui.ok') : t('ui.no'));
      const hint = word(`.o${i}.d`);
      const other = d.kind === 'full' ? s.people[Number(d.data['p' + i] ?? -1)] : undefined;
      const words = hint ? h('span', 'ask-end', h('b', {}, label), h('span', 'dim', hint)) : label;
      acts.push(option(i, other ? [photo(other.who), words] : words, i === main ? 'wood' : 'paper', i === main));
    }
  }

  el.setAttribute('aria-label', title || t('ui.ask'));
  if (must) el.dataset.must = '';
  el.append(
    panel(
      h(
        'div',
        `ask ask-${d.kind} on-paper`,
        h('h2', 'ask-title', title),
        h(
          'div',
          { class: 'ask-in scroll', at: { tabindex: 0 }, data: { scroll: '', pan: '', key: 'body' } },
          h('div', 'ask-body', ...body),
          h('div', 'ask-acts', ...acts),
        ),
        must && h('p', 'dim ask-must', sign('time'), ' ', t('ui.ask.waits')),
      ),
      'clipboard',
      clipboard,
      () => ui.scale.px,
    ),
  );
  return {
    el,
    back() {
      if (must) return false;
      answer(d.kind === 'safe' ? -1 : 0);
      return true;
    },
    key(e) {
      const i = Number(/^Digit([1-9])$/.exec(e.code)?.[1] ?? 0) - 1;
      if (d.kind === 'safe' || i < 0 || i >= d.options || e.repeat || el.classList.contains('wait')) return false;
      answer(i);
      return true;
    },
  };
};
