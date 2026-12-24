import type { PropKind } from '../../data/props.ts';
import { Side, type SideId } from '../grid.ts';
import { alongX } from './shell.ts';
import { put, type PutOptions, type Rect, type Site } from './site.ts';

/**
 * A piece of land seen from its street: `a` runs along the street, `d` away from it. Everything about
 * a garden is said in these terms once and works for all four sides of a street.
 */
export interface Frame {
  r: Rect;
  front: SideId;
  wide: number;
  deep: number;
}

export function frameOf(r: Rect, front: SideId): Frame {
  return alongX(front) ? { r, front, wide: r.w, deep: r.l } : { r, front, wide: r.l, deep: r.w };
}

/** A part of the land as a map rectangle. */
export function part(f: Frame, a: number, d: number, wide: number, deep: number): Rect {
  const { r } = f;
  if (f.front === Side.S) return { x: r.x + a, y: r.y + r.l - d - deep, w: wide, l: deep };
  if (f.front === Side.N) return { x: r.x + a, y: r.y + d, w: wide, l: deep };
  if (f.front === Side.E) return { x: r.x + r.w - d - deep, y: r.y + a, w: deep, l: wide };
  return { x: r.x + d, y: r.y + a, w: deep, l: wide };
}

/** Map point for a point of the land; whole numbers are corners of tiles. */
export function point(f: Frame, a: number, d: number): [number, number] {
  const { r } = f;
  if (f.front === Side.S) return [r.x + a, r.y + r.l - d];
  if (f.front === Side.N) return [r.x + a, r.y + d];
  if (f.front === Side.E) return [r.x + r.w - d, r.y + a];
  return [r.x + d, r.y + a];
}

/** Quarter turn of a model that looks towards a side. */
export const facing = (side: SideId): SideId => ((side + 3) % 4) as SideId;

/** Places a prop on the land. `rot` is counted from "looks at the street". */
export function plant(s: Site, f: Frame, kind: PropKind, a: number, d: number, o: PutOptions = {}): number {
  const [x, y] = point(f, a, d);
  return put(s, kind, x, y, { ...o, rot: ((facing(f.front) + (o.rot ?? 0)) % 4) as SideId });
}
