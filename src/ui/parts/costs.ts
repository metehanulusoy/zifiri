import { MATERIALS, type Cost, type ItemId } from '../../data/items.ts';
import { t } from '../../i18n/index.ts';
import { owned } from '../../sim/bag.ts';
import type { GameState } from '../../sim/state.ts';
import { h } from '../dom.ts';
import { icon, sign } from './bits.ts';

/**
 * What something costs: a picture, what is there and what is needed. Missing material is marked with a
 * sign as well as with colour.
 */
export function costRow(s: GameState, cost: Cost, times = 1, from?: ItemId): HTMLElement {
  const list: [ItemId, number][] = MATERIALS.filter(m => cost[m]).map(m => [m, cost[m]! * times]);
  if (from) list.unshift([from, times]);
  return h(
    'span',
    'costs',
    ...list.map(([id, need]) => {
      const have = owned(s, id);
      const ok = have >= need;
      return h(
        'span',
        { class: ok ? 'cost' : 'cost short', at: { role: 'img', 'aria-label': costText(id, need, have) } },
        icon(id),
        !ok && sign('cross'),
        h('span', { at: { 'aria-hidden': 'true' } }, `${Math.min(have, 999)}/${need}`),
      );
    }),
  );
}

export function costText(id: ItemId, need: number, have: number): string {
  return t(have >= need ? 'ui.cost.ok' : 'ui.cost.short', { name: '@item.' + id, n: need, have });
}

/** One string that changes whenever something about the material changes, for cheap comparisons. */
export function stockSign(s: GameState): string {
  let out = '';
  for (const m of MATERIALS) out += owned(s, m) + ' ';
  return out;
}
