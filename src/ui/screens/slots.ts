import type { SaveInfo } from '../../app/contracts.ts';
import { forgetsSaves } from '../../app/pwa.ts';
import { GAME } from '../../data/game.ts';
import { t } from '../../i18n/index.ts';
import { panel, picture } from '../art/panel.ts';
import { ink } from '../art/paint.ts';
import { album, emptyMount, mount } from '../art/papers.ts';
import { button, fill, h } from '../dom.ts';
import { playTime, savedAt } from '../format.ts';
import { caps, closeButton, screen, sign } from '../parts/bits.ts';
import type { MakeScreen } from '../types.ts';
import { newestSave, resume, SLOTS } from './start.ts';

/** Shown when a save carries no picture: the town by night, as far as four rectangles can tell it. */
function noPhoto(): HTMLElement {
  return picture(96, 54, (p, w, h) => {
    p.rect(0, 0, w, h, ink('navy', 0.8));
    p.veil(0, 0, w, 24, ink('iron', 0.6), 0.4);
    for (let x = 0; x < w; x++) p.rect(x, 26 + Math.round(6 * Math.abs(((x / 31) % 2) - 1)), 1, 30, ink('coal'));
    for (const [x, y] of [
      [14, 34],
      [40, 30],
      [66, 36],
    ]) {
      p.rect(x, y, 18, 24, ink('ink'));
      p.rect(x + 4, y + 6, 4, 4, ink(x === 40 ? 'lamp' : 'coal'));
    }
  });
}

/** Three pages of a family album. A game is a photograph with a few words written below it. */
export const makeSlots: MakeScreen = ui => {
  const { saves } = ui.app;
  const px = (): number => ui.scale.px;
  const pages = h('div', { class: 'pages scroll', data: { scroll: '' } });
  const note = h('p', { class: 'album-note', at: { role: 'status' } }, t('ui.slots.help'));
  const picker = h('input', {
    class: 'sr',
    at: { type: 'file', accept: '.json,.zifiri,application/json', tabindex: -1 },
  });
  let target = 0;
  let sure = -1;

  const say = (key: string, warn = false): void => fill(note, warn && sign('warn'), warn && ' ', t(key));

  picker.addEventListener('change', () => {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    void saves.importFile(target, file).then(async r => {
      await load();
      say('ui.slots.file.' + r, r !== 'ok');
    });
  });

  const save = async (s: SaveInfo): Promise<void> => {
    const blob = await saves.exportFile(s.slot);
    if (!blob) {
      say('ui.slots.file.damaged', true);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = h('a', { at: { href: url, download: `${GAME.slug}-${s.slot + 1}-${s.day}.json` } });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    say('ui.slots.exported');
  };

  const go = async (s: SaveInfo): Promise<void> => {
    say('menu.loading');
    if (await resume(ui, s.slot)) ui.closeAll();
    else say('menu.damaged', true);
  };

  const photo = (s: SaveInfo | null): HTMLElement =>
    panel(
      h(
        'div',
        'photo',
        s ? (s.picture ? h('img', { class: 'photo-img', at: { src: s.picture, alt: '' } }) : noPhoto()) : null,
      ),
      s ? 'mount' : 'mount empty',
      s ? mount : emptyMount,
      px,
    );

  const page = (s: SaveInfo | null, i: number): HTMLElement => {
    const key = (k: string): string => `${k}-${i}`;
    if (!s)
      return h(
        'article',
        'page empty',
        photo(null),
        h('p', 'page-text dim', t('ui.slots.empty')),
        h(
          'div',
          'page-acts',
          button(t('ui.slots.new'), () => ui.open('newgame', { slot: i }), { kind: 'wood', key: key('new') }),
          button(
            [sign('into'), t('ui.slots.import')],
            () => {
              target = i;
              picker.click();
            },
            { kind: 'plain', key: key('import') },
          ),
        ),
      );
    const words = h(
      'div',
      'page-text',
      h('h3', 'cap', t('ui.day', { n: s.day })),
      h('p', {}, `${t('ui.mode.' + s.mode)}, ${t('ui.diff.' + s.difficulty)}`),
      s.oneLife && h('p', 'page-life', sign('heart'), ' ', t('ui.oneLife')),
      h('p', 'dim', h('span', 'page-long', playTime(s.playSeconds) + ', '), h('span', 'page-when', savedAt(s.at))),
    );
    const acts =
      sure === i
        ? h(
            'div',
            { class: 'page-acts', at: { role: 'alertdialog', 'aria-label': t('ui.slots.sure', { n: s.day }) } },
            h('p', {}, t('ui.slots.sure', { n: s.day })),
            button(
              [sign('trash'), t('ui.slots.yes')],
              () => {
                sure = -1;
                void saves.remove(i).then(load);
              },
              { kind: 'red', key: key('yes') },
            ),
            button(t('ui.no'), () => ask(-1, key('delete')), { kind: 'tin', key: key('no'), first: true }),
          )
        : h(
            'div',
            'page-acts',
            button(t('menu.continue'), () => void go(s), { kind: 'wood', key: key('go') }),
            h(
              'div',
              'row',
              button([sign('out'), t('ui.slots.export')], () => void save(s), {
                kind: 'plain',
                key: key('export'),
              }),
              button([sign('trash'), t('ui.slots.delete')], () => ask(i, key('no')), {
                kind: 'plain',
                key: key('delete'),
              }),
            ),
          );
    return h('article', { class: 'page', at: { 'aria-label': t('ui.day', { n: s.day }) } }, photo(s), words, acts);
  };

  let list: (SaveInfo | null)[] = [];
  const draw = (focus?: string): void => {
    fill(
      pages,
      ...Array.from({ length: SLOTS }, (_, i) => page(list[i] ?? null, i)),
      forgetsSaves() && h('p', 'pages-note', sign('warn'), ' ', t('ui.slots.forgets')),
    );
    if (focus) pages.querySelector<HTMLElement>(`[data-key="${focus}"]`)?.focus();
  };
  const ask = (i: number, focus: string): void => {
    sure = i;
    draw(focus);
  };
  const load = async (): Promise<void> => {
    if (!saves.available) {
      say('menu.noStorage', true);
      draw();
      return;
    }
    list = await saves.list().catch(() => []);
    draw();
  };

  const el = screen(
    'slots',
    t('menu.saves'),
    '',
    panel(
      h(
        'div',
        'album on-dark',
        h('header', 'head-row', h('h2', 't1', caps('menu.saves')), h('span', 'grow'), closeButton(ui)),
        pages,
        note,
        picker,
      ),
      'album',
      album,
      px,
    ),
  );
  void load().then(async () => {
    const { save: last } = await newestSave(saves);
    const first = pages.querySelector<HTMLElement>(last ? `[data-key="go-${last.slot}"]` : '[data-key="new-0"]');
    if (first && el.isConnected && !pages.contains(document.activeElement)) first.focus({ preventScroll: true });
  });
  return {
    el,
    back() {
      if (sure < 0) return false;
      ask(-1, `delete-${sure}`);
      return true;
    },
  };
};
