import { RECIPES, TRUCK_UPGRADES } from '../../data/recipes.ts';
import { t } from '../../i18n/index.ts';
import { ITEM_IDS } from '../../sim/economy/ids.ts';
import type { Sim } from '../../sim/sim.ts';
import { button, fill, h, setAttr } from '../dom.ts';
import { focusStart } from '../focus.ts';
import { icon, sign } from './bits.ts';
import type { Ui } from '../types.ts';

const CELLS = 10;
const PARTS = Object.keys(TRUCK_UPGRADES);

export interface BusyLine {
  el: HTMLElement;
  update(): void;
}

/**
 * What the hands are doing right now and how far they are. An open panel covers the person doing it,
 * and with it the small bar over the head.
 */
export function busyLine(ui: Ui, sim: Sim): BusyLine {
  const { player: p } = sim.s;
  const cells = Array.from({ length: CELLS }, () => h('i'));
  const gauge = h('div', { class: 'gauge', at: { role: 'progressbar', 'aria-label': t('ui.busy') } }, ...cells);
  const text = h('span', { class: 'row', at: { role: 'status' } });
  const stop = button(t('ui.busy.stop'), () => ui.app.send({ type: 'cancel' }), { kind: 'tin', key: 'stop' });
  const el = h('div', 'busy', text, gauge, stop);
  let last = '';
  el.hidden = true;
  return {
    el,
    update() {
      const a = p.mode === 'act' ? p.action : null;
      const made = a?.kind === 'craft' ? RECIPES[a.id] : undefined;
      const used = a?.kind === 'use' ? ITEM_IDS[a.id] : undefined;
      const part = a?.kind === 'truck' ? PARTS[a.id] : undefined;
      const on = a !== null && (made !== undefined || used !== undefined || part !== undefined);
      if (el.hidden === on) {
        // Whoever pressed the button to stop stands on it; the focus must not vanish with it.
        if (!on && el.contains(document.activeElement)) focusStart(el.closest<HTMLElement>('.scr') ?? el);
        el.hidden = !on;
      }
      if (!on) {
        last = '';
        return;
      }
      const sig = `${a.kind} ${a.id} ${a.slot}`;
      if (sig !== last) {
        last = sig;
        if (made)
          fill(
            text,
            icon(made.makes),
            t('ui.busy.craft', { what: '@item.' + made.makes }),
            a.slot > 1 && h('span', 'dim', `×${a.slot}`),
          );
        else if (used) fill(text, icon(used), t('item.' + used));
        else fill(text, sign('truck'), t('ui.busy.craft', { what: '@ui.truck.' + part }));
      }
      const full = Math.min(CELLS, Math.floor((a.t / a.total) * (CELLS + 1)));
      setAttr(gauge, 'aria-valuenow', String(full * 10));
      cells.forEach((c, i) => c.classList.toggle('full', i < full));
    },
  };
}
