import type { Input } from '../app/contracts.ts';
import type { ActionId, Settings } from '../app/settings.ts';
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
const PLACING: Partial<Record<ActionId, string[]>> = {
  fire: ['touch.ok', 'hud.place'],
  reload: ['touch.turn', 'hud.rotate'],
  pause: ['touch.cancel', 'hud.cancel'],
};

/** What to call the place on a touch screen that does this. Empty for things that are simply tapped. */
export function touchName(action: ActionId, placing: boolean, leftHanded: boolean): string {
  const own = placing ? PLACING[action] : undefined;
  if (own) return textOf(...own);
  if (/^(slot\d|next|prev)$/.test(action)) return '';
  const stick = STICKS[action];
  if (stick)
    return textOf(
      (stick === 'walks') === leftHanded ? 'touch.stick.right' : 'touch.stick.left',
      'set.act.' + action,
    );
  return textOf('touch.' + action, 'set.act.' + action);
}

/** What a button of the glass does at the moment, for those who have it read out. */
export function buttonName(id: ButtonId, action: ActionId | null, { mode, words, throws }: Scene): string {
  if (id === 'context' && words !== '') return words;
  if (mode === 'drive' && id === 'roll') return textOf('touch.brake', 'set.act.roll');
  if (mode === 'drive' && id === 'light') return textOf('touch.beam', 'set.act.light');
  if (mode === 'foot' && action === 'alt' && !throws) return textOf('touch.shove', 'set.act.alt');
  // The camera button has no action of its own: a tap turns right, holding it turns left.
  return touchName(action ?? 'turnRight', mode === 'place', false);
}

/** What to press for an action on the device in use: a key, a button of the pad or a place on the glass. */
export function nameFor(
  device: Input['device'],
  action: ActionId,
  { keys, pad, leftHanded }: Settings,
  placing: boolean,
  padId: string,
): string {
  if (device === 'touch') return touchName(action, placing, leftHanded);
  if (device === 'keyboard') {
    const code = keys[action][0];
    return code === undefined ? '' : codeLabel(code);
  }
  // The same exceptions as in Controls.actionsOf() and padPress().
  if (placing && action === 'fire') return padLabel(0, padId);
  if (placing && action === 'pause') return padLabel(1, padId);
  const button = (pad[action] ?? (action === 'horn' ? pad.reload : undefined))?.[0];
  return button === undefined ? '' : padLabel(button, padId);
}
