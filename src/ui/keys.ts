import { ACTIONS, type ActionId } from '../app/settings.ts';
import { t } from '../i18n/index.ts';
import { codeLabel, padLabel } from '../input/labels.ts';

/** Keys whose job the browser or the page itself claims. */
const RESERVED = /^(F\d{1,2}|Meta(Left|Right)|OS(Left|Right)|ContextMenu|PrintScreen|Fn|Power)$/;

export interface Pressed {
  code: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
}

/**
 * Why a key cannot be used, or null when it can. Control and Alt alone are allowed as keys to hold;
 * together with another key they belong to the browser.
 */
export function refuseKey(e: Pressed): 'browser' | 'unknown' | null {
  if (e.code === '' || e.code === 'Unidentified') return 'unknown';
  if (RESERVED.test(e.code)) return 'browser';
  const alone = /^(Control|Alt|Shift)/.test(e.code);
  if (!alone && (e.ctrlKey || e.altKey || e.metaKey)) return 'browser';
  return null;
}

/** Actions that share a key, by key. The driver's horn may double as something on foot, so only warn. */
export function conflicts(keys: Readonly<Record<string, readonly (string | number)[]>>): Map<string, ActionId[]> {
  const by = new Map<string, ActionId[]>();
  for (const a of ACTIONS)
    for (const code of new Set(keys[a] ?? [])) {
      const k = String(code);
      const list = by.get(k);
      if (list) list.push(a);
      else by.set(k, [a]);
    }
  for (const [code, list] of by) if (list.length < 2) by.delete(code);
  return by;
}

/** What stands on a key of the table. Two keys can carry the same word there, so the side is told as well. */
export function keyName(code: string): string {
  const name = codeLabel(code);
  const side = /^(?:Shift|Control|Alt)(Left|Right)$/.exec(code)?.[1];
  return side ? t(side === 'Left' ? 'ui.key.onLeft' : 'ui.key.onRight', { key: name }) : name;
}

/** What stands on a button of the pad that is plugged in. Its makers do not agree on the letters. */
export function padName(button: number): string {
  let id = '';
  try {
    id = navigator.getGamepads?.().find(p => p?.connected)?.id ?? '';
  } catch {
    // Not allowed inside this frame: the common names have to do.
  }
  return padLabel(button, id);
}

/** Every action a pressed key stands for. */
export function actionsOf(keys: Readonly<Record<ActionId, readonly string[]>>, code: string): ActionId[] {
  return ACTIONS.filter(a => keys[a].includes(code));
}
