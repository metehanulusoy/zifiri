import type { App } from '../../app/contracts.ts';
import { ACHIEVEMENT_IDS } from '../../data/achievements.ts';
import { GAME } from '../../data/game.ts';
import { t } from '../../i18n/index.ts';
import { deathKeys } from '../../sim/quest/death.ts';
import { canGoOn, epilogue, possibleEndings } from '../../sim/quest/endings.ts';
import type { GameState } from '../../sim/state.ts';
import { isRed } from '../../sim/time.ts';
import { nightsHeld } from '../../sim/waves.ts';
import { notice, noticeBoard } from '../art/board.ts';
import { panel } from '../art/panel.ts';
import { button, h } from '../dom.ts';
import { num, playTime, seedText } from '../format.ts';
import { caps, screen, sign } from '../parts/bits.ts';
import { photo } from '../parts/people.ts';
import { dogPicture, tagPicture } from '../parts/tags.ts';
import { records } from '../records.ts';
import type { MakeScreen, Ui } from '../types.ts';
import { causeOf } from './death.ts';

interface CardModule {
  shareCard?: (app: App) => Promise<Blob>;
}
/** Made by somebody else; without it there is simply no button. */
const CARD = Object.values(import.meta.glob<CardModule>('../card.ts'))[0];

const COLUMNS = ['kills', 'damage', 'built', 'people', 'searched'] as const;

type Row = GameState['report'][number];

/** The finished days, and the one on which it ended: nobody has closed that one. A story won ends with a finished day. */
export function daysOf(s: GameState): readonly Row[] {
  if (s.over === 'won' || s.report.at(-1)?.day === s.day) return s.report;
  const rest = (k: 'kills' | 'damage' | 'built' | 'searched'): number =>
    Math.max(0, Math.round((s.player.stats[k] ?? 0) - s.report.reduce((n, r) => n + r[k], 0)));
  const people = s.people.filter(p => p.state === 'base' || p.state === 'away').length;
  const last = { kills: rest('kills'), damage: rest('damage'), built: rest('built'), searched: rest('searched') };
  return [...s.report, { day: s.day, people, ...last }];
}

/** The days one under the other, the way the clerk writes them down. */
function ledger(s: GameState): HTMLElement {
  const rows = daysOf(s);
  const sum = (k: (typeof COLUMNS)[number]): number =>
    k === 'people' ? Math.max(0, ...rows.map(r => r.people)) : rows.reduce((n, r) => n + r[k], 0);
  return h(
    'table',
    'ledger',
    h('caption', 'cap', t('ui.result.days')),
    h(
      'thead',
      {},
      h(
        'tr',
        {},
        h('th', { at: { scope: 'col' } }, t('ui.result.day')),
        ...COLUMNS.map(k => h('th', { class: `col-${k}`, at: { scope: 'col' } }, t('ui.result.' + k))),
      ),
    ),
    h(
      'tbody',
      {},
      ...rows.map(r =>
        h(
          'tr',
          {},
          h(
            'th',
            { at: { scope: 'row' } },
            r.day,
            isRed(r.day) &&
              h(
                'span',
                { at: { title: t('ui.result.red') } },
                ' ',
                sign('redMoon'),
                h('span', 'sr', t('ui.result.red')),
              ),
          ),
          ...COLUMNS.map(k => h('td', `col-${k}`, num(r[k]))),
        ),
      ),
    ),
    rows.length > 1 &&
      h(
        'tfoot',
        {},
        h(
          'tr',
          {},
          h('th', { at: { scope: 'row' } }, t('ui.result.sum')),
          ...COLUMNS.map(k => h('td', `col-${k}`, num(sum(k)))),
        ),
      ),
  );
}

/** With several ways out the morning was saved along with the question, and a single life is saved nowhere. */
const isEve = (s: GameState): boolean => !s.oneLife && possibleEndings(s).length === 1;

/** For none and for one night. */
const LASTED = ['ui.result.lost.first', 'ui.result.lost.one'];

/** What happened, in a few sentences: the ending with everybody in it, or what stopped a single life. */
function story(s: GameState): HTMLElement {
  if (s.over === 'won')
    return h(
      'article',
      'sheet',
      h('h2', 't1', t('ending.' + s.ending)),
      h('p', 'sheet-text', t(`ending.${s.ending}.d`)),
      h(
        'ul',
        'after',
        ...epilogue(s).map(e =>
          h('li', 'after-row', e.who >= 0 ? photo(e.who) : dogPicture(), h('p', 'grow', t(e.key, e.args))),
        ),
      ),
      canGoOn(s) && h('p', 'sheet-text', t('ending.onward.d'), isEve(s) && ' ' + t('ending.eve')),
    );
  const nights = s.mode === 'endless' ? nightsHeld(s) : s.report.length;
  const best = s.mode === 'endless' && nights > 0 && nights >= records.nights;
  return h(
    'article',
    'sheet',
    h('h2', 't1', t('ui.result.lost')),
    h('p', 'sheet-text', t(LASTED[nights] ?? 'ui.result.lost.d', { n: nights })),
    h('p', 'sheet-text', t(deathKeys(causeOf(s)).text)),
    s.mode === 'endless' &&
      h('p', 'sheet-text', sign('star'), ' ', best ? t('ui.result.best') : t('ui.record', { n: records.nights })),
  );
}

