import { BAG } from '../../data/items.ts';
import { LIGHTS } from '../../data/player.ts';
import { hasText, t, upper } from '../../i18n/index.ts';
import { isHeavy } from '../../sim/bag.ts';
import { boxSlots } from '../../sim/economy/slots.ts';
import type { Command } from '../../sim/input.ts';
import { containerOf } from '../../sim/loot.ts';
import type { Sim } from '../../sim/sim.ts';
import type { Slots } from '../../sim/state.ts';
import { panel } from '../art/panel.ts';
import { crate, satchel, tag, workbench } from '../art/satchel.ts';
import { button, fill, h, setText } from '../dom.ts';
import { focusOn } from '../focus.ts';
import { percent } from '../format.ts';
import { caps, closeButton, icon, screen, sign } from '../parts/bits.ts';
import { itemCard } from '../parts/card.ts';
import { busyLine } from '../parts/busy.ts';
import { craftBoard, type CraftBoard } from '../parts/craft.ts';
import { dragSlots, SlotGrid, type SlotHost, type SlotRef } from '../parts/slots.ts';
import type { MakeScreen, Screen } from '../types.ts';

type Side = 'craft' | 'box';

function boxTitle(sim: Sim): string {
  const { box } = sim.s.player;
  if (box?.kind === 'chest') return t('build.chest');
  if (box?.kind === 'vehicle') {
    const kind = sim.s.vehicles.find(v => v.id === box.id)?.kind ?? 'truck';
    return t('ui.trunk.' + kind);
  }
  const kind = box?.kind === 'prop' ? containerOf(sim.world, box.id) : null;
  return kind && hasText('box.' + kind) ? t('box.' + kind) : t('ui.box');
}

/** Within this time and this near, CSS pixels, a second tap still belongs to the first one. */
const TWICE = { ms: 320, near: 24 } as const;

