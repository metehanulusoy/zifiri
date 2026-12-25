import type { SaveInfo } from '../../app/contracts.ts';
import { GAME, LEVELS, type Difficulty, type Mode } from '../../data/game.ts';
import { t } from '../../i18n/index.ts';
import { panel } from '../art/panel.ts';
import { formPaper } from '../art/papers.ts';
import { button, fill, h, only } from '../dom.ts';
import { parseSeed, percent, seedText } from '../format.ts';
import { caps, closeButton, screen, sign } from '../parts/bits.ts';
import { setTick, slider, tick, tickGroup } from '../parts/choice.ts';
import { records } from '../records.ts';
import type { MakeScreen } from '../types.ts';
import { chooseSlot, dailyDone, dailySeed, linkedSeed, markDaily, randomSeed, SLOTS, startNew } from './start.ts';

const MODES: readonly Mode[] = ['story', 'endless', 'daily', 'custom'];

/** Limits of the custom game: what each slider multiplies. */
const RULES = [
  { id: 'count', min: 0.4, max: 2, step: 0.1 },
  { id: 'speed', min: 0.7, max: 1.3, step: 0.05 },
  { id: 'loot', min: 0.5, max: 2, step: 0.1 },
  { id: 'night', min: 0.5, max: 1.6, step: 0.1 },
] as const;

