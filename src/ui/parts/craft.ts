import { CRAFT } from '../../data/loot.ts';
import type { Cost } from '../../data/items.ts';
import { RECIPES, TRUCK_UPGRADES, type Recipe } from '../../data/recipes.ts';
import { t } from '../../i18n/index.ts';
import { inBase } from '../../sim/bag.ts';
import { canCraft, canUpgradeTruck } from '../../sim/craft.ts';
import type { Sim } from '../../sim/sim.ts';
import { button, h } from '../dom.ts';
import type { Ui } from '../types.ts';
import { caps, icon, sign } from './bits.ts';
import { costRow, stockSign } from './costs.ts';

type TruckPart = keyof typeof TRUCK_UPGRADES;
const PARTS = Object.keys(TRUCK_UPGRADES) as TruckPart[];

/** Places work is done at, in the order the board shows them. */
const PLACES = [0, 1, 2, 3, 4, 5] as const;

export interface CraftBoard {
  el: HTMLElement;
  update(): void;
}

/** Tags on the pegboard, one for each recipe. The chosen one opens and shows its price and the button. */
export function craftBoard(ui: Ui, sim: Sim): CraftBoard {
  const { s } = sim;
  const list = h('div', { class: 'recipes scroll', data: { scroll: '' } });
  let chosen = '';
  let times = 1;
  let last = '';

  const open = (id: string): void => {
    chosen = chosen === id ? '' : id;
    times = 1;
    last = '';
    draw();
  };

  const ticket = (
    id: string,
    art: Recipe['makes'] | null,
    name: string,
    n: number,
    why: string,
  ): HTMLButtonElement =>
    button(
      [
        art ? icon(art) : sign('truck'),
        h('span', 'grow', name, n > 1 && h('span', 'dim', ` ×${n}`)),
        why === '' ? sign('check') : null,
      ],
      () => open(id),
      {
        kind: 'paper',
        class: why === '' ? 'ticket ready' : 'ticket',
        key: 'craft-' + id,
        at: { 'aria-expanded': chosen === id },
      },
    );

  const details = (why: string, cost: HTMLElement, make: () => void, most: number): HTMLElement => {
    const count = h('output', { class: 'count', at: { 'aria-label': t('ui.craft.count') } }, times);
    const step = (by: number) => () => {
      times = Math.max(1, Math.min(most, times + by));
      last = '';
      draw();
    };
    return h(
      'div',
      'ticket-more',
      cost,
      why !== '' && h('p', 'why', sign('warn'), ' ', t(why)),
      h(
        'div',
        'row',
        most > 1 &&
          button('−', step(-1), { kind: 'paper', key: 'craft-less', at: { 'aria-label': t('ui.craft.less') } }),
        most > 1 && count,
        most > 1 &&
          button('+', step(1), { kind: 'paper', key: 'craft-more', at: { 'aria-label': t('ui.craft.more') } }),
        button(t('ui.craft.make'), make, { kind: 'wood', class: 'grow', key: 'craft-make', disabled: why !== '' }),
      ),
    );
  };

  const draw = (): void => {
    const focus = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.key : undefined;
    const inside = list.contains(document.activeElement);
    list.replaceChildren();
    for (const place of PLACES) {
      const some = RECIPES.filter(r => r.at === place);
      if (some.length === 0) continue;
      list.append(h('h3', 'peg cap', t(`ui.craft.at${place}`)));
      for (const r of some) {
        const why = canCraft(sim, r.id, chosen === r.id ? times : 1);
        list.append(ticket(r.id, r.makes, t('item.' + r.makes), r.n, why));
        if (chosen === r.id)
          list.append(
            details(
              why,
              costRow(s, r.cost, times, r.from),
              () => ui.app.send({ type: 'craft', id: r.id, n: times }),
              CRAFT.most,
            ),
          );
      }
    }
    const truck = s.vehicles.find(v => v.kind === 'truck');
    if (truck && inBase(s, truck.x, truck.y)) {
      list.append(h('h3', 'peg cap', t('ui.craft.truck')));
      for (const part of PARTS) {
        const id = 'truck-' + part;
        const why = canUpgradeTruck(sim, part);
        list.append(ticket(id, null, t('ui.truck.' + part), 1, why));
        if (chosen === id)
          list.append(
            details(
              why,
              costRow(s, TRUCK_UPGRADES[part] as Cost),
              () => ui.app.send({ type: 'truckUpgrade', part }),
              1,
            ),
          );
      }
    }
    if (inside && focus) list.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`)?.focus();
  };

  return {
    el: h('div', 'board', h('header', 'side-head', caps('ui.craft.title')), list),
    update() {
      // Reasons change with the place as well as with the stock, so both are part of the comparison.
      const now = stockSign(s) + RECIPES.map(r => canCraft(sim, r.id, r.id === chosen ? times : 1)).join();
      if (now === last) return;
      last = now;
      draw();
    },
  };
}
