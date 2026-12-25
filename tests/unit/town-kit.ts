import type { World } from '../../src/world/grid.ts';

/** Short fingerprint of everything that is generated. */
export function digest(w: World): number {
  let h = 2166136261;
  const eat = (v: number): void => {
    h = Math.imul(h ^ (v & 0xffff), 16777619);
    h = Math.imul(h ^ (v >>> 16), 16777619);
  };
  for (const list of [w.ground, w.edgeN, w.edgeW, w.solid, w.building, w.room, w.region, w.mark])
    for (const v of list) eat(v);
  const text = JSON.stringify([w.buildings, w.props, w.rooms, w.spots, w.lamps, w.areas, [...w.gifts]]);
  for (let i = 0; i < text.length; i++) eat(text.charCodeAt(i));
  return h >>> 0;
}