/** The slip everybody fills in before the night watch. */
export const makeNewGame: MakeScreen = (ui, data) => {
  const px = (): number => ui.scale.px;
  const want = (data as { slot?: number } | undefined)?.slot ?? -1;
  let mode: Mode = 'story';
  let level: Difficulty = 'normal';
  let oneLife = false;
  let slot = Math.max(0, want);
  let saves: (SaveInfo | null)[] = [];
  const custom = { count: 1, speed: 1, loot: 1, night: 1 };
  const today = dailySeed(new Date());
  const listed = (): Promise<(SaveInfo | null)[]> => ui.app.saves.list().catch(() => []);

  const record = records.nights > 0 ? ` ${t('ui.record', { n: records.nights })}` : '';
  const modes = tickGroup(
    'mode',
    t('ui.new.mode'),
    MODES.map(id => ({
      id,
      label: t('ui.mode.' + id),
      text: t(`ui.mode.${id}.d`) + (id === 'endless' ? record : ''),
    })),
    mode,
    id => {
      mode = id;
      update();
    },
  );
  const levels = tickGroup(
    'level',
    t('ui.new.diff'),
    LEVELS.map(id => ({ id, label: t('ui.diff.' + id), text: t(`ui.diff.${id}.d`) })),
    level,
    id => (level = id),
  );
  const life = tick('checkbox', 'one-life', t('ui.oneLife'), t('ui.oneLife.d'), false, () => {
    oneLife = !oneLife;
    setTick(life, oneLife);
  });
  const rules = h(
    'div',
    'rules',
    ...RULES.map(r =>
      slider({
        key: 'rule-' + r.id,
        label: t('ui.rule.' + r.id),
        min: r.min,
        max: r.max,
        step: r.step,
        value: 1,
        show: percent,
        set: v => (custom[r.id] = v),
      }),
    ),
  );
  const linked = linkedSeed();
  const seed = h('input', {
    class: 'field',
    at: {
      type: 'text',
      id: 'seed',
      value: linked === undefined ? undefined : seedText(linked),
      maxlength: 24,
      placeholder: t('ui.new.seedAny'),
      autocomplete: 'off',
      autocapitalize: 'characters',
      spellcheck: 'false',
      'aria-describedby': 'seed-help',
    },
    data: { key: 'seed' },
  });
  const seedRow = h(
    'div',
    'form-seed',
    h('label', { at: { for: 'seed' }, class: 'form-label' }, t('ui.new.seed')),
    h(
      'div',
      'row',
      seed,
      button(sign('dice'), () => (seed.value = seedText(randomSeed())), {
        kind: 'paper',
        key: 'dice',
        at: { 'aria-label': t('ui.new.dice'), title: t('ui.new.dice') },
      }),
    ),
    h('p', { class: 'dim', at: { id: 'seed-help' } }, t('ui.new.seed.d')),
  );
  const places = h('div', 'row places');
  const warn = h('p', { class: 'form-warn', at: { role: 'status' } });
  const go = button(caps('ui.new.start'), () => void start(), {
    kind: 'red',
    class: 'stamp t1',
    key: 'start',
    first: true,
  });

  const start = async (): Promise<void> => {
    if (go.getAttribute('aria-busy') === 'true') return;
    go.setAttribute('aria-busy', 'true');
    const now = await listed();
    if (now[slot] && !saves[slot]) {
      // Another tab has begun a game here since. Nobody loses one without having seen the warning.
      go.removeAttribute('aria-busy');
      saves = now;
      drawPlaces();
      update();
      return;
    }
    const daily = mode === 'daily';
    if (daily) markDaily(today);
    await startNew(
      ui,
      {
        mode,
        difficulty: daily ? 'normal' : level,
        oneLife: daily || oneLife,
        seed: daily ? today : (parseSeed(seed.value) ?? undefined),
        ...(mode === 'custom' ? { custom: { ...custom } } : {}),
      },
      slot,
    ).finally(() => go.removeAttribute('aria-busy'));
    ui.closeAll();
  };

  const levelBox = h('fieldset', 'form-part form-levels', h('legend', 'form-label', t('ui.new.diff')), levels.el);
  const drawPlaces = (): void => {
    fill(
      places,
      ...Array.from({ length: SLOTS }, (_, i) => {
        const s = saves[i] ?? null;
        return button(
          [h('b', {}, i + 1), s ? t('ui.day', { n: s.day }) : t('ui.new.free')],
          () => {
            slot = i;
            drawPlaces();
            update();
          },
          {
            kind: 'paper',
            class: 'place',
            key: 'place-' + i,
            at: { role: 'radio', 'aria-checked': i === slot ? 'true' : 'false' },
          },
        );
      }),
    );
  };

  const update = (): void => {
    const daily = mode === 'daily';
    only(levelBox, !daily);
    only(rules, mode === 'custom');
    only(life, !daily);
    only(seedRow, !daily);
    const spent = daily && dailyDone(today);
    go.disabled = spent;
    const old = saves[slot];
    if (spent) fill(warn, sign('time'), ' ', t('ui.new.dailyDone'));
    else if (old) fill(warn, sign('warn'), ' ', t('ui.new.over', { n: old.day }));
    else fill(warn);
  };

  const el = screen(
    'newgame',
    t('menu.new'),
    '',
    panel(
      h(
        'form',
        { class: 'form on-paper', at: { autocomplete: 'off', novalidate: true } },
        h(
          'header',
          'head-row',
          h(
            'h2',
            'form-title',
            h('span', 'dim', t('ui.new.head', { town: GAME.town })),
            h('span', 't1', caps('ui.new.title')),
          ),
          h('span', 'grow'),
          closeButton(ui),
        ),
        h(
          'div',
          { class: 'form-body scroll', data: { scroll: '' } },
          h('fieldset', 'form-part form-modes', h('legend', 'form-label', t('ui.new.mode')), modes.el),
          levelBox,
          h('div', 'form-part', rules, life, seedRow),
          h('div', 'form-part form-places', h('p', 'form-label', t('ui.new.place')), places),
        ),
        h('footer', 'form-foot', warn, go),
      ),
      'form',
      formPaper,
      px,
    ),
  );
  el.querySelector('form')!.addEventListener('submit', e => e.preventDefault());
  places.setAttribute('role', 'radiogroup');
  places.setAttribute('aria-label', t('ui.new.place'));
  seed.addEventListener('keydown', e => {
    if (e.key === 'Enter') void start();
  });
  drawPlaces();
  update();
  void listed().then(list => {
    saves = list;
    if (want < 0) slot = chooseSlot(list).free;
    drawPlaces();
    update();
  });
  return { el };
};
