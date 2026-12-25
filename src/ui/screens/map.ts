import { GAME } from '../../data/game.ts';
import { HEAT } from '../../data/player.ts';
import { REGION_KEYS, REGIONS } from '../../data/regions.ts';
import { getLang, t, upper } from '../../i18n/index.ts';
import { jobsOf } from '../../sim/happenings/board.ts';
import { regionAt } from '../../sim/population.ts';
import { questView } from '../../sim/quest/view.ts';
import type { Sim } from '../../sim/sim.ts';
import { TILE } from '../../world/grid.ts';
import { arrow, heatCell, pin, placeName, stampIcon } from '../art/mapmarks.ts';
import { Paint } from '../art/paint.ts';
import { panel } from '../art/panel.ts';
import { townSheet } from '../art/papers.ts';
import { drawTown, mapSize, MARGIN } from '../art/townmap.ts';
import { button, fill, h, only, setAttr } from '../dom.ts';
import { explored } from '../explored.ts';
import { percent } from '../format.ts';
import type { IconId } from '../icons/index.ts';
import { closeButton, icon, screen, sign } from '../parts/bits.ts';
import type { MakeScreen } from '../types.ts';

/** From here on a warm cell gets the tight hatch and the second flame. */
const HOT = 75;
/** Happenings with a place of their own, shown from the warning until they are over. */
const NEWS = new Set(['aid', 'call', 'fire', 'stranger', 'trader']);

/** The drawn town is kept: opening the map again must not cost anything. */
let kept: { sign: string; paint: Paint } | null = null;

function town(sim: Sim, z: number): Paint {
  const sign = `${sim.world.seed} ${sim.world.buildings.length} ${explored.version} ${z}`;
  if (kept?.sign !== sign) kept = { sign, paint: drawTown(sim.world, explored.cells, z) };
  return kept.paint;
}

interface Mark {
  sign: IconId;
  text: string;
  x: number;
  y: number;
}

/** Everything that is marked with a picture: the goal, my own things, then what the day brought. */
function marksOf(sim: Sim): Mark[] {
  const { s } = sim;
  const out: Mark[] = [];
  const goal = questView(sim);
  if (!Number.isNaN(goal.x)) out.push({ sign: 'star', text: t(goal.key), x: goal.x, y: goal.y });
  out.push({ sign: 'home', text: t('ui.map.base'), x: s.base.x, y: s.base.y });
  for (const v of s.vehicles)
    if (explored.has(v.x, v.y)) out.push({ sign: v.kind, text: t('ui.map.' + v.kind), x: v.x, y: v.y });
  for (const r of s.relics)
    if (s.zombies.alive[r.zombie])
      out.push({
        sign: 'sack',
        text: t('ui.map.relic', { n: r.day }),
        x: s.zombies.x[r.zombie],
        y: s.zombies.y[r.zombie],
      });
  for (const p of s.people)
    if (p.state === 'waiting' && s.story.flags[`p${p.id}.heard`])
      out.push({ sign: 'person', text: t('ui.map.person'), x: p.x, y: p.y });
  for (const e of s.story.events)
    if (NEWS.has(e.kind) && (e.state === 1 || e.state === 2) && (e.x !== 0 || e.y !== 0))
      out.push({ sign: 'bang', text: t('event.' + e.kind), x: e.x, y: e.y });
  return out;
}

function placeAt(sim: Sim, x: number, y: number): string {
  const key = regionAt(sim, x, y);
  return key ? t('region.' + key) : t('ui.map.open');
}

