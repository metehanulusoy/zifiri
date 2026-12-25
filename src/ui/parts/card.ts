import { BAG, ITEMS, type ItemId } from '../../data/items.ts';
import { HANDS } from '../../data/loot.ts';
import { AIM, WEAPONS, type WeaponId } from '../../data/weapons.ts';
import { hasText, t } from '../../i18n/index.ts';
import { canPay } from '../../sim/bag.ts';
import { gunDef } from '../../sim/economy/ids.ts';
import { benchLevel } from '../../sim/economy/places.ts';
import { fits } from '../../sim/economy/smith.ts';
import type { Command } from '../../sim/input.ts';
import type { GameState, Stack } from '../../sim/state.ts';
import { TILE } from '../../world/grid.ts';
import { button, h } from '../dom.ts';
import { num, percent } from '../format.ts';
import type { Ui } from '../types.ts';
import { icon } from './bits.ts';
import type { SlotRef } from './slots.ts';

export interface CardHost {
  /** Lets the person pick a target slot next. */
  carry(): void;
  moving: boolean;
}

/** Word on the main button for each kind of thing; things without one cannot be used from the bag. */
function verb(s: GameState, stack: Stack): string | null {
  const { id } = stack;
  const { group } = ITEMS[id];
  if (id === 'water' || id === 'tea') return 'ui.do.drink';
  if (id === 'flashcell') return 'ui.do.insert';
  if (id === 'clock') return 'ui.do.wind';
  if (id === 'torch') return s.player.torch > 0 ? 'ui.do.putOut' : 'ui.do.light';
  if (id === 'candle' || id === 'flare') return 'ui.do.light';
  if (id === 'book') return 'ui.do.read';
  if (id === 'bag28' || id === 'bag36') return 'ui.do.carryOn';
  if (group === 'food') return 'ui.do.eat';
  if (group === 'medical') return 'ui.do.use';
  if (group === 'weapon' || group === 'thrown') return 'ui.do.hold';
  if (group === 'gear') return 'ui.do.wear';
  return null;
}

function meter(label: string, share: number, text: string): HTMLElement {
  return h(
    'div',
    'fact',
    h('dt', {}, label),
    h('dd', 'fact-bar', h('span', { class: 'bar', css: { '--v': String(share) } }), text),
  );
}

const fact = (label: string, value: string): HTMLElement =>
  h('div', 'fact', h('dt', {}, label), h('dd', {}, value));

function facts(stack: Stack): HTMLElement {
  const dl = h('dl', 'facts');
  const { id } = stack;
  if (stack.q !== undefined) dl.append(meter(t('ui.fact.state'), stack.q, percent(stack.q)));
  if (ITEMS[id].group === 'weapon') {
    const w = WEAPONS[id as WeaponId];
    dl.append(
      fact(t('ui.fact.damage'), w.type === 'gun' && w.pellets > 1 ? `${w.pellets} × ${w.damage}` : num(w.damage)),
    );
    const quiet = stack.mods?.includes('silencer') ? AIM.silencer : 1;
    dl.append(fact(t('ui.fact.noise'), `${num(Math.round((w.noise * quiet) / TILE))} m`));
  }
  const gun = gunDef(id);
  if (gun) {
    const most = Math.floor(gun.mag * (stack.mods?.includes('bigmag') ? AIM.bigMag : 1));
    dl.append(fact(t('ui.fact.loaded'), `${stack.mag ?? 0}/${most}`));
    dl.append(fact(t('ui.fact.ammo'), t('item.' + gun.ammo)));
  }
  return dl;
}

/** First free slot of the bag, quick slots left out. */
function freeSlot(s: GameState): number {
  return s.player.slots.findIndex((q, i) => i >= BAG.hot && !q);
}

/** The label that hangs on the chosen thing: what it is, how it is, and everything one can do with it. */
export function itemCard(ui: Ui, s: GameState, at: SlotRef, stack: Stack, host: CardHost): HTMLElement[] {
  const send = (cmd: Command): void => ui.app.send(cmd);
  const { id } = stack;
  const name = t('item.' + id);
  const desc = hasText(`item.${id}.d`) ? h('p', 'card-text', t(`item.${id}.d`)) : null;
  const acts = h('div', 'card-acts');
  const act = (key: string, args: Record<string, string | number>, run: () => void, more = {}): void => {
    acts.append(button(t(key, args), run, { kind: 'paper', key: `act ${key} ${JSON.stringify(args)}`, ...more }));
  };
  const box = s.player.box !== null && s.player.box.kind !== 'trade';
  const ref = { from: at.place, i: at.i } as const;

  if (at.place === 'box') act('ui.do.take', {}, () => send({ type: 'quickMove', ...ref }), { kind: 'wood' });
  else {
    const v = verb(s, stack);
    const inHand = ITEMS[id].group === 'weapon' && at.i === s.player.hot;
    if (v && !inHand) act(v, {}, () => send({ type: 'use', i: at.i }), { kind: 'wood' });
    if (box) act('ui.do.store', {}, () => send({ type: 'quickMove', ...ref }));
    if (ITEMS[id].group === 'mod')
      s.player.slots.forEach((gun, i) => {
        if (gun && fits(gun.id, id) && !gun.mods?.includes(id))
          act('ui.do.fit', { name: '@item.' + gun.id }, () => send({ type: 'fit', i, mod: at.i }), {
            kind: 'wood',
          });
      });
    stack.mods?.forEach((mod: ItemId, k) =>
      act('ui.do.unfit', { name: '@item.' + mod }, () => send({ type: 'fit', i: at.i, mod: -k - 1 })),
    );
    if (stack.q !== undefined && stack.q <= HANDS.serviceBelow) {
      const why =
        benchLevel(s) === 0 ? 'ui.why.bench1' : canPay(s, { metal: AIM.serviceMetal }) ? '' : 'ui.why.metal';
      act(
        why ? 'ui.do.serviceNo' : 'ui.do.service',
        why ? { why: '@' + why } : { n: AIM.serviceMetal },
        () => send({ type: 'service', i: at.i }),
        { disabled: why !== '' },
      );
    }
    const free = freeSlot(s);
    if (stack.n > 1 && free >= 0) {
      const n = Math.floor(stack.n / 2);
      act('ui.do.split', { n }, () => send({ type: 'move', from: 'bag', i: at.i, to: 'bag', j: free, n }));
    }
  }
  act(host.moving ? 'ui.do.moving' : 'ui.do.move', {}, () => host.carry(), {
    at: { 'aria-pressed': host.moving },
  });
  if (at.place === 'bag') act('ui.do.drop', {}, () => send({ type: 'drop', i: at.i }));

  return [
    h('div', 'card-head', icon(id, 2), h('h3', 'card-name', name), stack.n > 1 && h('p', 'dim', `×${stack.n}`)),
    ...(desc ? [desc] : []),
    facts(stack),
    acts,
  ];
}
