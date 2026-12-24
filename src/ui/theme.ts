import { BASE, UI } from '../data/palette.ts';

/** `--oak`, `--brick` and the rest of the 64 colours, so the style sheet never invents its own. */
export function applyTheme(root: HTMLElement): void {
  for (const [name, value] of Object.entries(BASE))
    root.style.setProperty('--' + name, '#' + value.toString(16).padStart(6, '0'));
  for (const [name, value] of Object.entries(UI)) root.style.setProperty('--ui-' + name, value);
}

function light(hex: number): number {
  const ch = (s: number): number => {
    const v = ((hex >> s) & 255) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(16) + 0.7152 * ch(8) + 0.0722 * ch(0);
}

/** WCAG contrast of two 0xRRGGBB colours, 1 to 21. */
export function contrast(a: number, b: number): number {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Every pair of ink and ground the style sheet uses for text; a test keeps them at 4.5:1. */
export const TEXT_PAIRS: readonly (readonly [keyof typeof BASE, keyof typeof BASE])[] = [
  ['ink', 'bone'],
  ['umber', 'bone'],
  ['bark', 'bone'],
  ['brick2', 'bone'],
  ['signblue', 'bone'],
  ['ink', 'sand'],
  ['umber', 'sand'],
  ['ink', 'cream'],
  ['brick2', 'cream'],
  ['bone', 'coal'],
  ['cream', 'coal'],
  ['gold', 'coal'],
  ['ash', 'coal'],
  ['bone', 'signblue'],
  ['cream', 'signblue'],
  ['bone', 'umber'],
  ['cream', 'umber'],
  ['gold', 'umber'],
  ['snow', 'signgreen'],
  ['snow', 'brick'],
  ['ink', 'oak'],
  ['ink', 'mustard'],
];
