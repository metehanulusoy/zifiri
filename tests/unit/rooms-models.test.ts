import { describe, expect, it } from 'vitest';
import { ROOM_PROPS, SURFACE, WALL_PROPS } from '../../src/data/props-room.ts';
import { PROPS, type PropDef } from '../../src/data/props.ts';
import { FURNITURE_MODELS } from '../../src/render/models/furniture.ts';
import { PROP_MODELS } from '../../src/render/models/props.ts';

const defs = PROPS as Record<string, PropDef | undefined>;

describe('furniture models', () => {
  const kinds = Object.keys(ROOM_PROPS);

  it('exist for every piece and stay on its footprint', () => {
    const list: string[] = [];
    for (const kind of kinds) {
      const make = FURNITURE_MODELS[kind];
      if (!make || PROP_MODELS[kind] !== make) {
        list.push(`${kind} has no model`);
        continue;
      }
      const [deep, long] = defs[kind]!.foot;
      for (let k = 0; k < 8; k++) {
        const v = make(k);
        let out = 0;
        let filled = 0;
        for (let i = 0; i < v.d.length; i++) {
          if (v.d[i] === 0) continue;
          filled++;
          const x = (i % v.w) + 0.5 - v.w / 2;
          const y = (Math.floor(i / v.w) % v.l) + 0.5 - v.l / 2;
          if (deep > 0 && (Math.abs(x) > deep / 2 + 2 || Math.abs(y) > long / 2 + 2)) out++;
        }
        if (filled < 8) list.push(`${kind} ${k} is empty`);
        // The door of a fridge somebody left open is the one thing that may reach further.
        if (out > 0 && !(kind === 'fridge' && k >= 4)) list.push(`${kind} ${k} sticks out by ${out} voxels`);
      }
    }
    expect(list).toEqual([]);
    expect(kinds.length).toBeGreaterThan(60);
  });

  it('have their table tops where things are put on them', () => {
    for (const [kind, z] of Object.entries(SURFACE)) {
      const v = FURNITURE_MODELS[kind](0);
      let flat = 0;
      for (let y = 0; y < v.l; y++)
        for (let x = 0; x < v.w; x++) if (v.get(x, y, z! - 1) && !v.get(x, y, z!)) flat++;
      expect([kind, flat / (v.w * v.l) > 0.1]).toEqual([kind, true]);
    }
  });

  it('that hang on a wall are flat and have no footprint', () => {
    for (const kind of WALL_PROPS) {
      expect([kind, ...defs[kind]!.foot]).toEqual([kind, 0, 0]);
      expect(FURNITURE_MODELS[kind](0).w).toBeLessThanOrEqual(9);
    }
  });
});
