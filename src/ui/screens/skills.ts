import type { Color } from '../../data/palette.ts';
import { SKILLS, type SkillId, type SkillTree } from '../../data/skills.ts';
import { hasText, t, upper } from '../../i18n/index.ts';
import { indexCard } from '../art/machines.ts';
import { panel } from '../art/panel.ts';
import { h, only } from '../dom.ts';
import { ICON_IDS, type IconId } from '../icons/index.ts';
import { caps, icon, screen } from '../parts/bits.ts';
import type { MakeScreen } from '../types.ts';

const TABS: Record<SkillTree, Color> = { fight: 'brick', survive: 'signgreen', build: 'mustard', lead: 'signblue' };

/** Three cards pulled from the catalogue of the town library. One of them is kept. */
export const makeSkills: MakeScreen = ui => {
  const { sim } = ui.app;
  const el = screen('skills', t('ui.skill'), '');
  if (!sim) return { el };
  const { s } = sim;
  const { offer } = s.player;
  const pick = (i: number): void => {
    ui.app.send({ type: 'skill', pick: i });
    ui.answered();
    ui.close();
  };
  const keys = offer.map((_, i) => h('span', { class: 'keycap', at: { 'aria-hidden': 'true' } }, i + 1));
  /** The numbers help whoever has a keyboard in front of him, and he may take up the pad while he is reading. */
  const live = (): void => keys.forEach(k => only(k, ui.input.device === 'keyboard'));
  live();
  const cards = offer.map((id, i) => {
    const tree = (SKILLS as Partial<Record<string, { tree: SkillTree }>>)[id]?.tree;
    const known = (ICON_IDS as string[]).includes(id);
    const card = h(
      'button',
      {
        class: 'card on-paper',
        at: { type: 'button' },
        data: { key: 'card-' + i, ...(i === 0 ? { first: '' } : {}) },
        click: () => pick(i),
      },
      h('span', 'card-tree cap', tree ? t('ui.tree.' + tree) : t('ui.tree.gift')),
      h('span', 'card-pic', icon((known ? id : 'star') as IconId, 3)),
      h('span', 't1 card-title', t('skill.' + id)),
      h('span', 'card-line', hasText(`skill.${id}.d`) ? t(`skill.${id}.d`) : ''),
      keys[i],
    );
    return panel(
      card,
      `card ${tree ?? 'gift'} ${i}`,
      indexCard(tree ? TABS[tree] : 'plum', 141 + i),
      () => ui.scale.px,
    );
  });
  el.append(
    h(
      'div',
      'cards-box',
      h(
        'header',
        'cards-top',
        h('h2', 't1 cards-head', caps('ui.skill')),
        h('p', 'cards-sub', t('ui.skill.d', { n: s.player.level })),
      ),
      h('div', { class: 'cards', at: { role: 'group', 'aria-label': t('ui.skill') } }, ...cards),
      s.player.skills.length > 0 &&
        h(
          'p',
          'cards-own',
          upper(t('ui.skill.own')) + ' ',
          s.player.skills.map(k => t(`skill.${k as SkillId}`)).join(', '),
        ),
    ),
  );
  el.dataset.must = '';
  return {
    el,
    live,
    key(e) {
      const i = Number(/^Digit([1-9])$/.exec(e.code)?.[1] ?? 0) - 1;
      if (i < 0 || i >= offer.length || e.repeat || el.classList.contains('wait')) return false;
      pick(i);
      return true;
    },
  };
};
