import { afterEach, describe, expect, it } from 'vitest';
import { BAG } from '../../src/data/items.ts';
import { SPECIAL } from '../../src/data/zombies.ts';
import { setLang, t } from '../../src/i18n/index.ts';
import { touchLayout } from '../../src/input/layout.ts';
import { Camera } from '../../src/render/camera.ts';
import { textWidth } from '../../src/render/font.ts';
import { Frame } from '../../src/render/frame.ts';
import type { Effects } from '../../src/render/fx/react.ts';
import type { Box } from '../../src/render/hud/edges.ts';
import { Hud } from '../../src/render/hud/hud.ts';
import { freeMiddle, freeNear, Perch, placeFor, touch } from '../../src/render/hud/places.ts';
import { Signs } from '../../src/render/signs.ts';
import { sizesFor } from '../../src/render/size.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { addVehicle } from '../../src/sim/vehicle.ts';
import { testSim } from '../helpers.ts';

afterEach(() => setLang('tr'));

describe('the room for words', () => {
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  const lying = { top: 0, right: 47, bottom: 21, left: 47 };
  // prettier-ignore
  const windows: [number, number, number, typeof none, boolean][] = [
    [1280,  720, 1, none,  false],
    [1024,  768, 1, none,  false],
    [1920, 1080, 1, none,  false],
    [1366,  650, 1, none,  false],
    [ 844,  390, 3, lying, true],
    [ 844,  390, 3, none,  true],
    [ 667,  375, 2, none,  true],
    [ 640,  360, 3, none,  true],
    [ 568,  320, 2, none,  true],
    [1024,  768, 2, none,  true],
    [ 390,  664, 3, none,  true],
    [ 360,  640, 3, none,  true],
    [ 390,  844, 3, { top: 47, right: 0, bottom: 34, left: 0 }, true],
  ];

  /** Somebody in a bad way, with everything on the display that can be there. */
  function ill(scene: string): Sim {
    const sim = testSim();
    const { player: p } = sim.s;
    p.slots[0] = { id: 'pistol', n: 1, q: 1, mag: 0 };
    for (let i = 1; i < BAG.hot; i++) p.slots[i] = { id: 'bandage', n: 5 };
    if (scene !== 'dry') p.slots[BAG.hot] = { id: 'ammo9', n: 150 };
    p.hot = 0;
    Object.assign(p, { water: 5, food: 5, sleep: 5, infection: 80, bleed: 1 });
    sim.s.heat.fill(100);
    if (scene === 'drive') Object.assign(p, { mode: 'drive', vehicle: addVehicle(sim, 'truck', p.x, p.y, 0).id });
    return sim;
  }

  it('is free of everything the display shows, and of the player', () => {
    const scenes = (['gun', 'dry', 'drive', 'place'] as const).map(scene => ({ scene, sim: ill(scene) }));
    for (const [lang, leftHanded] of [
      ['tr', false],
      ['en', true],
    ] as const)
      for (const [w, h, dpr, inset, touches] of windows)
        for (const textSize of [0, 1, 2] as const)
          for (const { scene, sim } of scenes) {
            setLang(lang);
            const pose = !touches ? 'lying' : h > w ? 'standing' : 'thumbs';
            const layout = touchLayout({ w, h, dpr, dot: 2, inset }, 1, leftHanded);
            const tall = pose === 'standing' ? h - layout.band : h;
            const { world, display } = sizesFor(w * dpr, tall * dpr, dpr, pose, textSize);
            const hud = new Hud();
            hud.resize(Math.floor((w * dpr) / display), Math.floor((tall * dpr) / display));
            const cam = new Camera();
            Object.assign(cam, { w: Math.floor((w * dpr) / world), h: Math.floor((tall * dpr) / world) });
            const css = display / dpr;
            const { roll, weapon, crouch, light, camera } = layout.spots;
            const { move, radius, words } = layout;
            const ring = { x: move.x - radius, y: move.y - radius, w: 2 * radius, h: 2 * radius };
            const round = pose === 'thumbs' ? [roll, weapon, crouch, light, camera, words] : [];
            const bow = round.map((b): Box => [b.x / css, b.y / css, (b.x + b.w) / css, (b.y + b.h) / css]);
            const view = {
              bow,
              ...{ sim, cam, touch: touches, css, time: 0, placing: scene === 'place', bright: 0 },
              corner: { w: Math.ceil(layout.corner.w / css), h: Math.ceil(layout.corner.h / css) },
              inset: {
                top: Math.ceil(inset.top / css),
                right: Math.ceil(inset.right / css),
                bottom: pose === 'standing' ? 0 : Math.ceil(inset.bottom / css),
                left: Math.ceil(inset.left / css),
              },
              key: (a: string): string => (touches ? '' : a),
            };
            hud.draw(view);
            const at = `${lang} ${w}x${h} ${pose} ${textSize} ${scene}`;
            const k = hud.s.h / cam.h;
            if (pose === 'thumbs') {
              const thumbs = [...bow, [ring.x, ring.y, ring.x + ring.w, ring.y + ring.h].map(v => v / css)];
              const [, , slots] = hud.rooms!.signs;
              const to = freeMiddle(hud.s.w, hud.s.h, slots[1], thumbs as unknown as Box[]);
              Object.assign(cam, { offX: to.x / k, offY: to.y / k });
              hud.draw(view);
            }
            const { news, sounds, beside } = hud.rooms!;
            const rooms = [news, sounds, beside].filter(b => b !== null);
            // Words lie in both of them: now the goal makes room where it stood in one.
            hud.draw({ ...view, words: rooms });
            const [mx, my] = [hud.s.w / 2 + cam.offX * k, hud.s.h / 2 + cam.offY * k];
            const middle: Box = [mx - 6 * k, my - 20 * k, mx + 6 * k, my + 12 * k];
            expect(
              bow.some(b => touch(b, middle)),
              `${at}: a button over the player`,
            ).toBe(false);
            for (const room of rooms) {
              expect(touch(room, middle), at).toBe(false);
              expect(
                bow.some(b => touch(room, b)),
                `${at}: a button`,
              ).toBe(false);
              let drawn = 0;
              for (let y = Math.max(0, Math.ceil(room[1])); y < Math.min(hud.s.h, room[3]); y++)
                for (let x = Math.max(0, Math.ceil(room[0])); x < Math.min(hud.s.w, room[2]); x++)
                  if (hud.s.px[y * hud.s.w + x] !== 0) drawn++;
              expect(drawn, `${at}: ${room.map(Math.round).join()}`).toBe(0);
            }
            // Two lines of small letters fit in, one and a half CSS pixels per dot, and a word of eighteen letters. On the
            // smallest phone the clock and the buttons leave room for one of thirteen, and no news have a longer one.
            expect((news[2] - news[0]) * css, at).toBeGreaterThan((w < 600 && h < w ? 13 : 18) * 6 * 1.5);
            expect((news[3] - news[1]) * css, at).toBeGreaterThan(2 * 13 * 1.5 + 10);
          }
  });
});

