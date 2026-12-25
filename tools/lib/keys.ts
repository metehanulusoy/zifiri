import { defaultSettings, type ActionId } from '../../src/app/settings.ts';
import { codeLabel } from '../../src/input/labels.ts';

const { keys } = defaultSettings();

/** The name of the key that does this on a computer, as the game writes it. */
export const keyName = (action: string): string => codeLabel(keys[action as ActionId]?.[0] ?? '') || action;
