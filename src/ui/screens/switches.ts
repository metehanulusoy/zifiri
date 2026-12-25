import { angleDiff, TAU } from '../../core/dmath.ts';
import type { Cost } from '../../data/items.ts';
import { BUILD, STRUCTURES } from '../../data/structures.ts';
import { t } from '../../i18n/index.ts';
import { canPay, owned } from '../../sim/bag.ts';
import { canSwitch, LINE_ON, streetSwitch } from '../../sim/economy/devices.ts';
import { isHome } from '../../sim/economy/places.ts';
import type { Command } from '../../sim/input.ts';
import { powerReport } from '../../sim/power.ts';
import { litAround } from '../../sim/sight.ts';
import type { Sim } from '../../sim/sim.ts';
import type { GameState, Structure } from '../../sim/state.ts';
import { clockIn } from '../../sim/time.ts';
import { nextWave } from '../../sim/waves.ts';
import { eye, fuseBox, porcelain } from '../art/machines.ts';
import { panel, picture } from '../art/panel.ts';
import { button, fill, h, only, setText } from '../dom.ts';
import { num } from '../format.ts';
import { caps, closeButton, icon, screen, sign } from '../parts/bits.ts';
import { costRow } from '../parts/costs.ts';
import type { MakeScreen } from '../types.ts';

const KINDS = ['generator', 'projector', 'electricFence', 'turret', 'radio'] as const;
/** How far one press turns a floodlight. */
const TURN = TAU / 18;

/** A floodlight that looks no further aside than this shines on whoever comes from there. */
const FACES = TAU / 9;

/** True when the next wave comes from where a floodlight shines. */
function meets(s: GameState, st: Structure): boolean {
  if (st.kind !== 'projector') return false;
  return nextWave(s)?.ways.some(way => Math.abs(angleDiff(st.angle, way)) < FACES) ?? false;
}

/** A turret shoots at nobody in the dark, and nobody would find out why: by how much of its ground lies in the light. */
const SIGHT = ['ui.power.blind', 'ui.power.partly', 'ui.power.runs'] as const;

/** What the line below a switch says: the words carry it, the little lamp only repeats them. */
function stateOf(sim: Sim, st: Structure): { key: string; lit: boolean } {
  if (!st.on) return { key: 'ui.power.off', lit: false };
  if (st.kind === 'generator') {
    if (sim.s.base.fuse) return { key: 'ui.power.blown', lit: false };
    return st.fuel > 0
      ? { key: st.powered ? 'ui.power.runs' : 'ui.power.ready', lit: true }
      : { key: 'ui.power.dry', lit: false };
  }
  if (!st.powered) return { key: 'ui.power.short', lit: false };
  if (st.kind !== 'turret') return { key: 'ui.power.runs', lit: true };
  if (st.fuel < 1) return { key: 'ui.power.nailsOut', lit: false };
  const sees = litAround(sim, st);
  return { key: SIGHT[sees], lit: sees > 0 };
}

