import { canFill, fillScreen, isTouchSafari, needsHomeScreen } from '../../app/phone.ts';
import type { Settings } from '../../app/settings.ts';
import { HARM, LEVELS } from '../../data/game.ts';
import { t } from '../../i18n/index.ts';
import { canEase } from '../../sim/ease.ts';
import { desk } from '../art/desk.ts';
import { panel } from '../art/panel.ts';
import { button, fill, h, setAttr } from '../dom.ts';
import { percent } from '../format.ts';
import { scaleFor } from '../scale.ts';
import { keysPage, type KeysPage } from '../pages/keys.ts';
import { thumbsPage } from '../pages/thumbs.ts';
import { caps, closeButton, screen } from '../parts/bits.ts';
import { slider } from '../parts/choice.ts';
import { flip, notice, pushRow, tape } from '../parts/controls.ts';
import type { MakeScreen } from '../types.ts';

const TABS = ['look', 'sound', 'play', 'keys'] as const;
type Tab = (typeof TABS)[number];
type Flag = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
type Volume = keyof Settings['volume'];

const VOLUMES: readonly Volume[] = ['master', 'effects', 'music', 'ui'];
const QUALITY = ['auto', 'high', 'medium', 'low'] as const;

let last: Tab = 'look';

/** Phones shake by themselves where the browser lets them, everything else through a pad with motors. */
const canShake = (glass: boolean): boolean =>
  (glass && 'vibrate' in navigator) || (navigator.getGamepads?.() ?? []).some(p => p?.vibrationActuator);