async function share(ui: Ui, b: HTMLButtonElement, note: HTMLElement): Promise<void> {
  if (!CARD || b.getAttribute('aria-busy') === 'true') return;
  b.setAttribute('aria-busy', 'true');
  note.textContent = t('ui.result.drawing');
  try {
    const { shareCard } = await CARD();
    if (!shareCard) throw new Error('no card');
    const blob = await shareCard(ui.app);
    const file = new File([blob], `${GAME.slug}-${ui.app.sim?.s.day ?? 1}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ files: [file], title: GAME.title });
      note.textContent = '';
    } else {
      const url = URL.createObjectURL(file);
      const a = h('a', { at: { href: url, download: file.name } });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      note.textContent = t('ui.result.saved', { name: file.name });
    }
  } catch (e) {
    // Closing the share sheet of the phone is a decision, not a failure.
    note.textContent = e instanceof DOMException && e.name === 'AbortError' ? '' : t('ui.result.failed');
  }
  b.removeAttribute('aria-busy');
}

/** The board in front of the town hall, on the morning after. */
export const makeResult: MakeScreen = ui => {
  const { sim } = ui.app;
  const el = screen('result', t('ui.result'), '');
  el.dataset.must = '';
  if (!sim) return { el };
  const { s } = sim;
  const px = (): number => ui.scale.px;
  const mode = `${t('ui.mode.' + s.mode)}, ${t('ui.diff.' + s.difficulty)}${s.oneLife && s.mode !== 'daily' ? ', ' + t('ui.oneLife') : ''}`;
  const won = ACHIEVEMENT_IDS.filter(id => s.achievements.includes(id));
  const note = h('p', { class: 'notices-note', at: { role: 'status' } });
  const card: HTMLButtonElement = button([sign('out'), t('ui.result.share')], () => void share(ui, card, note), {
    kind: 'wood',
    key: 'share',
  });
  const facts = panel(
    h(
      'div',
      'pinned sheet facts-sheet',
      h('p', {}, mode),
      h('p', {}, t('ui.result.time', { time: playTime(s.tick / 60) })),
      h('p', {}, t('ui.result.level', { n: s.player.level })),
      h('p', {}, t('ui.result.seed', { n: seedText(s.seed) })),
    ),
    'sheet-facts',
    notice('bone', 188, 'pin'),
    px,
  );
  // An ending fills its own column.
  const across = s.over === 'won';
  el.append(
    panel(
      h(
        'div',
        'notices on-paper',
        h('h1', 'notices-title cap', caps('ui.result.head', { town: GAME.town })),
        h(
          'div',
          { class: 'notices-body scroll', at: { tabindex: 0 }, data: { scroll: '', pan: '', key: 'body' } },
          h(
            'div',
            'notices-side',
            panel(h('div', 'pinned pin-story', story(s)), 'sheet-story', notice('bone', 184, 'pins'), px),
            !across && facts,
          ),
          h(
            'div',
            'notices-side',
            panel(h('div', 'pinned', ledger(s)), 'sheet-ledger', notice('cream', 185, 'pin', true), px),
            won.length > 0 &&
              panel(
                h(
                  'div',
                  'pinned',
                  h('h3', 'cap', t('ui.result.achievements', { n: won.length })),
                  h(
                    'ul',
                    'won-tags',
                    ...won.map(id => h('li', 'won-tag', tagPicture(id, true), h('span', {}, t('ach.' + id)))),
                  ),
                ),
                'sheet-tags',
                notice('sand', 187, 'tape'),
                px,
              ),
            across && facts,
          ),
        ),
        h(
          'footer',
          'notices-foot',
          CARD !== undefined && card,
          button([sign('home'), t('ui.toMenu')], () => ui.toMenu(), { kind: 'dark', key: 'menu', first: true }),
          canGoOn(s) &&
            button(
              [sign('sun'), t('ending.onward')],
              () => {
                void ui.app.goOn();
                ui.closeAll();
              },
              { kind: 'red', key: 'onward' },
            ),
          note,
        ),
      ),
      'noticeboard',
      noticeBoard,
      px,
    ),
  );
  return { el };
};
