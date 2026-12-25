import type { ItemId } from '../../data/items.ts';
import { BUILD, STRUCTURES, type StructureKind } from '../../data/structures.ts';
import { hasText, t } from '../../i18n/index.ts';
import { canPay, inBase } from '../../sim/bag.ts';
import { canDismantle, costOf, isFresh, nextLevel, refundOf } from '../../sim/build.ts';
import { benchLevel, distance2 } from '../../sim/economy/places.ts';
import { canMakeBase } from '../../sim/home.ts';
import type { Sim } from '../../sim/sim.ts';
import type { Structure } from '../../sim/state.ts';
import { blueprint, wheelLines } from '../art/machines.ts';
import { panel, picture } from '../art/panel.ts';
import { button, fill, h, only, type ButtonOptions } from '../dom.ts';
import { percent } from '../format.ts';
import { caps, closeButton, icon, screen, sign } from '../parts/bits.ts';
import { costRow, stockSign } from '../parts/costs.ts';
import { sureButton } from '../parts/sure.ts';
import type { MakeScreen } from '../types.ts';

const GROUPS: readonly { id: string; kinds: readonly StructureKind[] }[] = [
  {
    id: 'guard',
    kinds: ['barricade', 'reinforced', 'steelWall', 'gate', 'electricFence', 'barbed', 'spikes', 'turret'],
  },
  { id: 'light', kinds: ['generator', 'projector', 'torchStand', 'campfire'] },
  { id: 'home', kinds: ['workbench', 'infirmary', 'bed', 'chest', 'radio', 'rainCatcher', 'garden'] },
];
const ALL = GROUPS.flatMap(g => g.kinds);
/** Middle of the slots on the wheel, in interface pixels. */
const RADIUS = 71;
const ITEM = 22;
/** A mouse looks at what it rests on for so many milliseconds. On its way to the button it passes half the wheel. */
const REST_MS = 120;

/** Things that hang on the wires and tools of the base; the simulation refuses them elsewhere. */
const HOME_ONLY: ReadonlySet<StructureKind> = new Set<StructureKind>([
  'projector',
  'generator',
  'turret',
  'electricFence',
  'radio',
  'workbench',
  'infirmary',
  'chest',
]);

/** What speaks against a structure before anybody has picked a place for it. */
function whyNot(sim: Sim, kind: StructureKind): string {
  const { s } = sim;
  const { bench } = STRUCTURES[kind];
  if (HOME_ONLY.has(kind) && !inBase(s, s.player.x, s.player.y)) return 'why.notHome';
  if (benchLevel(s) < bench) return `why.bench${bench}`;
  return canPay(s, costOf(s, kind)) ? '' : 'why.material';
}

/** Own structure within arm's reach, for the line below the plan. */
function besides(sim: Sim): Structure | null {
  let best: Structure | null = null;
  let score = BUILD.reach * BUILD.reach;
  for (const st of sim.s.structures) {
    if (!st) continue;
    const d2 = distance2(sim.s, st);
    if (d2 > score) continue;
    score = d2;
    best = st;
  }
  return best;
}

let lastKind: StructureKind = 'barricade';

