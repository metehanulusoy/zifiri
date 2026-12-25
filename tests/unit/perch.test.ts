import { describe, expect, it } from 'vitest';
import type { Box } from '../../src/render/hud/edges.ts';
import { Perch, touch } from '../../src/render/hud/places.ts';

const [W, H] = [320, 180];
const FRAME = 1 / 60;
const PLATE: Box = [110, 60, 210, 73];

const body = (x: number, y: number): Box => [x - 8, y - 30, x + 8, y];

describe('words in a fight', () => {
  it('stay where they are as long as nobody is there', () => {
    expect(new Perch(8, 0.4).find(PLATE, [body(100, 40), body(230, 100)], W, H, FRAME)).toBe(PLATE);
  });

  it('step aside for whoever walks under them, seldom, and come back when he has gone', () => {
    const perch = new Perch(8, 0.4);
    let at: Box = PLATE;
    let steps = 0;
    for (let x = 60; x < 300; x += 0.7) {
      const who = body(x, 80);
      const next = perch.find(PLATE, [who], W, H, FRAME);
      expect(touch(next, who), `at ${x}`).toBe(false);
      if (next[0] !== at[0] || next[1] !== at[1]) steps++;
      at = next;
    }
    expect(at).toEqual(PLATE);
    // Aside, perhaps once more, and back.
    expect(steps).toBeLessThan(5);
  });

  it('share the room over one head without lying on each other', () => {
    const player = body(160, 100);
    const sizes = [17, 22, 28, 34, 22, 22, 28, 28];
    const list = sizes.map(w => ({ w, perch: new Perch(2, Infinity) }));
    for (let k = 0; k < 60; k++) {
      const taken = [player, body(172, 80), body(140, 90)];
      for (const { w, perch } of list) {
        const y = 62 - Math.round(Math.min(1, k / 30) * 9);
        const at = perch.find([160 - (w >> 1), y - 16, 160 - (w >> 1) + w, y], taken, W, H, FRAME);
        expect(
          taken.some(b => touch(at, b)),
          `frame ${k}`,
        ).toBe(false);
        taken.push(at);
      }
    }
  });

  it('cover as little as they can in a crowd, and do not dance', () => {
    const crowd = Array.from({ length: 220 }, (_, k) => body((k % 22) * 16, 20 + Math.floor(k / 22) * 18));
    // One gap that is too small for them.
    const taken = crowd.filter(b => Math.abs(b[0] - 150) > 30 || Math.abs(b[1] - 100) > 12);
    const perch = new Perch(8, 0.4);
    const spots = new Set<string>();
    for (let k = 0; k < 60; k++) {
      const shaken = taken.map(([l, t, r, b]): Box => [l + (k & 1), t, r + (k & 1), b]);
      spots.add(perch.find(PLATE, shaken, W, H, FRAME).join());
    }
    expect(spots.size).toBeLessThan(6);
  });
});
