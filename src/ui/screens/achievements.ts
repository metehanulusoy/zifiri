import { ACHIEVEMENT_IDS, ACHIEVEMENTS, type AchievementId } from '../../data/achievements.ts';
import { t } from '../../i18n/index.ts';
import type { GameState } from '../../sim/state.ts';
import { cabinet } from '../art/board.ts';
import { panel } from '../art/panel.ts';
import { h, type Child } from '../dom.ts';
import { num } from '../format.ts';
import { caps, closeButton, screen } from '../parts/bits.ts';
import { tagPicture } from '../parts/tags.ts';
import { records } from '../records.ts';
import type { MakeScreen } from '../types.ts';

const KINDS = ['skill', 'curiosity'] as const;

/** How far the running game has come with the ones that count something. */
function progress(s: GameState | undefined, id: AchievementId): string {
  const { goal, stat } = ACHIEVEMENTS[id];
  if (!s || !stat || goal <= 1) return '';
  const n = Math.min(goal, Math.floor(s.player.stats[stat] ?? 0));
  return n > 0 ? t('ui.ach.progress', { n: num(n), max: num(goal) }) : '';
}

/** The key cabinet of the fire station: one hook for each achievement, a tag on those that are done. */
export const makeAchievements: MakeScreen = ui => {
  const s = ui.app.sim?.s;
  const all = records.done;
  const has = (id: AchievementId): boolean => all.has(id) || (s?.achievements.includes(id) ?? false);

  const row = (id: AchievementId): HTMLElement => {
    const done = has(id);
    const far = done ? '' : progress(s, id);
    return h(
      'li',
      done ? 'ach done' : 'ach',
      tagPicture(id, done),
      h(
        'div',
        'grow',
        h('p', 'ach-name', t('ach.' + id), done && h('span', 'sr', ', ' + t('ui.ach.done'))),
        h('p', 'ach-text', t(`ach.${id}.d`)),
        far !== '' && h('p', 'ach-far', far),
      ),
    );
  };

  const count = ACHIEVEMENT_IDS.filter(has).length;
  const lists: Child[] = KINDS.flatMap(kind => [
    h('h3', 'cap ach-head', t('ui.ach.' + kind)),
    h('ul', 'ach-list', ...ACHIEVEMENT_IDS.filter(id => ACHIEVEMENTS[id].kind === kind).map(row)),
  ]);
  const el = screen(
    'achievements',
    t('menu.achievements'),
    '',
    panel(
      h(
        'div',
        'cabinet on-dark',
        h(
          'header',
          'head-row',
          h(
            'div',
            'ach-title grow',
            h('h2', 't1', caps('menu.achievements')),
            h('p', 'cap ach-count', t('ui.ach.count', { n: count, max: ACHIEVEMENT_IDS.length })),
          ),
          closeButton(ui, { first: true }),
        ),
        h(
          'div',
          { class: 'ach-body scroll', at: { tabindex: 0 }, data: { scroll: '', pan: '', key: 'body' } },
          ...lists,
        ),
      ),
      'cabinet',
      cabinet,
      () => ui.scale.px,
    ),
  );
  return { el };
};
