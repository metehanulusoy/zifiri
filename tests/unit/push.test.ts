import { describe, expect, it, vi } from 'vitest';
import { defaultSettings } from '../../src/app/settings.ts';
import { Actions } from '../../src/input/actions.ts';
import { touchLayout } from '../../src/input/layout.ts';
import { readScene } from '../../src/input/scene.ts';
import { Thumbs } from '../../src/input/thumbs.ts';
import { makeStack } from '../../src/sim/bag.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { testSim } from '../helpers.ts';

const PHONE = { w: 844, h: 390, dpr: 3, dot: 2, inset: { top: 0, right: 0, bottom: 0, left: 0 } };

function hands(sim: Sim): () => string | null {
  const thumbs = new Thumbs(touchLayout(PHONE, 1, false), {
    actions: new Actions(defaultSettings('tr')),
    now: () => 0,
    tapped: () => false,
    rumble: () => undefined,
  });
  return () => {
    readScene(sim, false, thumbs.scene);
    return thumbs.meaning('weapon');
  };
}

describe('a thumb that comes a moment too late', () => {
  function glass(): {
    thumbs: Thumbs;
    pass(ms: number): void;
    pressed: string[];
    tap(x: number, y: number): void;
  } {
    let now = 1000;
    const pressed: string[] = [];
    const actions = new Actions(defaultSettings('tr'));
    vi.spyOn(actions, 'press').mockImplementation(a => void pressed.push(a));
    const thumbs = new Thumbs(touchLayout(PHONE, 1, false), {
      actions,
      now: () => now,
      tapped: () => false,
      rumble: () => undefined,
    });
    return {
      thumbs,
      pressed,
      pass(ms) {
        now += ms;
        thumbs.watch();
      },
      tap(x, y) {
        thumbs.touch.down(1, x, y, now);
        now += 60;
        thumbs.touch.up(1, now);
      },
    };
  }
  const middle = (r: { x: number; y: number; w: number; h: number }): [number, number] => [
    r.x + r.w / 2,
    r.y + r.h / 2,
  ];

  it('does not roll when the last plank is on the wall and the button for "no" has gone', () => {
    const { thumbs, pass, pressed, tap } = glass();
    thumbs.scene.mode = 'place';
    pass(0);
    pass(1000);
    const no = middle(thumbs.touch.layout.spots.roll);
    tap(...no);
    expect(pressed).toEqual(['pause']);
    thumbs.scene.mode = 'foot';
    pass(100);
    tap(...no);
    expect(pressed).toEqual(['pause']);
    pass(500);
    tap(...no);
    expect(pressed).toEqual(['pause', 'roll']);
  });

  it('does not strike where the button for the hands stood a moment ago', () => {
    const { thumbs, pass, tap } = glass();
    // Wide words of its own, away from the round buttons.
    thumbs.touch.layout.spots.context = { x: 520, y: 120, w: 110, h: 40 };
    pass(1000);
    const spot = middle(thumbs.touch.layout.spots.context);
    thumbs.scene.offers = false;
    pass(100);
    tap(...spot);
    expect(thumbs.strike.on).toBe(false);
    pass(500);
    tap(...spot);
    expect(thumbs.strike.on).toBe(true);
  });
});

describe('the button beside the thumb with something else in the hand', () => {
  it('uses it, and shoves as soon as somebody is within reach', () => {
    const sim = testSim();
    const { player: p } = sim.s;
    const meaning = hands(sim);
    for (const id of ['bandage', 'water', 'torch', 'vest'] as const) {
      p.slots[p.hot] = makeStack(id);
      expect(meaning(), id).toBe('fire');
    }
    // Nobody eats wood, and what is thrown flies where the thumb points.
    for (const id of ['wood', 'molotov'] as const) {
      p.slots[p.hot] = makeStack(id);
      expect(meaning(), id).toBe('alt');
    }
    p.slots[p.hot] = makeStack('bandage');
    spawnZombie(sim, p.x + 20, p.y, 'walker');
    expect(meaning()).toBe('alt');
  });
});

describe('the button beside the thumb with a gun in the hand', () => {
  it('loads, but shoves as soon as somebody is within reach or nothing can be loaded', () => {
    const sim = testSim();
    const { player: p, zombies: z } = sim.s;
    p.hot = 0;
    p.slots[0] = { ...makeStack('pistol'), mag: 3 };
    p.slots[1] = { id: 'ammo9', n: 10 };
    const button = hands(sim);
    expect(button()).toBe('reload');
    const i = spawnZombie(sim, p.x + 60, p.y, 'walker');
    expect(button()).toBe('reload');
    z.x[i] = p.x + 24;
    expect(button()).toBe('alt');
    // Not back and forth while he sways at the end of the arm.
    z.x[i] = p.x + 33;
    expect(button()).toBe('alt');
    z.x[i] = p.x + 60;
    expect(button()).toBe('reload');
    p.slots[1] = null;
    expect(button()).toBe('alt');
    p.slots[0] = makeStack('crowbar');
    expect(button()).toBe('alt');
  });
});