/** The enamel fuse box beside the generator: a porcelain knob for everything that hangs on the wire. */
export const makeSwitches: MakeScreen = ui => {
  const { sim } = ui.app;
  const el = screen('switches', t('ui.power'), 'running');
  if (!sim) return { el };
  const { s } = sim;
  const send = (cmd: Command): void => ui.app.send(cmd);
  const list = h('div', 'knobs');
  const order = h('ol', 'order');
  const news = h('p', { class: 'fuse-note', at: { role: 'status' } });
  const used = h('span', 'gauge-text');
  const cells = Array.from({ length: 10 }, () => h('i'));
  const bar = h('div', { class: 'gauge', at: { 'aria-hidden': 'true' } }, ...cells);
  const fuel = h('p', 'gauge-text');
  let last = '';

  const report = (): void => {
    const r = powerReport(s);
    setText(used, t('ui.power.load', { n: num(r.load), max: num(r.supply) }));
    const full = Math.ceil(Math.min(1, r.supply > 0 ? r.load / r.supply : 0) * cells.length);
    cells.forEach((c, i) => c.classList.toggle('full', i < full));
    bar.classList.toggle('over', r.load > r.supply);
    // Minutes would be those of the player. What counts is the clock of the town.
    const clock = clockIn(s, r.seconds);
    const text = r.seconds < 60 ? 'ui.power.fuelShort' : clock ? 'ui.power.fuel' : 'ui.power.fuelLong';
    setText(fuel, r.supply === 0 ? t('ui.power.noEngine') : t(text, { n: num(r.fuel, 1), clock }));
  };

  const knob = (key: string, name: string, on: boolean, dead: boolean, press: () => void): HTMLButtonElement =>
    h(
      'button',
      {
        class: 'knob',
        at: {
          type: 'button',
          role: 'switch',
          'aria-checked': on ? 'true' : 'false',
          'aria-label': name,
          disabled: dead,
        },
        data: { key },
        click: press,
      },
      picture(23, 23, porcelain(on, dead)),
      h('span', { class: 'knob-word cap', at: { 'aria-hidden': 'true' } }, caps(on ? 'ui.on' : 'ui.off')),
    );

  const row = (st: Structure, n: number, many: boolean, reach: boolean): HTMLElement => {
    const name = many ? `${t('build.' + st.kind)} ${n}` : t('build.' + st.kind);
    const { key, lit } = stateOf(sim, st);
    const comes = meets(s, st);
    const need = STRUCTURES[st.kind].power;
    const more: (HTMLElement | null)[] = [];
    if (st.kind === 'projector') {
      const turn = ([by, k]: readonly [number, 'left' | 'right']): HTMLElement =>
        button(sign(k), () => send({ type: 'aimAt', id: st.id, angle: st.angle + by }), {
          kind: 'tin',
          class: 'x',
          key: `turn-${k}-${st.id}`,
          disabled: !reach,
          at: { 'aria-label': `${name}, ${t('ui.power.turn.' + k)}` },
        });
      more.push(h('span', 'fuse-aim', turn([-TURN, 'left']), turn([TURN, 'right'])));
    }
    if (st.kind === 'generator') {
      const room = Math.floor(BUILD.generatorTank - st.fuel + 1e-6);
      const cans = Math.min(room, owned(s, 'fuel'));
      const pour = t(cans > 0 ? 'ui.power.pour' : room > 0 ? 'ui.power.noCan' : 'ui.power.full', { n: cans });
      more.push(
        button([icon('fuel'), pour], () => send({ type: 'fuel', id: st.id, n: cans }), {
          kind: 'tin',
          key: 'pour-' + st.id,
          disabled: cans < 1,
        }),
      );
    }
    const extra =
      st.kind === 'turret'
        ? t('ui.power.nails', { n: Math.floor(st.fuel) })
        : st.kind === 'generator'
          ? t('ui.power.cans', { n: num(st.fuel, 1), max: BUILD.generatorTank })
          : t('ui.power.need', { n: need });
    return h(
      'div',
      { class: comes ? 'fuse-row comes' : 'fuse-row', at: { role: 'group', 'aria-label': name } },
      knob('knob-' + st.id, name, st.on, !reach, () => send({ type: 'toggle', id: st.id })),
      icon(st.kind),
      h(
        'div',
        'grow',
        h('p', 'cap', name),
        h('p', 'fuse-state', picture(12, 12, eye('led', lit)), t(key)),
        comes ? h('p', 'fuse-warn', sign('warn'), t('ui.power.comes')) : h('p', 'dim', extra),
      ),
      ...more,
    );
  };

  const street = (reach: boolean): HTMLElement => {
    const now = streetSwitch(s);
    const name = t('ui.power.street');
    if (now === 0)
      return h(
        'div',
        'fuse-row',
        h(
          'div',
          'grow',
          h('p', 'cap', name),
          h('p', 'dim', t('ui.power.street.d')),
          costRow(s, BUILD.streetCost as Cost),
        ),
        button([sign('plug'), t('ui.power.wire')], () => send({ type: 'streetLine' }), {
          kind: 'tin',
          key: 'wire',
          disabled: !canPay(s, BUILD.streetCost as Cost),
        }),
      );
    const on = now === LINE_ON;
    return h(
      'div',
      'fuse-row',
      knob('knob-street', name, on, !reach, () => send({ type: 'toggle', id: -1 })),
      sign('bulb'),
      h(
        'div',
        'grow',
        h('p', 'cap', name),
        h(
          'p',
          'fuse-state',
          picture(12, 12, eye('led', s.base.street)),
          t(!on ? 'ui.power.off' : s.base.street ? 'ui.power.runs' : 'ui.power.short'),
        ),
        h('p', 'dim', t('ui.power.need', { n: BUILD.streetPower })),
      ),
    );
  };

  const move = (i: number, by: number): void => {
    const next = [...s.base.order];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    send({ type: 'priority', order: next });
  };

  const draw = (): void => {
    const reach = canSwitch(s, null);
    const mine = KINDS.map(k => s.structures.filter((st): st is Structure => st?.kind === k && isHome(s, st)));
    fill(list, ...mine.flatMap(some => some.map((st, i) => row(st, i + 1, some.length > 1, reach))), street(reach));
    fill(
      order,
      ...s.base.order.map((k, i) => {
        const name = k === 'street' ? t('ui.power.street') : t('build.' + k);
        const arrow = (by: 1 | -1, key: string): HTMLElement =>
          button(sign(by < 0 ? 'up' : 'down'), () => move(i, by), {
            kind: 'tin',
            class: 'x',
            key: `${key}-${k}`,
            disabled: i + by < 0 || i + by >= s.base.order.length,
            at: { 'aria-label': `${name}, ${t('ui.power.' + key)}` },
          });
        return h(
          'li',
          'order-row',
          h('span', 'order-n cap', i + 1),
          h('span', 'grow', name),
          arrow(-1, 'up'),
          arrow(1, 'down'),
        );
      }),
    );
    if (s.base.fuse) fill(news, sign('warn'), ' ', t('ui.power.fuse'));
    else if (mine[0].length === 0) fill(news, sign('warn'), ' ', t('ui.power.none'));
    else if (!reach) fill(news, sign('warn'), ' ', t('why.switchFar'));
    else fill(news);
    only(news, news.childNodes.length > 0);
  };

  const live = (): void => {
    report();
    const now = [
      canSwitch(s, null),
      s.base.fuse,
      s.base.street,
      streetSwitch(s),
      s.base.order.join(),
      owned(s, 'fuel'),
      ...s.structures.map(st =>
        st ? `${st.kind}${st.on}${st.powered}${Math.floor(st.fuel * 2)}${meets(s, st)}${stateOf(sim, st).key}` : '',
      ),
    ].join();
    if (now === last) return;
    last = now;
    draw();
  };

  el.append(
    panel(
      h(
        'div',
        'fusebox on-paper',
        h('header', 'head-row', h('h2', 't1', caps('ui.power')), h('span', 'grow'), closeButton(ui)),
        h('div', 'gauge-row', used, bar, fuel),
        news,
        h(
          'div',
          { class: 'fuse-body scroll', data: { scroll: '' } },
          list,
          h('div', 'order-box', h('h3', 'cap', t('ui.power.order')), h('p', 'dim', t('ui.power.order.d')), order),
        ),
      ),
      'fusebox',
      fuseBox,
      () => ui.scale.px,
    ),
  );
  live();
  list.querySelector('button')?.setAttribute('data-first', '');
  return { el, live };
};
