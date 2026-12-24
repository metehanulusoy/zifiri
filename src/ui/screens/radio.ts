import { hasText, t } from '../../i18n/index.ts';
import type { GameState } from '../../sim/state.ts';
import { dial, radioSet, speaker } from '../art/machines.ts';
import { panel, picture } from '../art/panel.ts';
import { button, fill, h, setAttr } from '../dom.ts';
import { caps, screen, sign } from '../parts/bits.ts';
import type { MakeScreen } from '../types.ts';

const STATIONS = ['news', 'weather', 'calls'] as const;
type Station = (typeof STATIONS)[number];
/** Where on the dial each of them sends, 0..1. */
const AT: Record<Station, number> = { news: 0.22, weather: 0.52, calls: 0.8 };
const MORE = 6;

/** A value of the radio dialog is either a text key or the bare name behind one. */
function line(value: unknown, prefix: string): string {
  const s = String(value ?? '');
  return hasText(s) ? t(s) : hasText(prefix + s) ? t(prefix + s) : '';
}

/** What each station has to say today. */
function programme(s: GameState): Record<Station, string> {
  const data = s.dialog?.kind === 'radio' ? s.dialog.data : {};
  const day = Number(data.day) || s.day;
  const news = line(data.day ?? day, 'event.radio.day.') || line(day % MORE, 'event.radio.more.');
  const call = String(data.call ?? '');
  return {
    news,
    weather: line(data.sky ?? s.sky.tomorrow, 'event.radio.sky.'),
    calls: hasText(call)
      ? t(call, Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v])))
      : t('event.radio.nocall'),
  };
}

/** The wooden set on the shelf: three keys, a dial, and a needle that never stands quite still. */
export const makeRadio: MakeScreen = ui => {
  const { sim } = ui.app;
  const el = screen('radio', t('ui.radio'), 'running');
  if (!sim) return { el };
  const { s } = sim;
  const set = s.structures.find(st => st?.kind === 'radio');
  const silent = s.dialog?.kind === 'radio' || set?.powered ? '' : set ? 'event.radio.off' : 'event.radio.none';
  const said = programme(s);
  let now: Station = 'news';
  let pos = 0.05;
  let time = 0;

  const needle = h('i', 'needle');
  const words = h('p', { class: 'radio-words', at: { 'aria-live': 'polite' } });
  const keys = STATIONS.map(k =>
    button(t('event.radio.' + k), () => tune(k), {
      kind: 'paper',
      class: 'piano',
      key: k,
      disabled: silent !== '',
      first: k === 'news',
      at: { 'aria-pressed': 'false' },
    }),
  );
  const turn = (): void => needle.style.setProperty('--at', pos.toFixed(4));
  const tune = (k: Station): void => {
    now = k;
    keys.forEach((b, i) => setAttr(b, 'aria-pressed', STATIONS[i] === k ? 'true' : 'false'));
    fill(words, said[k]);
    if (ui.calm) {
      pos = AT[k];
      turn();
    }
  };
  const off = (): void => {
    if (s.dialog?.kind === 'radio') {
      ui.app.send({ type: 'answer', choice: 0 });
      ui.answered();
    }
  };

  el.append(
    panel(
      h(
        'div',
        'radio on-dark',
        h(
          'header',
          'head-row',
          h('h2', 'cap', caps('ui.radio')),
          h('span', 'grow'),
          h('span', 'radio-day', t('ui.day', { n: s.day })),
        ),
        h('div', 'dial', picture(168, 20, dial, 'dial-art'), needle),
        panel(h('div', 'speaker', words), 'speaker', speaker, () => ui.scale.px),
        h(
          'div',
          'piano-row',
          ...keys,
          button([sign('cross'), t('ui.radio.off')], () => ui.close(), {
            kind: 'paper',
            class: 'piano',
            key: 'off',
          }),
        ),
      ),
      'radioset',
      radioSet,
      () => ui.scale.px,
    ),
  );
  if (silent) fill(words, sign('warn'), ' ', t(silent));
  else tune('news');
  turn();
  return {
    el,
    frame(dt) {
      time += dt;
      const goal = silent ? 0.05 : AT[now] + Math.sin(time * 1.7) * 0.004 + Math.sin(time * 5.3) * 0.002;
      pos += (goal - pos) * Math.min(1, dt * 7);
      turn();
    },
    closed: off,
  };
};