describe('the offer of a thing in reach', () => {
  it('is not made while a page is open', () => {
    const sim = testSim();
    const { player: p } = sim.s;
    p.focus = { kind: 'prop', id: 0, x: p.x, y: p.y, label: 'act.search', arg: '', hold: 1 };
    const cam = Object.assign(new Camera(), { w: 320, h: 180 });
    cam.follow(p.x, p.y, 0, 0, 0, true);
    const nothing = { pops: [], rings: [], marks: [], tracers: [], slashes: [], shakes: new Map() };
    const drawn = (key: string, covered = false): number => {
      const out = { w: 320, h: 180, px: new Uint32Array(320 * 180) };
      const view = {
        key,
        scale: 1,
        noiseRing: false,
        aim: null,
        taken: [],
        body: null,
        covered,
        calm: true,
        dt: 0.02,
      };
      new Signs().draw(sim, cam, new Frame(), nothing as unknown as Effects, out, view);
      return out.px.reduce((n, c) => n + (c !== 0 ? 1 : 0), 0);
    };
    expect(drawn('E')).toBeGreaterThan(0);
    expect(drawn('')).toBeGreaterThan(0);
    expect(drawn('E', true)).toBe(0);
  });

  it('shows the puddle he stands in as long as it burns, whatever hides the ground', () => {
    const sim = testSim();
    const { s } = sim;
    const cam = Object.assign(new Camera(), { w: 320, h: 180 });
    cam.follow(s.player.x, s.player.y, 0, 0, 0, true);
    const green = (): number => {
      const out = { w: 320, h: 180, px: new Uint32Array(320 * 180) };
      const fx = { pops: [], rings: [], marks: [], tracers: [], slashes: [], shakes: new Map() };
      const none = { key: '', noiseRing: false, aim: null, taken: [], body: null, covered: true };
      const view = { ...none, scale: 1, calm: true, dt: 0.02 };
      new Signs().draw(sim, cam, new Frame(), fx as unknown as Effects, out, view);
      return out.px.reduce((n, c) => n + (c !== 0 ? 1 : 0), 0);
    };
    expect(green()).toBe(0);
    s.patches.push({ kind: 'acid', x: s.player.x, y: s.player.y, radius: SPECIAL.acidRadius, t: 4, total: 4 });
    expect(green()).toBeGreaterThan(24);
    s.patches.length = 0;
    expect(green()).toBe(0);
  });

  it('piles up what is picked up at once, each line with its name', () => {
    const sim = testSim();
    const cam = Object.assign(new Camera(), { w: 320, h: 180 });
    cam.follow(sim.s.player.x, sim.s.player.y, 0, 0, 0, true);
    const { x, y } = sim.s.player;
    /** Which rows of the picture have something on them, and how wide it all is. */
    const drawn = (items: string[], scale = 1, w = 320): { rows: boolean[]; wide: number } => {
      const about = { x, y, text: '', n: 3, tone: 'plain', t: 0 };
      const pops = items.map(item => ({ ...about, item, perch: new Perch(2, Infinity) }));
      const out = { w, h: 180, px: new Uint32Array(w * 180) };
      const fx = { pops, rings: [], marks: [], tracers: [], slashes: [], shakes: new Map() };
      const none = { key: '', noiseRing: false, aim: null, taken: [], body: null, covered: true };
      const view = { ...none, scale, calm: true, dt: 0.02 };
      new Signs().draw(sim, cam, new Frame(), fx as unknown as Effects, out, view);
      const rows = Array.from({ length: 180 }, (_, j) => out.px.subarray(j * w, (j + 1) * w).some(c => c !== 0));
      const cols = Array.from({ length: w }, (_, i) => rows.some((on, j) => on && out.px[j * w + i] !== 0));
      return { rows, wide: cols.lastIndexOf(true) - cols.indexOf(true) + 1 };
    };
    const lines = (rows: boolean[]): number => rows.filter((on, j) => on && !rows[j - 1]).length;
    expect(lines(drawn(['cloth', 'metal', 'ammo9']).rows)).toBe(3);
    expect(lines(drawn(['cloth', 'metal', 'ammo9'], 2).rows)).toBe(3);
    expect(drawn(['ammo9']).wide).toBeGreaterThan(textWidth(t('item.ammo9'), 1));
    // Large letters give way where the name would not fit.
    expect(drawn(['medkit'], 2, 150).wide).toBeLessThan(150);
  });
});

