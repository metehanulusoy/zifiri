import { describe, expect, it } from 'vitest';
import type { Beast } from '../../src/render/models/animals.ts';
import { animalModel, animalShape } from '../../src/render/models/animals.ts';
import { bake } from '../../src/render/bake.ts';
import type { Vox } from '../../src/render/vox.ts';
import { animals, animalsOf, type Stance } from '../../src/sim/animals.ts';
import { clock } from '../../src/sim/clock.ts';
import { generateTown } from '../../src/world/town.ts';
import { run, testSim } from '../helpers.ts';

const KINDS: readonly Beast[] = ['rabbit', 'deer', 'crow', 'gull', 'cat', 'dog'];
const STANCES: readonly Stance[] = ['stand', 'feed', 'walk', 'run', 'sit', 'lie', 'fly', 'glide', 'dead'];

const picture = (v: Vox): string => {
  let out = '';
  for (let z = 0; z < v.h; z++)
    for (let y = 0; y < v.l; y++) for (let x = 0; x < v.w; x++) out += String.fromCharCode(48 + v.get(x, y, z));
  return out;
};

describe('animal models', () => {
  it('has a picture for every stance, and nothing sticks out of its box', () => {
    for (const kind of KINDS)
      for (const stance of STANCES)
        for (let frame = 0; frame < 4; frame++) {
          const v = animalModel(kind, stance, frame, frame);
          let n = 0;
          for (let z = 0; z < v.h; z++)
            for (let y = 0; y < v.l; y++)
              for (let x = 0; x < v.w; x++) {
                if (v.get(x, y, z) === 0) continue;
                n++;
                const rim = x === 0 || y === 0 || x === v.w - 1 || y === v.l - 1 || z === v.h - 1;
                expect(rim, `${kind} ${stance} ${frame} at ${x} ${y} ${z}`).toBe(false);
              }
          expect(n, `${kind} ${stance}`).toBeGreaterThan(40);
          expect(v.slots.length).toBeLessThan(32);
        }
  });

  it('moves its legs and wings, one name for one picture', () => {
    const names = new Map<string, string>();
    for (const kind of KINDS)
      for (const stance of STANCES) {
        const seen = new Set<string>();
        for (let phase = 0; phase < 8; phase++) {
          const shape = animalShape({ kind, stance, phase, look: 1, angle: 0.5 });
          const now = picture(shape.make());
          expect(names.get(shape.name) ?? now).toBe(now);
          names.set(shape.name, now);
          seen.add(shape.name);
        }
        const flies = kind === 'crow' || kind === 'gull';
        const moving = stance === (flies ? 'fly' : 'run') || (stance === 'walk' && !flies);
        if (moving) expect(seen.size, `${kind} ${stance}`).toBe(4);
      }
    const runs = [0, 1, 2, 3].map(f => picture(animalModel('deer', 'run', f, 0)));
    expect(new Set(runs).size).toBe(4);
  });

  it('takes any phase the simulation may come up with', () => {
    for (const phase of [-3.4, 0, 0.99, 1234.5]) {
      const { name, angle, views } = animalShape({ kind: 'crow', stance: 'fly', phase, look: 0, angle: 2 });
      expect(name).toMatch(/^crow0fly[0-3]$/);
      expect([angle, views]).toEqual([2, 16]);
    }
  });

  it('stands on its feet: the lowest voxel of everything on the ground is at height zero', () => {
    for (const kind of KINDS)
      for (const stance of ['stand', 'feed', 'walk', 'sit', 'lie', 'dead'] as const) {
        const v = animalModel(kind, stance, 0, 0);
        let low = 99;
        for (let z = v.h - 1; z >= 0; z--)
          for (let y = 0; y < v.l; y++) for (let x = 0; x < v.w; x++) if (v.get(x, y, z) !== 0) low = z;
        expect(low, `${kind} ${stance}`).toBe(0);
      }
  });

  it('draws everything that lives in the town', () => {
    const systems = [clock, animals];
    const sim = testSim({}, systems, generateTown(3));
    run(sim, 30, {}, systems);
    const kinds = new Set<string>();
    for (const a of animalsOf(sim)) {
      const shape = animalShape(a);
      if (kinds.has(shape.name)) continue;
      kinds.add(shape.name);
      const s = bake(shape.make(), a.angle);
      expect(s.w * s.h, shape.name).toBeGreaterThan(30);
      expect(s.w, shape.name).toBeLessThan(40);
    }
    expect(kinds.size).toBeGreaterThan(8);
  });
});