/** The folded town plan: printed streets, and in colour whatever the player has seen with their own eyes. */
export const makeMap: MakeScreen = ui => {
  const { sim } = ui.app;
  const el = screen('map', t('ui.map'), 'running');
  if (!sim) return { el };
  const { s } = sim;
  const { player: p } = s;
  let z = 1;
  let drawn = '';

  const canvas = h('canvas', { class: 'town', at: { role: 'img' } });
  const view = h('div', { class: 'map-view', at: { tabindex: 0 }, data: { pan: '', key: 'view' } }, canvas);
  const here = h('p', { class: 'map-here', at: { role: 'status' } });
  const jobs = h('section', 'map-part');
  const legend = h('section', 'map-part');
  const places = h('section', 'map-part');

  const draw = (): void => {
    const base = town(sim, z);
    const out = new Paint(base.w, base.h);
    out.px.set(base.px);
    const at = (v: number): number => Math.round(MARGIN + (v / TILE) * z);
    for (let c = 0; c < s.heat.length; c++) {
      const v = s.heat[c];
      if (v >= HEAT.calls) heatCell(out, c % HEAT.cells, Math.floor(c / HEAT.cells), v >= HOT, z);
    }
    const names = REGION_KEYS.map(k => placeName(out, k, t('region.' + k), REGIONS[k].danger, z));
    // Whatever stands first in the list lies on top.
    for (const m of marksOf(sim).reverse()) {
      // The goal must not hide below the arrow of somebody who stands right there.
      const under = m.sign === 'star' && Math.abs(at(m.x) - at(p.x)) < 11 && Math.abs(at(m.y) - at(p.y)) < 11;
      stampIcon(out, m.sign, at(m.x), at(m.y) - (under ? 14 : 0));
    }
    jobsOf(s).forEach((j, i) => j.state === 0 && pin(out, at(j.x), at(j.y), i + 1, names));
    arrow(out, at(p.x), at(p.y), p.angle);
    canvas.style.setProperty('--w', String(out.w));
    out.show(canvas);
  };

  const words = (): void => {
    const where = placeAt(sim, p.x, p.y);
    fill(here, t('ui.map.here', { place: where }));
    setAttr(canvas, 'aria-label', t('ui.map.alt', { place: where }));
    const list = jobsOf(s);
    only(jobs, list.length > 0);
    fill(
      jobs,
      h('h3', 'cap', t('event.board')),
      h(
        'ol',
        'map-list',
        ...list.map((j, i) =>
          h(
            'li',
            { class: j.state === 0 ? 'map-row' : 'map-row done' },
            h('span', 'map-pin cap', i + 1),
            h(
              'span',
              'grow',
              t('event.job.line', { region: '@region.' + j.region, n: j.n, item: '@item.' + j.item }),
              j.state !== 0 && h('span', 'dim', ` ${t(j.state === 1 ? 'ui.map.done' : 'ui.map.late')}`),
            ),
          ),
        ),
      ),
    );
    const top = s.heat.reduce((a, b) => Math.max(a, b), 0);
    const row = (sg: IconId, text: string): HTMLElement =>
      h('li', 'map-row', h('span', 'map-sign', sign(sg as 'home')), h('span', 'grow', text));
    fill(
      legend,
      h('h3', 'cap', t('ui.map.signs')),
      h(
        'ul',
        'map-list',
        h('li', 'map-row', h('span', 'map-sign you'), h('span', 'grow', t('ui.map.you'))),
        ...marksOf(sim).map(m => row(m.sign, m.text)),
        h('li', 'map-row', h('span', 'map-sign danger'), h('span', 'grow', t('ui.map.danger'))),
        top >= HEAT.calls && row('flame', t('ui.map.warm')),
      ),
    );
    fill(
      places,
      h('h3', 'cap', t('ui.map.places')),
      h(
        'ul',
        'map-list',
        ...sim.world.areas.map(a => {
          const share = explored.share(a.x, a.y, a.w, a.l);
          const { danger } = REGIONS[a.key];
          return h(
            'li',
            'map-row',
            icon(a.key),
            h(
              'span',
              'grow',
              t('region.' + a.key),
              h(
                'span',
                'dim map-small',
                `${danger === 0 ? t('ui.map.safe') : t('ui.map.level', { n: danger })}, ${
                  share < 0.02 ? t('ui.map.unseen') : t('ui.map.seen', { n: percent(Math.min(1, share * 1.1)) })
                }`,
              ),
            ),
          );
        }),
      ),
    );
  };

  /** Puts the player into the middle of the window; does nothing when the whole town fits. */
  const centre = (): void => {
    const k = ui.scale.px;
    view.scrollLeft = (MARGIN + (p.x / TILE) * z) * k - view.clientWidth / 2;
    view.scrollTop = (MARGIN + (p.y / TILE) * z) * k - view.clientHeight / 2;
  };
  const zoom = (to: number): void => {
    if (to === z) return;
    const k = ui.scale.px;
    // The point in the middle stays where it is.
    const mid = (scroll: number, size: number): number => ((scroll + size / 2) / k - MARGIN) / z;
    const [mx, my] = [mid(view.scrollLeft, view.clientWidth), mid(view.scrollTop, view.clientHeight)];
    z = to;
    draw();
    size();
    view.scrollLeft = (MARGIN + mx * z) * k - view.clientWidth / 2;
    view.scrollTop = (MARGIN + my * z) * k - view.clientHeight / 2;
  };
  let told = false;
  const nearer = (): void => {
    zoom(2);
    if (ui.input.device !== 'pad' || told) return;
    told = true;
    ui.say('ui.map.pull');
  };
  const closer = button('+', nearer, {
    kind: 'paper',
    class: 'x',
    key: 'in',
    at: { 'aria-label': t('ui.map.in') },
  });
  const wider = button('-', () => zoom(1), {
    kind: 'paper',
    class: 'x',
    key: 'out',
    at: { 'aria-label': t('ui.map.out') },
  });
  const size = (): void => {
    view.style.setProperty('--w', String(mapSize(z)));
    closer.disabled = z === 2;
    wider.disabled = z === 1;
  };
  dragToPan(view);

  el.append(
    panel(
      h(
        'div',
        'plan-sheet on-paper',
        h(
          'div',
          'map-box',
          view,
          h(
            'div',
            'map-tools',
            closer,
            wider,
            button(sign('person'), centre, {
              kind: 'paper',
              class: 'x',
              key: 'me',
              at: { 'aria-label': t('ui.map.me'), title: t('ui.map.me') },
            }),
          ),
        ),
        h(
          'div',
          'map-side',
          h(
            'header',
            'head-row',
            h('h2', 'map-title', upper(GAME.town), h('span', 'dim map-small', t('ui.map.sub'))),
            h('span', 'grow'),
            closeButton(ui, { first: true }),
          ),
          here,
          h(
            'div',
            { class: 'map-lists scroll', at: { tabindex: 0 }, data: { pan: '', scroll: '' } },
            jobs,
            legend,
            places,
          ),
        ),
      ),
      'townsheet',
      townSheet,
      () => ui.scale.px,
    ),
  );
  size();
  draw();
  words();
  requestAnimationFrame(centre);

  return {
    el,
    live() {
      const now = [
        Math.round(p.x / 6),
        Math.round(p.y / 6),
        Math.round(p.angle * 8),
        explored.version,
        getLang(),
        ...marksOf(sim).map(m => `${m.sign}${Math.round(m.x / 8)}${Math.round(m.y / 8)}`),
        ...s.heat.map(v => (v >= HOT ? 2 : v >= HEAT.calls ? 1 : 0)),
        ...jobsOf(s).map(j => j.state),
      ].join();
      if (now === drawn) return;
      drawn = now;
      draw();
      words();
    },
    // By what is typed: plus and minus lie somewhere else on every keyboard. With Ctrl they belong to the browser.
    key(e) {
      if (e.ctrlKey || e.metaKey) return false;
      if (e.key === '+' || e.key === '=') zoom(2);
      else if (e.key === '-' || e.key === '_') zoom(1);
      else return false;
      return true;
    },
  };
};

/** Mouse and pen pull the sheet along; a finger scrolls it by itself. */
function dragToPan(view: HTMLElement): void {
  view.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const [x, y, left, top] = [e.clientX, e.clientY, view.scrollLeft, view.scrollTop];
    view.setPointerCapture(e.pointerId);
    view.classList.add('held');
    const move = (m: PointerEvent): void => {
      view.scrollLeft = left - (m.clientX - x);
      view.scrollTop = top - (m.clientY - y);
    };
    const stop = (): void => {
      view.classList.remove('held');
      view.removeEventListener('pointermove', move);
    };
    view.addEventListener('pointermove', move);
    view.addEventListener('pointerup', stop, { once: true });
    view.addEventListener('pointercancel', stop, { once: true });
  });
}
