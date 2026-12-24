import { ITEMS } from '../../data/items.ts';
import { hasText, t } from '../../i18n/index.ts';
import { tradeOffers, worth } from '../../sim/happenings/trader.ts';
import type { Stack } from '../../sim/state.ts';
import { Paint } from '../art/paint.ts';
import { panel } from '../art/panel.ts';
import { scales, SCALES_H, SCALES_W, spread } from '../art/stall.ts';
import { button, fill, h, setAttr } from '../dom.ts';
import { num } from '../format.ts';
import { closeButton, icon, screen, sign } from '../parts/bits.ts';
import { photo } from '../parts/people.ts';
import { describe } from '../parts/slots.ts';
import type { MakeScreen } from '../types.ts';

const nameOf = (s: Stack): string => (ITEMS[s.id].stack > 1 ? `${s.n} ${t('item.' + s.id)}` : t('item.' + s.id));

/** The peddler's cloth: his goods on the left, mine on the right, and brass scales that say when it is fair. */
export const makeTrade: MakeScreen = ui => {
  const { sim } = ui.app;
  const el = screen('trade', t('event.trader'), 'running');
  if (!sim) return { el };
  const { s } = sim;
  const { player: p } = s;
  const give = new Set<number>();
  const take = new Set<number>();
  let last = '';
  let tilt = 0;
  let shown = NaN;

  const wares = h('div', { class: 'wares', at: { role: 'group', 'aria-label': t('ui.trade.his') } });
  const mine = h('div', { class: 'mine', at: { role: 'group', 'aria-label': t('ui.trade.mine') } });
  const beam = h('canvas', { class: 'pic scales', at: { 'aria-hidden': 'true' } });
  beam.style.setProperty('--w', String(SCALES_W));
  beam.style.setProperty('--h', String(SCALES_H));
  const sums = h('p', { class: 'stall-sum', at: { role: 'status' } });
  const deal = button(
    t('ui.trade.deal'),
    () => {
      ui.app.send({ type: 'trade', give: [...give], take: [...take] });
      give.clear();
      take.clear();
      update();
    },
    { kind: 'wood', key: 'deal', class: 'stall-deal' },
  );

  const total = (): { have: number; need: number } => {
    let have = 0;
    let need = 0;
    const offers = tradeOffers(s);
    for (const i of give) have += p.slots[i] ? worth(p.slots[i]) : 0;
    for (const k of take) need += offers[k]?.price ?? 0;
    return { have, need };
  };

  const paint = (at: number): void => {
    if (at === shown) return;
    shown = at;
    const { have, need } = total();
    const out = new Paint(SCALES_W, SCALES_H);
    scales(out, at, need, have);
    out.show(beam);
  };

  /** Everything that follows from what is laid down on both sides. */
  const weigh = (): void => {
    const { have, need } = total();
    tilt = have === need ? 0 : Math.max(-1, Math.min(1, (have - need) / Math.max(have, need, 12)));
    shown = NaN;
    if (ui.calm) paint(tilt);
    const ok = take.size > 0 && have >= need;
    deal.disabled = !ok;
    fill(
      sums,
      h('span', 'stall-n', t('ui.trade.need', { n: num(need, 1) })),
      h('span', 'stall-n', t('ui.trade.have', { n: num(have, 1) })),
      h(
        'span',
        'stall-word',
        take.size === 0
          ? t('ui.trade.pick')
          : ok
            ? h('span', {}, sign('check'), ' ', t(have > need * 1.4 ? 'ui.trade.much' : 'ui.trade.fair'))
            : h('span', {}, sign('cross'), ' ', t('ui.trade.short', { n: num(need - have, 1) })),
      ),
    );
  };

  const flip = (set: Set<number>, i: number, b: HTMLElement): void => {
    if (!set.delete(i)) set.add(i);
    setAttr(b, 'aria-pressed', set.has(i) ? 'true' : 'false');
    weigh();
  };

  const update = (): void => {
    const offers = tradeOffers(s);
    const focus = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.key : undefined;
    for (const i of [...give]) if (!p.slots[i]) give.delete(i);
    for (const k of [...take]) if (!offers[k]) take.delete(k);
    fill(
      wares,
      ...offers.map((o, k) => {
        if (!o) return h('p', 'ware gone dim', t('ui.trade.sold'));
        const b = h(
          'button',
          {
            class: 'ware',
            at: { type: 'button', 'aria-pressed': take.has(k) ? 'true' : 'false' },
            data: { key: 'ware-' + k, ...(k === 0 ? { first: '' } : {}) },
            click: () => flip(take, k, b),
          },
          icon(o.stack.id),
          h('span', 'grow', nameOf(o.stack)),
          h(
            'span',
            { class: 'ware-price cap', at: { 'aria-label': t('ui.trade.worth', { n: num(o.price, 1) }) } },
            num(o.price, 1),
          ),
        );
        if (hasText(`item.${o.stack.id}.d`)) b.title = t(`item.${o.stack.id}.d`);
        return b;
      }),
    );
    const goods = p.slots.flatMap((stack, i) => (stack && worth(stack) > 0 ? [{ stack, i }] : []));
    fill(
      mine,
      ...goods.map(({ stack, i }) => {
        const v = num(worth(stack), 1);
        const b = h(
          'button',
          {
            class: 'slot mine-slot',
            at: {
              type: 'button',
              'aria-pressed': give.has(i) ? 'true' : 'false',
              'aria-label': `${describe(stack)}, ${t('ui.trade.worth', { n: v })}`,
              title: nameOf(stack),
            },
            data: { key: 'mine-' + i },
            click: () => flip(give, i, b),
          },
          icon(stack.id),
          ITEMS[stack.id].stack > 1 && h('span', 'slot-n', stack.n),
          h('span', 'mine-v cap', v),
        );
        return b;
      }),
      goods.length === 0 && h('p', 'dim', t('ui.trade.none')),
    );
    if (focus) el.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`)?.focus();
    weigh();
  };

  const live = (): void => {
    // He packs up when his time is over or when the player walks away.
    if (p.box?.kind !== 'trade') {
      ui.close();
      return;
    }
    const now = [
      ...tradeOffers(s).map(o => (o ? o.stack.id : '-')),
      ...p.slots.map(q => (q ? q.id + q.n : '')),
    ].join();
    if (now === last) return;
    last = now;
    update();
  };

  el.append(
    panel(
      h(
        'div',
        'stall on-paper',
        h(
          'header',
          'head-row stall-head',
          photo(-1),
          h('div', 'grow', h('h2', 't1', t('event.trader')), h('p', 'dim', t('ui.trade.d'))),
          closeButton(ui),
        ),
        h('div', { class: 'stall-goods scroll', data: { scroll: '' } }, h('h3', 'cap', t('ui.trade.his')), wares),
        h('div', 'stall-mid', beam, sums, deal),
        h('div', { class: 'stall-mine scroll', data: { scroll: '' } }, h('h3', 'cap', t('ui.trade.mine')), mine),
      ),
      'spread',
      spread,
      () => ui.scale.px,
    ),
  );
  live();
  paint(tilt);
  let now = tilt;
  return {
    el,
    live,
    frame(dt) {
      if (now === tilt && shown === tilt) return;
      const d = tilt - now;
      // In small steps, so that the beam swings the way everything else here moves.
      now = Math.abs(d) < 0.04 ? tilt : now + d * Math.min(1, dt * 9);
      paint(now === tilt ? tilt : Math.round(now * 24) / 24);
    },
    closed() {
      if (p.box?.kind !== 'trade') return;
      ui.app.send({ type: 'closeBox' });
      ui.answered('trade');
    },
  };
};