describe('a sign whose place is taken', () => {
  const own: Box = [40, 40, 60, 50];

  it('stays where it is as long as nothing covers it, or when all is taken', () => {
    expect(freeNear(own, [[0, 0, 40, 100]], 100, 100)).toBe(own);
    expect(freeNear(own, [[0, 0, 100, 100]], 100, 100)).toBe(own);
  });

  it('moves to the nearest free place in the picture', () => {
    expect(freeNear(own, [[30, 45, 70, 90]], 100, 100)).toEqual([40, 32, 60, 42]);
    // A second one lies there too, and at the sides the way is shorter than further up.
    const taken: Box[] = [
      [45, 45, 70, 90],
      [30, 10, 70, 44],
    ];
    const at = freeNear(own, taken, 100, 100);
    expect(taken.some(b => touch(at, b))).toBe(false);
    expect(at).toEqual([22, 47, 42, 57]);
  });

  it('gets smaller letters before it covers anything or sticks out', () => {
    const boxOf = (k: number): Box => [30, 40, 30 + 25 * k, 40 + 10 * k];
    const free = placeFor(boxOf, 2, [], 100, 100);
    expect(free).toEqual({ at: [30, 40, 80, 60], k: 2, moved: false });
    // Two high bars leave a gap that only the small one fits into.
    const bars: Box[] = [
      [0, 0, 28, 100],
      [60, 0, 100, 100],
    ];
    expect(placeFor(boxOf, 2, bars, 100, 100)).toEqual({ at: [30, 40, 55, 50], k: 1, moved: false });
    expect(placeFor(k => [2, 40, 2 + 60 * k, 50], 2, [], 100, 100).k).toBe(1);
  });
});
