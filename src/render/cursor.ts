import { BASE } from '../data/palette.ts';

/** What the crosshair says: ready, steady enough for a critical hit, or nothing to shoot with. */
export type CursorKind = 'aim' | 'steady' | 'empty';

const SIZE = 17;
const MID = 8;

/** Distance of the four strokes from the middle and their length, in cross-hair pixels. */
const FORM: Record<CursorKind, { gap: number; long: number; color: number; dot: boolean }> = {
  aim: { gap: 3, long: 3, color: BASE.bone, dot: true },
  steady: { gap: 2, long: 4, color: BASE.gold, dot: true },
  empty: { gap: 4, long: 2, color: BASE.ash, dot: false },
};

function draw(kind: CursorKind, scale: number): string {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE * scale;
  const g = c.getContext('2d');
  if (!g) return '';
  const { gap, long, color, dot } = FORM[kind];
  const cells: [number, number][] = [];
  for (let k = gap; k < gap + long; k++) cells.push([MID + k, MID], [MID - k, MID], [MID, MID + k], [MID, MID - k]);
  if (dot) cells.push([MID, MID]);
  g.fillStyle = `#${BASE.ink.toString(16).padStart(6, '0')}`;
  for (const [x, y] of cells) g.fillRect((x - 1) * scale, (y - 1) * scale, scale * 3, scale * 3);
  g.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  for (const [x, y] of cells) g.fillRect(x * scale, y * scale, scale, scale);
  return c.toDataURL();
}

const made = new Map<string, string>();

/** CSS value for the pointer over the game. The picture belongs to the system, so it never lags behind the hand. */
export function cursorCss(kind: CursorKind, large: boolean): string {
  const key = `${kind}${large ? 2 : 1}`;
  let css = made.get(key);
  if (css === undefined) {
    const s = large ? 3 : 2;
    const at = Math.floor((MID + 0.5) * s);
    const url = draw(kind, s);
    css = url === '' ? 'crosshair' : `url(${url}) ${at} ${at}, crosshair`;
    made.set(key, css);
  }
  return css;
}
