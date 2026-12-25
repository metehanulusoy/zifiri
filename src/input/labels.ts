import { getLang, hasText, t } from '../i18n/index.ts';

/**
 * Keys are bound by their place on the keyboard, so W stays above S whatever is printed on them. These
 * tables say what is printed there. Listed are only the places that differ from an American keyboard.
 */
// prettier-ignore
const TURKISH_Q: Record<string, string> = {
  BracketLeft: 'Ğ', BracketRight: 'Ü', Semicolon: 'Ş', Quote: 'İ', Backslash: ',', Comma: 'Ö', Period: 'Ç',
  Slash: '.', Minus: '*', Equal: '-', Backquote: '"', IntlBackslash: '<',
};
// prettier-ignore
const TURKISH_F: Record<string, string> = {
  KeyQ: 'F', KeyW: 'G', KeyE: 'Ğ', KeyR: 'I', KeyT: 'O', KeyY: 'D', KeyU: 'R', KeyI: 'N', KeyO: 'H', KeyP: 'P',
  BracketLeft: 'Q', BracketRight: 'W', KeyA: 'U', KeyS: 'İ', KeyD: 'E', KeyF: 'A', KeyG: 'Ü', KeyH: 'T', KeyJ: 'K',
  KeyK: 'M', KeyL: 'L', Semicolon: 'Y', Quote: 'Ş', Backslash: 'X', KeyZ: 'J', KeyX: 'Ö', KeyC: 'V', KeyV: 'C',
  KeyB: 'Ç', KeyN: 'Z', KeyM: 'S', Comma: 'B', Period: '.', Slash: ',', Minus: '/', Equal: '-', Backquote: '+',
  IntlBackslash: '<',
};
// prettier-ignore
const AMERICAN: Record<string, string> = {
  BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Backslash: '\\', Comma: ',', Period: '.',
  Slash: '/', Minus: '-', Equal: '=', Backquote: '`', IntlBackslash: '<',
};
// prettier-ignore
const NAMED: Record<string, string> = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Tab: 'Tab', Enter: 'Enter',
  Backspace: 'Backspace', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp',
  PageDown: 'PgDn', CapsLock: 'Caps', NumLock: 'Num', ScrollLock: 'Scroll', AltRight: 'AltGr',
};
// prettier-ignore
const NUMPAD: Record<string, string> = {
  Add: '+', Subtract: '-', Multiply: '*', Divide: '/', Decimal: ',', Enter: 'Enter', Equal: '=',
};

type Kind = 'q' | 'f' | 'other';

/** What the browser says is printed on the keys, and what the player's own typing has shown so far. */
const printed = new Map<string, string>();
const typed = new Map<string, string>();
let kind: Kind | null = null;

/** Letters that give a layout away. */
function kindOf(code: string, ch: string): Kind | null {
  const big = ch.toLocaleUpperCase('tr');
  if (/^Key[A-Z]$/.test(code) && ch.toUpperCase() !== code[3]) return TURKISH_F[code] === big ? 'f' : 'other';
  if (code === 'KeyI') return ch === 'ı' ? 'q' : 'other';
  if (/^(BracketLeft|BracketRight|Semicolon|Quote|Comma|Period)$/.test(code) && TURKISH_Q[code] === big) return 'q';
  return null;
}

/**
 * Every plain letter that is typed teaches something about the keyboard; most browsers do not tell. Capitals
 * teach nothing: a capital I looks the same with and without a dot on the key.
 */
export function learnKey(code: string, key: string): void {
  if (key.length !== 1 || key === ' ' || key !== key.toLowerCase()) return;
  if (!/^(Key|Bracket|Semicolon|Quote|Back|Comma|Period|Slash|Intl)/.test(code)) return;
  typed.set(code, key);
  kind = kindOf(code, key) ?? kind;
}

interface LayoutNavigator {
  language?: string;
  keyboard?: { getLayoutMap?: () => Promise<Iterable<[string, string]>> };
}

const here = (): LayoutNavigator => (typeof navigator === 'undefined' ? {} : (navigator as LayoutNavigator));

/** Asks the browser once. Only some of them answer, and only on a page that nobody has framed. */
export async function readLayout(nav: LayoutNavigator = here()): Promise<void> {
  try {
    const map = await nav.keyboard?.getLayoutMap?.();
    if (!map) return;
    for (const [code, ch] of map) {
      printed.set(code, ch);
      kind = kindOf(code, ch) ?? kind;
    }
  } catch {
    // Not allowed here: typing and the tables have to do.
  }
}

/** For tests, and for a keyboard that has been changed. */
export function forgetLayout(): void {
  printed.clear();
  typed.clear();
  kind = null;
}

function layout(): Kind {
  if (kind) return kind;
  return getLang() === 'tr' || here().language?.toLowerCase().startsWith('tr') ? 'q' : 'other';
}

/** What stands on a key, a mouse button or the wheel, for buttons, hints and tables. */
export function codeLabel(code: string): string {
  const own = printed.get(code) ?? typed.get(code);
  const k = layout();
  // Only a Turkish keyboard keeps the dot on a capital i.
  if (own && own.trim() !== '') return own.toLocaleUpperCase(k === 'other' ? 'en' : 'tr');
  if (code === 'Space') return t('ui.key.space');
  if (NAMED[code]) return NAMED[code];
  const place = (k === 'f' ? TURKISH_F : k === 'q' ? TURKISH_Q : AMERICAN)[code];
  if (place) return place;
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${NUMPAD[code.slice(6)] ?? code.slice(6)}`;
  if (code.startsWith('Shift')) return 'Shift';
  if (code.startsWith('Control')) return 'Ctrl';
  if (code.startsWith('Alt')) return 'Alt';
  if (code === 'Mouse0') return t('ui.key.left');
  if (code === 'Mouse1') return t('ui.key.middle');
  if (code === 'Mouse2') return t('ui.key.right');
  if (code.startsWith('Mouse')) return t('ui.key.mouse', { n: Number(code.slice(5)) + 1 });
  if (code === 'WheelUp') return t('ui.key.wheelUp');
  if (code === 'WheelDown') return t('ui.key.wheelDown');
  return code.replace(/([a-z])([A-Z\d])/g, '$1 $2');
}

/** The first of these texts that exists. */
export function textOf(...keys: string[]): string {
  return t(keys.find(hasText) ?? keys.at(-1)!);
}

const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Select', 'Start', 'L3', 'R3'];
const NINTENDO = ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '-', '+', 'L3', 'R3'];
const SONY = ['', '', '', '', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3'];
/** The cross. An arrow alone could mean a stick just as well. */
const CROSS: Record<number, string> = { 12: '↑', 13: '↓', 14: '←', 15: '→' };
/** The signs on these four have no letters, so their names are written out. */
const SHAPES = ['pad.cross', 'pad.circle', 'pad.square', 'pad.triangle'];

/** Name of a button of the standard gamepad layout, as it is printed on the pad with this id. */
export function padLabel(button: number, id = ''): string {
  if (CROSS[button]) return `${t('pad.way')} ${CROSS[button]}`;
  if (/sony|054c|dualshock|dualsense|playstation/i.test(id)) {
    const shape = SHAPES[button];
    if (shape) return t(shape);
    if (button === 8 && /dualsense|0ce6|0df2/i.test(id)) return 'Create';
    return SONY[button] ?? String(button);
  }
  if (/nintendo|057e|joy-con|pro controller/i.test(id)) return NINTENDO[button] ?? String(button);
  return XBOX[button] ?? String(button);
}