/** The bag, and beside it either the work bench or whatever stands open. The world goes on meanwhile. */
export const makeBag: MakeScreen = (ui): Screen => {
  const { sim } = ui.app;
  if (!sim) return { el: screen('bag', t('ui.bag'), 'running') };
  const { s } = sim;
  const { player: p } = s;
  const px = (): number => ui.scale.px;
  const send = (c: Command): void => ui.app.send(c);

  let chosen: SlotRef | null = null;
  let moving = false;
  let hadBox = p.box !== null;
  /** Is the open box one of the cupboards and drawers of the town? */
  let cupboard = p.box?.kind === 'prop';
  let side: Side = hadBox ? 'box' : 'craft';
  let boxSign = '';
  let cardSign = '';
  let cardUp = 0;
  let tap = { x: 0, y: 0, at: -TWICE.ms, twice: false };

  const slotsOf = (at: SlotRef): Slots | null => (at.place === 'bag' ? p.slots : boxSlots(s));
  const stackAt = (at: SlotRef | null) => (at ? (slotsOf(at)?.[at.i] ?? null) : null);

  const host: SlotHost = {
    pick(at) {
      // Whoever has chosen something and touches a free place on the belt has said where it is to go.
      const belt = at.place === 'bag' && at.i < BAG.hot && !stackAt(at);
      if (chosen && (moving || belt)) {
        const from = chosen;
        moving = false;
        if (at.place !== from.place || at.i !== from.i) {
          host.move(from, at);
          // It lies where it was wanted, so its label is done with.
          chosen = null;
        }
      } else {
        const again = chosen?.place === at.place && chosen.i === at.i;
        chosen = again || !stackAt(at) ? null : at;
      }
      cardSign = '';
      update();
      // With keys or a pad the way to its buttons is long, so the focus goes to the first of them, and back with it.
      if (chosen && el.closest('.by-keys')) focusOn(cardBody.querySelector<HTMLElement>('button:not([disabled])'));
    },
    quick(at) {
      const stack = stackAt(at);
      if (!stack) return;
      if (boxSlots(s)) send({ type: 'quickMove', from: at.place, i: at.i });
      else send({ type: 'use', i: at.i });
    },
    move(from, to) {
      send({ type: 'move', from: from.place, i: from.i, to: to.place, j: to.i });
      chosen = to;
      moving = false;
      cardSign = '?';
    },
    throwOut(at) {
      if (at.place === 'bag') send({ type: 'drop', i: at.i });
    },
  };

  // The satchel.
  const kind = p.bag === 'bag28' || p.bag === 'bag36' ? p.bag : 'plain';
  const count = h('span', 'bag-count');
  // The sign fits into the head at every size, the words have a line of their own under the slots.
  const heavy = h(
    'span',
    { class: 'bag-heavy', at: { role: 'img', 'aria-label': t('ui.bag.heavy') } },
    sign('warn'),
  );
  const slow = h('p', { class: 'bag-slow', at: { 'aria-hidden': 'true' } }, t('ui.bag.heavy'));
  const hotKeys = (['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6'] as const).map(a => ui.input.labelOf(a));
  const main = new SlotGrid('bag', BAG.hot, t('ui.bag'), host);
  const hot = new SlotGrid('bag', 0, t('ui.bag.hot'), host, hotKeys);
  hot.el.classList.add('hot');
  const worn = h('div', { class: 'worn', at: { role: 'group', 'aria-label': t('ui.bag.worn') } });
  const bag = panel(
    h(
      'div',
      { class: 'satchel on-dark', data: { tab: 'bag' } },
      h('header', 'bag-head', caps('ui.bag'), count, heavy, h('span', 'grow'), sortButton('bag')),
      h('div', { class: 'bag-main scroll', data: { scroll: '' } }, main.el, slow, worn),
      hot.el,
    ),
    'satchel ' + kind,
    satchel(kind),
    px,
  );

  function sortButton(place: 'bag' | 'box'): HTMLElement {
    return button(t('ui.bag.sort'), () => send({ type: 'sort', place }), { kind: 'wood', key: 'sort-' + place });
  }

  // Beside it: the bench or the open box, and the label of the chosen thing.
  const board: CraftBoard = craftBoard(ui, sim);
  const bench = panel(h('div', 'bench on-paper', board.el), 'bench', workbench, px);
  const boxHead = h('span', 'cap');
  const boxGrid = new SlotGrid('box', 0, t('ui.box'), host);
  const boxKind = p.box?.kind === 'vehicle' ? 'vehicle' : p.box?.kind === 'chest' ? 'chest' : 'prop';
  const box = panel(
    h(
      'div',
      'crate on-dark',
      h('header', 'side-head', boxHead, h('span', 'grow'), sortButton('box')),
      h('div', { class: 'box-main scroll', data: { scroll: '' } }, boxGrid.el),
      h(
        'footer',
        'row wrap',
        button([sign('into'), t('ui.box.takeAll')], () => send({ type: 'takeAll' }), {
          kind: 'wood',
          key: 'take-all',
          class: 'take-all',
        }),
        button([sign('out'), t('ui.box.storeAll')], () => send({ type: 'storeAll' }), {
          kind: 'wood',
          key: 'store-all',
        }),
      ),
    ),
    'crate ' + boxKind,
    crate(boxKind),
    px,
  );
  const cardBody = h('div', { class: 'card-body scroll', data: { scroll: '' }, at: { 'aria-live': 'polite' } });
  const card = panel(
    h('aside', { class: 'itemcard on-paper', at: { 'aria-label': t('ui.card') } }, cardBody),
    'tag',
    tag,
    px,
  );

  // It may come up right under the finger: the second half of a double tap is not meant for its buttons.
  card.addEventListener('click', e => tap.twice && e.stopPropagation(), true);

  const busy = busyLine(ui, sim);
  const tabs = h('div', { class: 'tabs row', at: { role: 'tablist' } });
  const tab = (id: string, label: () => string, on: () => boolean, go: () => void): HTMLButtonElement => {
    const b = button(label(), go, { kind: 'wood', key: 'tab-' + id, at: { role: 'tab', 'aria-selected': on() } });
    tabs.append(b);
    return b;
  };
  let view: 'bag' | 'side' = hadBox ? 'side' : 'bag';
  const el = screen('bag', t('ui.bag'), 'running');
  const show = (v: 'bag' | 'side', what?: Side): void => {
    view = v;
    if (what) side = what;
    chosen = null;
    moving = false;
    cardSign = '';
    drawTabs();
    update();
  };
  const drawTabs = (): void => {
    tabs.replaceChildren();
    tab(
      'bag',
      () => t('ui.bag'),
      () => view === 'bag',
      () => show('bag'),
    ).classList.add('narrow');
    if (hadBox)
      tab(
        'box',
        () => (p.box?.kind === 'chest' ? t('ui.box.chest') : boxTitle(sim)),
        () => side === 'box' && view === 'side',
        () => show('side', 'box'),
      );
    tab(
      'craft',
      () => t('ui.craft.title'),
      () => side === 'craft' && view === 'side',
      () => show('side', 'craft'),
    );
    tabs.classList.toggle('lone', !hadBox);
    el.dataset.view = view;
  };

  const drawWorn = (): void => {
    const patch = (id: 'coat' | 'vest' | 'bag28' | 'bag36' | null, label: string, empty: string): HTMLElement =>
      h(
        'div',
        'patch',
        id ? icon(id) : h('span', 'patch-none'),
        h('span', 'patch-text', h('b', 'dim', label), id ? t('item.' + id) : empty),
      );
    const { light } = p;
    const charge = light.owned ? light.charge / LIGHTS.flashlight.life : 0;
    fill(
      worn,
      patch(p.gear === 'coat' || p.gear === 'vest' ? p.gear : null, t('ui.worn.gear'), t('ui.worn.none')),
      patch(kind === 'plain' ? null : kind, t('ui.worn.bag'), t('ui.worn.plain')),
      h(
        'div',
        'patch',
        icon('gunlight'),
        h(
          'span',
          'patch-text',
          h('b', 'dim', t(light.on && light.dim ? 'ui.worn.lightLow' : 'ui.worn.light')),
          light.owned
            ? h('span', 'fact-bar', h('span', { class: 'bar', css: { '--v': String(charge) } }), percent(charge))
            : t('ui.worn.none'),
        ),
      ),
    );
  };

  /** How far the label may hang down where it lies over the slots: to the chosen one, or what its buttons need. */
  const hang = (slot: HTMLElement | null): void => {
    const acts = cardBody.querySelector<HTMLElement>('.card-acts');
    if (!slot || !acts) return;
    const free = slot.getBoundingClientRect().top - card.getBoundingClientRect().top;
    card.style.setProperty('--free', `${free}px`);
    card.style.setProperty('--least', `${acts.offsetTop + acts.offsetHeight + 39 * px()}px`);
  };

  let wornSign = '';
  let names = (): void => {};
  const update = (): void => {
    const open = boxSlots(s);
    if ((open !== null) !== hadBox) {
      hadBox = open !== null;
      // An empty cupboard shuts by itself, and the page about it with it: on to the next one.
      if (!hadBox && cupboard && !moving) {
        ui.close();
        return;
      }
      side = hadBox ? 'box' : 'craft';
      if (!hadBox && view === 'side') view = 'bag';
      if (chosen?.place === 'box') chosen = null;
      drawTabs();
    }
    cupboard = p.box?.kind === 'prop';
    const size = p.slots.length - BAG.hot;
    if (chosen && !stackAt(chosen) && cardSign !== '?') chosen = null;
    main.update(p.slots, size, chosen, moving);
    hot.update(p.slots, BAG.hot, chosen, moving);
    let used = 0;
    for (let i = BAG.hot; i < p.slots.length; i++) if (p.slots[i]) used++;
    setText(count, `${used}/${size}`);
    const weighs = isHeavy(s);
    if (heavy.hidden === weighs) heavy.hidden = slow.hidden = !weighs;

    const { owned, on, dim, charge } = p.light;
    const wear = [p.gear, p.bag, owned, on && dim, Math.ceil((charge / LIGHTS.flashlight.life) * 40)].join();
    if (wear !== wornSign) {
      wornSign = wear;
      drawWorn();
    }
    if (open) {
      const title = boxTitle(sim);
      if (title !== boxSign) {
        boxSign = title;
        setText(boxHead, upper(title));
      }
      boxGrid.update(open, open.length, chosen, moving);
    }
    box.hidden = side !== 'box' || !open;
    bench.hidden = side !== 'craft';
    if (!bench.hidden) board.update();

    busy.update();

    names();

    const stack = stackAt(chosen);
    el.classList.toggle('has-card', stack !== null);
    if (card.hidden && stack) cardUp = performance.now();
    card.hidden = stack === null;
    card.classList.toggle('moving', moving);
    if (stack && chosen) {
      const now = [
        chosen.place,
        chosen.i,
        JSON.stringify(stack),
        moving,
        p.hot,
        p.torch > 0,
        open !== null,
        used,
      ].join();
      if (now !== cardSign) {
        cardSign = now;
        // When the thing is used up or put away, its label goes, and the focus back to the slot.
        const home = `${chosen.place}-${chosen.i}`;
        card.dataset.home = home;
        fill(
          cardBody,
          ...itemCard(ui, s, chosen, stack, {
            moving,
            carry() {
              moving = !moving;
              cardSign = '';
              update();
              // The next thing to be picked is a place, and the way there starts at the old one.
              if (moving) focusOn(el.querySelector<HTMLElement>(`[data-key="${home}"]`));
            },
          }),
        );
        hang(el.querySelector<HTMLElement>(`[data-key="${home}"]`));
      }
    }
  };

  el.append(
    h('div', 'bag', h('div', 'bag-top row', tabs, h('span', 'grow'), closeButton(ui)), bag, bench, box, card),
    h('p', { class: 'bag-help', at: { 'aria-hidden': 'true' } }, t('ui.bag.help')),
    busy.el,
  );
  const putAway = (): boolean => {
    if (!moving && !chosen) return false;
    moving = false;
    chosen = null;
    cardSign = '';
    update();
    return true;
  };

  names = dragSlots(el, host);
  // On a small screen the label lies over slots: a touch on anything that is no button puts it away.
  el.addEventListener('click', e => (e.target as HTMLElement).closest('button') === null && putAway());
  el.addEventListener(
    'pointerdown',
    ({ clientX: x, clientY: y, timeStamp: at }) => {
      const soon = at - tap.at < TWICE.ms && cardUp > tap.at;
      tap = { x, y, at, twice: soon && Math.hypot(x - tap.x, y - tap.y) < TWICE.near };
    },
    true,
  );
  drawTabs();
  update();
  // Out of a cupboard one wants everything, from a chest something: that is where the focus starts.
  const first = !hadBox
    ? bag.querySelector('.slot')
    : box.querySelector(boxKind === 'prop' ? '.take-all' : '.slot');
  first?.setAttribute('data-first', '');

  return {
    el,
    live: update,
    back: putAway,
    key(e) {
      // A number puts the thing under the focus, or the one the card is about, into that quick slot.
      const now = document.activeElement;
      const at = now instanceof HTMLElement ? now.closest<HTMLElement>('.slot') : null;
      const n = Number(/^Digit([1-6])$/.exec(e.code)?.[1] ?? 0);
      const from: SlotRef | null = at
        ? { place: at.dataset.place as 'bag' | 'box', i: Number(at.dataset.i) }
        : card.contains(now)
          ? chosen
          : null;
      if (!from || n === 0 || e.repeat) return false;
      const stack = stackAt(from);
      if (!stack || (from.place === 'bag' && from.i === n - 1)) return true;
      send({ type: 'move', from: from.place, i: from.i, to: 'bag', j: n - 1 });
      return true;
    },
    closed() {
      if (!p.box) return;
      send({ type: 'closeBox' });
      ui.answered('bag');
    },
  };
};