/** The plan of the base with everything that can be put up, in a ring around the one being looked at. */
export const makeBuild: MakeScreen = ui => {
  const { sim } = ui.app;
  const el = screen('build', t('ui.build'), 'running');
  if (!sim) return { el };
  const { s } = sim;
  let kind: StructureKind = lastKind;
  let stock = '';

  const middle = h('div', { class: 'wheel-mid', at: { 'aria-hidden': 'true' } });
  const details = h('div', { class: 'plan-text', at: { 'aria-live': 'polite' } });
  const near = h('div', 'plan-near');
  const items = new Map<StructureKind, HTMLButtonElement>();
  let rest = 0;

  const place = (k: StructureKind): void => {
    look(k);
    if (whyNot(sim, k)) {
      details.classList.remove('nudge');
      requestAnimationFrame(() => details.classList.add('nudge'));
      return;
    }
    ui.close();
    ui.app.startPlacing(k);
  };

  const size = RADIUS * 2 + ITEM + 6;
  const wheel = h('div', {
    class: 'wheel',
    at: { role: 'group', 'aria-label': t('ui.build') },
    css: { '--size': String(size) },
  });
  wheel.append(
    picture(
      size,
      size,
      wheelLines(
        GROUPS.map(g => g.kinds.length),
        ALL.length,
        RADIUS,
      ),
      'wheel-lines',
    ),
    middle,
  );
  ALL.forEach((k, i) => {
    const a = (i / ALL.length) * Math.PI * 2;
    let touch = false;
    const b = h(
      'button',
      {
        class: 'wheel-item',
        at: { type: 'button' },
        data: { key: 'b-' + k, ...(k === kind ? { first: '' } : {}) },
        css: {
          '--x': String(Math.round(size / 2 + Math.sin(a) * RADIUS)),
          '--y': String(Math.round(size / 2 - Math.cos(a) * RADIUS)),
        },
        // A finger cannot hover: the first tap shows the price, the second one builds.
        click: () => (touch && k !== kind ? look(k) : place(k)),
      },
      icon(k),
    );
    b.addEventListener('pointerdown', e => (touch = e.pointerType === 'touch'));
    b.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') rest = window.setTimeout(() => look(k), REST_MS);
    });
    b.addEventListener('pointerleave', () => clearTimeout(rest));
    b.addEventListener('focus', () => !touch && look(k));
    items.set(k, b);
    wheel.append(b);
  });

  const look = (k: StructureKind): void => {
    kind = k;
    lastKind = k;
    draw();
  };

  const draw = (): void => {
    for (const [k, b] of items) {
      const why = whyNot(sim, k);
      b.classList.toggle('no', why !== '');
      b.classList.toggle('now', k === kind);
      b.setAttribute('aria-label', why ? `${t('build.' + k)}. ${t(why)}` : t('build.' + k));
    }
    const why = whyNot(sim, kind);
    const def = STRUCTURES[kind];
    const group = GROUPS.find(g => g.kinds.includes(kind))!;
    fill(middle, icon(kind, 3), h('p', 'wheel-name cap', t('build.' + kind)));
    const facts = [t('ui.build.hp', { n: def.hp })];
    if (def.power > 0) facts.push(t('ui.build.takes', { n: def.power }));
    if (def.power < 0) facts.push(t('ui.build.gives', { n: -def.power }));
    if (def.indoor !== 'any') facts.push(t('ui.build.' + def.indoor));
    fill(
      details,
      h('p', 'plan-group', t('ui.group.' + group.id)),
      h('h3', 't1', t('build.' + kind)),
      hasText(`build.${kind}.d`) && h('p', {}, t(`build.${kind}.d`)),
      h('p', 'plan-facts', facts.join(', ')),
      h(
        'div',
        'plan-pay',
        costRow(s, costOf(s, kind)),
        why ? h('p', 'why', sign('warn'), ' ', t(why)) : h('p', 'plan-ok', sign('check'), ' ', t('ui.build.ready')),
      ),
      button(t('ui.build.place'), () => place(kind), {
        kind: 'wood',
        class: 'plan-go',
        key: 'place',
        disabled: why !== '',
      }),
    );
    drawNear();
  };

  /**
   * What comes back stands on the button itself: a line below it would be the first to slip under the rim. It asks
   * once more, because a wrong touch would cost the only generator. What was put up a moment ago comes back whole.
   */
  const takeDown = (st: Structure): HTMLButtonElement => {
    const back = Object.entries(refundOf(s, st)).filter(([, n]) => n) as [ItemId, number][];
    const list = back.map(([id, n]) => `${n} ${t('item.' + id)}`).join(', ');
    const label = [
      sign('wrench'),
      t('ui.build.down'),
      ...back.map(([id, n]) => h('span', 'cost', ` +${n}`, icon(id))),
    ];
    const run = (): void => {
      ui.app.send({ type: 'dismantle', id: st.id });
      ui.close();
    };
    const o: ButtonOptions = {
      kind: 'tin',
      key: 'down',
      at: { 'aria-label': `${t('ui.build.down')}. ${t('ui.build.back', { list })}` },
    };
    if (isFresh(s, st)) return button(label, run, o);
    return sureButton(ui, label, { text: t('ui.build.sure'), yes: [sign('wrench'), t('ui.build.down')], run }, o);
  };

  /** Improving and taking down, for whatever stands next to the player. */
  const drawNear = (): void => {
    const st = besides(sim);
    only(near, st !== null);
    if (!st) return;
    const next = nextLevel(s, st);
    const stay = canDismantle(s, st);
    const pay = next !== null && canPay(s, next.cost);
    const moveWhy = st.kind === 'bed' ? canMakeBase(s, st) : '';
    fill(
      near,
      h(
        'p',
        'plan-near-name',
        icon(st.kind),
        h(
          'span',
          {},
          h('span', 'dim', t('ui.build.beside') + ' '),
          t('build.' + st.kind),
          st.kind === 'workbench' ? ` ${t('ui.level', { n: st.level })}` : '',
          ` ${percent(st.hp / STRUCTURES[st.kind].hp)}`,
        ),
      ),
      next &&
        button(
          [
            next.kind === st.kind
              ? t('ui.build.level', { n: next.level })
              : t('ui.build.better', { what: '@build.' + next.kind }),
          ],
          () => {
            ui.app.send({ type: 'upgrade', id: st.id });
            ui.close();
          },
          { kind: 'wood', key: 'better', disabled: !pay },
        ),
      next && costRow(s, next.cost),
      st.kind === 'bed' &&
        button(
          [sign('home'), moveWhy ? t(moveWhy) : t('ui.build.home')],
          () => {
            ui.app.send({ type: 'makeBase', id: st.id });
            ui.close();
          },
          { kind: 'tin', key: 'home', disabled: moveWhy !== '' },
        ),
      stay
        ? button([sign('wrench'), t(stay)], () => undefined, { kind: 'tin', key: 'down', disabled: true })
        : takeDown(st),
    );
  };

  el.append(
    panel(
      h(
        'div',
        'plan on-dark on-blue',
        h('header', 'head-row', h('h2', 'cap', caps('ui.build')), h('span', 'grow'), closeButton(ui)),
        wheel,
        h('div', { class: 'plan-side scroll', data: { scroll: '' } }, details, near),
      ),
      'blueprint',
      blueprint,
      () => ui.scale.px,
    ),
  );
  draw();

  const step = (by: number): boolean => {
    const at = document.activeElement;
    const i = ALL.findIndex(k => items.get(k) === at);
    if (i < 0) return false;
    items.get(ALL[(i + by + ALL.length) % ALL.length])!.focus();
    return true;
  };
  return {
    el,
    live() {
      const now = stockSign(s) + benchLevel(s) + (besides(sim)?.id ?? -1) + inBase(s, s.player.x, s.player.y);
      if (now === stock) return;
      stock = now;
      draw();
    },
    key(e) {
      if (e.code === 'ArrowRight' || e.code === 'ArrowDown') return step(1);
      if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') return step(-1);
      return false;
    },
  };
};
