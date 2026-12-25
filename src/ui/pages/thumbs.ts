import { t } from '../../i18n/index.ts';
import { button as drawn, ring, type Look } from '../../input/art.ts';
import type { ButtonId } from '../../input/layout.ts';
import { touchName } from '../../input/names.ts';
import { picture } from '../../input/pictures.ts';
import { newScene, type Scene } from '../../input/scene.ts';
import { ink, Paint } from '../art/paint.ts';
import { button, fill, h } from '../dom.ts';
import { tape } from '../parts/controls.ts';
import type { Ui } from '../types.ts';
import { keysPage, type KeysPage } from './keys.ts';

/** Dots of a picture, as large as the round buttons of the fight. */
const SIZE = 24;
const REST: Look = { down: false, lit: false, solid: true, bare: false };

/** A button as it stands on the glass, in the situation that explains it best. */
const plate = (id: ButtonId, scene: Partial<Scene> = {}): Paint =>
  drawn(id, SIZE, SIZE, { ...newScene(), ...scene }, REST, 0);

/** A stick as it waits, with its arrows or its cross. The ring has a border of two dots on every side. */
const stick = (aims: boolean): Paint => ring(SIZE - 2, aims, 'rest', true);

/** One of the six boxes at the lower edge, with something in it. */
function box(): Paint {
  const p = new Paint(SIZE, SIZE);
  p.rect(2, 2, SIZE - 4, SIZE - 4, ink('soot'));
  p.frame(2, 2, SIZE - 4, SIZE - 4, ink('cream'));
  p.stamp(picture({ icon: 'crowbar' }), 4, 4);
  return p;
}

/**
 * For somebody without keys: what lies under the thumbs, with the pictures of the game, what a tap does and what
 * holding does. The table of the keys is one button further.
 */
export function thumbsPage(ui: Ui): KeysPage {
  const left = ui.app.settings.leftHanded;
  const table = h('div', { class: 'keys-table scroll', data: { scroll: '' } });
  const el = h('div', 'glass', table);
  let keys: KeysPage | null = null;

  const row = (art: Paint, name: string, words: string): HTMLElement => {
    const canvas = h('canvas', { class: 'glass-pic', at: { 'aria-hidden': 'true' } });
    art.show(canvas);
    return h('div', 'glass-row', canvas, h('p', {}, h('b', {}, name), h('span', 'ctl-more', words)));
  };
  const showKeys = (): void => {
    keys = keysPage(ui);
    el.replaceWith(keys.el);
  };
  fill(
    table,
    h(
      'section',
      'keys-group',
      h('div', 'keys-head', tape('set.glass.sticks')),
      row(stick(false), touchName('up', false, left), t('set.glass.walk')),
      row(stick(true), touchName('fire', false, left), t('set.glass.aim')),
      row(plate('weapon', { gun: false }), t('set.glass.zombie'), t('set.glass.tap')),
      row(box(), t('set.glass.slots'), t('set.glass.slot')),
    ),
    h(
      'section',
      'keys-group',
      h('div', 'keys-head', tape('set.glass.round')),
      row(plate('context'), touchName('interact', false, left), t('set.glass.hand')),
      row(plate('weapon', { held: 'pistol' }), t('set.glass.weapon'), t('set.glass.weapon.d')),
      row(plate('roll'), touchName('roll', false, left), t('set.glass.roll')),
      row(plate('crouch'), touchName('crouch', false, left), t('set.glass.crouch')),
      row(plate('light', { lampOn: true }), touchName('light', false, left), t('set.glass.light')),
    ),
    h(
      'section',
      'keys-group',
      h('div', 'keys-head', tape('set.glass.corner')),
      row(plate('switches'), touchName('master', false, left), t('set.glass.master')),
      row(plate('camera'), t('set.glass.camera'), t('set.glass.turn')),
      row(plate('bag'), touchName('bag', false, left), t('set.glass.bag')),
      row(plate('build'), touchName('build', false, left), t('set.glass.build')),
      row(plate('map'), touchName('map', false, left), t('set.glass.map')),
      row(plate('notebook'), touchName('notebook', false, left), t('set.glass.notebook')),
      row(plate('pause'), touchName('pause', false, left), t('set.glass.pause')),
    ),
    button(t('set.glass.keys'), showKeys, { kind: 'tin', key: 'glass-keys' }),
  );
  return {
    el,
    live: () => keys?.live(),
    key: e => keys?.key(e) ?? false,
    back: () => keys?.back() ?? false,
    busy: () => keys?.busy() ?? false,
    stop: () => keys?.stop(),
  };
}
