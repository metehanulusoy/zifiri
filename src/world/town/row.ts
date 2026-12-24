import type { Rng } from '../../core/rng.ts';
import { Side, type Building, type SideId } from '../grid.ts';
import { alongX, build } from './shell.ts';
import type { Site } from './site.ts';
import { styleOf, type StyleId } from './styles.ts';

export interface Row {
  /** Side of the buildings that looks at the street. */
  front: SideId;
  /** First line of tiles outside the front walls: a row for N and S, a column for W and E. */
  line: number;
  /** Extent along the street. */
  from: number;
  to: number;
  /** Room behind the front line. */
  deep: number;
  region: number;
  styles: readonly StyleId[];
}

/**
 * Lines buildings up along a street. Widths and gaps share the length that is there, so the row looks
 * different for every seed and still never spills over. Styles that do not fit are left out from the end.
 */
export function fillRow(s: Site, row: Row, rng: Rng): Building[] {
  const styles = [...row.styles];
  const length = row.to - row.from;
  const least = (): number => styles.reduce((n, k) => n + styleOf(k).wide[0], 0) + Math.max(0, styles.length - 1);
  while (styles.length > 0 && least() > length) styles.pop();
  const wide = styles.map(k => styleOf(k).wide[0]);
  let spare = length - least();
  for (let turn = 0; turn < styles.length * 3 && spare > 0; turn++) {
    const k = rng.int(styles.length);
    if (wide[k] < styleOf(styles[k]).wide[1] && rng.chance(0.8)) {
      wide[k]++;
      spare--;
    }
  }
  const gaps = Array.from({ length: styles.length + 1 }, (_, k) => (k > 0 && k < styles.length ? 1 : 0));
  while (spare > 0) {
    // Never more than an alley and a half between two houses, the rest goes to the ends.
    const k = rng.int(gaps.length);
    if (k > 0 && k < styles.length && gaps[k] > 2 && rng.chance(0.7)) continue;
    gaps[k]++;
    spare--;
  }
  const out: Building[] = [];
  let at = row.from;
  styles.forEach((style, k) => {
    at += gaps[k];
    const range = styleOf(style).deep;
    const deep = Math.min(row.deep, rng.between(range[0], range[1]));
    const w = alongX(row.front) ? wide[k] : deep;
    const l = alongX(row.front) ? deep : wide[k];
    const x = row.front === Side.E ? row.line - w : row.front === Side.W ? row.line + 1 : at;
    const y = row.front === Side.S ? row.line - l : row.front === Side.N ? row.line + 1 : at;
    out.push(build(s, { style, region: row.region, x, y, w, l, front: row.front, name: style }, rng));
    at += wide[k];
  });
  return out;
}