/** Everything that can be changed, on the desk of the machine room. Each change counts at once. */
export const makeSettings: MakeScreen = ui => {
  const { settings: st } = ui.app;
  let tab = last;
  let keys: KeysPage | null = null;
  /** Who plays on the glass is told about the buttons there first. */
  const thumbs = ui.input.device === 'touch';
  const glass = ui.input.device === 'touch' || matchMedia('(any-pointer: coarse)').matches;
  const shakes = canShake(glass);
  const apply = (): void => ui.app.settingsChanged();
  const flag = (id: Flag): HTMLElement =>
    flip('set.' + id, st[id], on => {
      st[id] = on;
      apply();
    });

  const look = (): HTMLElement[] => [
    group(
      'set.group.text',
      pushRow(
        'set.lang',
        [
          { id: 'tr', label: t('set.lang.tr'), lang: 'tr' },
          { id: 'en', label: t('set.lang.en'), lang: 'en' },
        ],
        st.lang,
        id => {
          st.lang = id;
          apply();
        },
        // Somebody who cannot read this page must still find this line.
        h('span', {}, 'Dil / ', h('span', { at: { lang: 'en' } }, 'Language')),
      ),
      pushRow(
        'set.size',
        ([0, 1, 2] as const).map(id => ({
          id,
          label: h(
            'span',
            { class: 'size-a', at: { 'aria-hidden': 'true' }, css: { '--fp': `${dotOf(id)}px` } },
            'Aa',
          ),
          say: t('set.size.' + id),
        })),
        st.textSize,
        id => {
          st.textSize = id;
          apply();
        },
      ),
      flag('plainFont'),
    ),
    group(
      'set.group.picture',
      pushRow(
        'set.quality',
        QUALITY.map(id => ({ id, label: t('set.quality.' + id) })),
        st.quality,
        id => {
          st.quality = id;
          apply();
        },
      ),
      pushRow(
        'set.night',
        ([0, 1, 2, 3] as const).map(id => ({ id, label: t('set.night.' + id) })),
        st.nightLight,
        id => {
          st.nightLight = id;
          apply();
        },
      ),
      canFill()
        ? flip('set.fullScreen', st.fullScreen, on => {
            st.fullScreen = on;
            apply();
            void fillScreen(on);
          })
        : needsHomeScreen()
          ? notice('set.homeScreen')
          : null,
      flag('shake'),
      flag('flash'),
      flag('blood'),
      flag('reduceMotion'),
    ),
  ];

  const sound = (): HTMLElement[] => [
    group(
      'set.group.volume',
      ...VOLUMES.map(id =>
        slider({
          key: 'vol-' + id,
          label: t('set.volume.' + id),
          min: 0,
          max: 1,
          step: 0.05,
          value: st.volume[id],
          show: v => (v === 0 ? t('ui.off') : percent(v)),
          set: v => {
            st.volume[id] = v;
            apply();
          },
        }),
      ),
      isTouchSafari() ? notice('set.silent') : null,
    ),
    group(
      'set.group.hearing',
      pushRow(
        'set.subtitles',
        (['off', 'danger', 'all'] as const).map(id => ({ id, label: t('set.subtitles.' + id) })),
        st.subtitles,
        id => {
          st.subtitles = id;
          apply();
        },
      ),
      flag('noiseRing'),
    ),
  ];

  /** The rules of the running game belong to the simulation, not to the settings of this device. */
  const game = (): HTMLElement | null => {
    const s = ui.app.sim?.s;
    if (!s) return null;
    if (!canEase(s))
      return group('set.group.game', notice('set.diff', s.mode === 'daily' ? 'set.diff.daily' : 'set.diff.life'));
    let { difficulty, harm } = s;
    const ease = (): void => ui.app.send({ type: 'ease', difficulty, harm });
    return group(
      'set.group.game',
      pushRow(
        'set.diff',
        LEVELS.map(id => ({ id, label: t('ui.diff.' + id) })),
        difficulty,
        id => {
          difficulty = id;
          ease();
        },
      ),
      slider({
        key: 'harm',
        label: t('set.harm'),
        min: HARM.least,
        max: 1,
        step: 1 / HARM.parts,
        value: harm,
        show: percent,
        set: v => {
          harm = v;
          ease();
        },
      }),
    );
  };

  const play = (): (HTMLElement | null)[] => [
    game(),
    group(
      'set.group.help',
      pushRow(
        'set.autoSwitch',
        (['easy', 'on', 'off'] as const).map(id => ({ id, label: t('set.autoSwitch.' + id) })),
        st.autoSwitch,
        id => {
          st.autoSwitch = id;
          apply();
        },
      ),
      slider({
        key: 'speed',
        label: t('set.speed'),
        min: 0.7,
        max: 1,
        step: 0.05,
        value: st.speed,
        show: percent,
        set: v => {
          st.speed = v;
          apply();
        },
      }),
      pushRow(
        'set.aim',
        ([0, 1, 2] as const).map(id => ({ id, label: t('set.aim.' + id) })),
        st.aimAssist,
        id => {
          st.aimAssist = id;
          apply();
        },
      ),
    ),
    group('set.group.press', flag('toggleRun'), flag('toggleCrouch'), flag('holdWork')),
    group(
      'set.group.hands',
      flag('leftHanded'),
      shakes ? flag('vibration') : null,
      glass
        ? slider({
            key: 'touch',
            label: t('set.touchSize'),
            min: 1,
            max: 1.5,
            step: 0.05,
            value: st.touchSize,
            show: percent,
            set: v => {
              st.touchSize = v;
              apply();
            },
          })
        : null,
    ),
    // Who wants to take a game along looks for it here first.
    group(
      'menu.saves',
      notice('set.saves'),
      ui.app.sim ? null : button(t('set.saves.go'), () => ui.open('slots'), { kind: 'paper', key: 'saves' }),
    ),
  ];

  const body = h('div', { class: 'desk-body', at: { role: 'tabpanel' } });
  const tabs = TABS.map(id =>
    h(
      'button',
      {
        class: 'desk-tab',
        at: { type: 'button', role: 'tab' },
        data: { key: 'tab-' + id, ...(id === tab ? { first: '' } : {}) },
        click: () => {
          tab = id;
          last = id;
          draw();
        },
      },
      h('span', { class: 'pilot', at: { 'aria-hidden': 'true' } }),
      caps(id === 'keys' && thumbs ? 'set.tab.glass' : 'set.tab.' + id),
    ),
  );

  const draw = (): void => {
    keys?.stop();
    keys = null;
    tabs.forEach((b, i) => setAttr(b, 'aria-selected', TABS[i] === tab ? 'true' : 'false'));
    if (tab === 'keys') {
      keys = thumbs ? thumbsPage(ui) : keysPage(ui);
      fill(body, keys.el);
      return;
    }
    fill(body, h('div', { class: 'desk-page scroll', data: { scroll: '' } }, ...{ look, sound, play }[tab]()));
  };

  const el = screen(
    'settings',
    t('menu.settings'),
    '',
    panel(
      h(
        'div',
        'desk on-dark',
        h('header', 'head-row desk-head', h('h2', 't1', caps('menu.settings')), h('span', 'grow'), closeButton(ui)),
        h('div', { class: 'desk-tabs', at: { role: 'tablist', 'aria-label': t('menu.settings') } }, ...tabs),
        body,
      ),
      'desk',
      desk,
      () => ui.scale.px,
    ),
  );
  draw();
  return {
    el,
    live() {
      keys?.live();
      // A pad shows up with its first button.
      if (tab === 'play' && canShake(glass) !== shakes) ui.redraw();
    },
    key: e => keys?.key(e) ?? false,
    back: () => keys?.back() ?? false,
    busy: () => keys?.busy() ?? false,
    closed: () => keys?.stop(),
  };
};

/** One dot of the typeface at a text size, so that each button shows the size it stands for. */
const dotOf = (size: 0 | 1 | 2): number => scaleFor(innerWidth, innerHeight, devicePixelRatio || 1, size).fp;

function group(key: string, ...kids: (HTMLElement | null)[]): HTMLElement {
  return h('fieldset', 'desk-group', tape(key, 'legend'), ...kids);
}
