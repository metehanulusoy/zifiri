import type { Input } from '../app/contracts.ts';
import type { ActionId, Settings } from '../app/settings.ts';
import { t } from '../i18n/index.ts';
import { codeLabel, padLabel, textOf } from './labels.ts';
import type { ButtonId } from './layout.ts';
import type { Scene } from './scene.ts';

/** Actions that belong to a stick and have no button of their own. */
const STICKS: Partial<Record<ActionId, 'walks' | 'aims'>> = {
  up: 'walks',
  down: 'walks',
  left: 'walks',
  right: 'walks',
  run: 'walks',
  fire: 'aims',
};
/** With a structure in the hand three buttons say yes, turn and no. */
const PLACING: Partial<Record<ActionId, string>> = { fire: 'hud.place', reload: 'hud.rotate', pause: 'hud.cancel' };

/** The pages of the running game as a ring: the two camera buttons leaf through them, on a pad there is no other way. */
export const RING = ['bag', 'build', 'switches', 'map', 'notebook'] as const satisfies readonly ActionId[];
const WALK: readonly ActionId[] = ['up', 'left', 'down', 'right'];

/** What to call the place on a touch screen that does this. Empty for things that are simply tapped. */
export function touchName(action: ActionId, placing: boolean, leftHanded: boolean): string {
  const own = placing ? PLACING[action] : undefined;
  if (own) return t(own);
  if (/^(slot\d|next|prev)$/.test(action)) return '';
  // The hint calls the button what stands on it, not all it can do.
  if (action === 'alt') return t('touch.shove');
  const stick = STICKS[action];
  if (stick) return t((stick === 'walks') === leftHanded ? 'touch.stick.right' : 'touch.stick.left');
  return textOf('touch.' + action, 'set.act.' + action);
}

/** What a button of the glass does at the moment, for those who have it read out. */
export function buttonName(id: ButtonId, action: ActionId | null, { mode, words, throws }: Scene): string {
  if (id === 'context' && words !== '') return words;
  if (mode === 'drive' && id === 'roll') return t('touch.brake');
  if (mode === 'drive' && id === 'light') return t('touch.beam');
  if (mode === 'foot' && action === 'alt' && throws) return t('touch.throw');
  // The camera button has no action of its own: a tap turns right, holding it turns left.
  return touchName(action ?? 'turnRight', mode === 'place', false);
}

/** The one word that stands under a large button on the first day. */
export function plateName(id: ButtonId, action: ActionId | null, scene: Scene): string {
  if (id === 'camera') return t('touch.camera');
  if (id === 'light' && scene.mode !== 'drive') return t('touch.lamp');
  if (id === 'weapon' && scene.mode === 'foot') {
    if (action === 'reload') return t('touch.load');
    return t(action === 'fire' ? 'ui.do.use' : scene.throws ? 'touch.throw' : 'touch.shove');
  }
  return buttonName(id, action, scene);
}

/** The buttons that lead to a page without a button of its own: the bag first, then the shorter way round the ring. */
function wayTo(page: number, label: (a: ActionId) => string): string {
  const back = page > RING.length / 2;
  const leaf = label(back ? 'turnLeft' : 'turnRight');
  const way = [label('bag'), ...Array<string>(back ? RING.length - page : page).fill(leaf)];
  return way.includes('') ? '' : way.join('\n');
}

/**
 * What to press for an action on the device in use: a key, a button of the pad or a place on the glass. Between
 * presses that follow each other stands a line break.
 */
export function nameFor(
  device: Input['device'],
  action: ActionId,
  { keys, pad, leftHanded }: Settings,
  placing: boolean,
  padId: string,
): string {
  if (device === 'touch') return touchName(action, placing, leftHanded);
  if (device === 'keyboard') {
    const key = (a: ActionId): string => (keys[a].length > 0 ? codeLabel(keys[a][0]) : '');
    // Nobody walks with one key.
    return action === 'up' ? WALK.map(key).join(' ') : key(action);
  }
  // The same exceptions as in Controls.actionsOf() and padPress().
  if (placing && action === 'fire') return padLabel(0, padId);
  if (placing && action === 'pause') return padLabel(1, padId);
  const label = (a: ActionId): string => {
    const button = (pad[a] ?? (a === 'horn' ? pad.reload : undefined))?.[0];
    return button === undefined ? '' : padLabel(button, padId);
  };
  const page = (RING as readonly ActionId[]).indexOf(action);
  return label(action) || (WALK.includes(action) ? t('touch.stick.left') : page > 0 ? wayTo(page, label) : '');
}
