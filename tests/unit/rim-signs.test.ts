import { describe, expect, it } from 'vitest';
import { BAG } from '../../src/data/items.ts';
import { DAY } from '../../src/data/game.ts';
import { QUEST_IDS } from '../../src/data/quests.ts';
import { CORNER, touchLayout } from '../../src/input/layout.ts';
import { TILT } from '../../src/render/bake.ts';
import { Camera } from '../../src/render/camera.ts';
import type { Box } from '../../src/render/hud/edges.ts';
import { Hud, SLOTS, type HudView } from '../../src/render/hud/hud.ts';
import { freeMiddle, touch } from '../../src/render/hud/places.ts';
import { sizesFor } from '../../src/render/size.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { testSim } from '../helpers.ts';

const none = { top: 0, right: 0, bottom: 0, left: 0 };
/** Width, height and device pixels of a phone, and whether its player uses the left hand. */
const PHONES = [
  [844, 390, 3, false],
  [844, 390, 3, true],
  [667, 375, 2, false],
  [640, 360, 3, false],
  [390, 664, 3, false],
] as const;

type Rect = { x: number; y: number; w: number; h: number };
const rect = ({ x, y, w, h }: Rect, k: number): Box => [x / k, y / k, (x + w) / k, (y + h) / k];

/** A night on a phone with a pistol in the hand and everything that covers the picture. */
function phone(w: number, h: number, dpr: number, leftHanded: boolean) {
  const sim = testSim();
  const { s } = sim;
  s.t = DAY.dawn + DAY.day + DAY.dusk + 900;
  s.zombies.alive.fill(0);
  s.player.slots[0] = { id: 'pistol', n: 1, q: 1, mag: 7 };
  for (let i = 1; i < BAG.hot; i++) s.player.slots[i] = { id: 'bandage', n: 2 };
  s.player.hot = 0;
  const layout = touchLayout({ w, h, dpr, dot: 2, inset: none }, 1, leftHanded);
  const tall = h - layout.band;
  const { world, display } = sizesFor(w * dpr, tall * dpr, dpr, h > w ? 'standing' : 'thumbs', 0);
  const css = display / dpr;
  const hud = new Hud();
  hud.resize(Math.floor((w * dpr) / display), Math.floor((tall * dpr) / display));
  const cam = Object.assign(new Camera(), {
    w: Math.floor((w * dpr) / world),
    h: Math.floor((tall * dpr) / world),
  });
  const { roll, weapon, crouch, light, camera } = layout.spots;
  const round = [roll, weapon, crouch, light];
  const { move, radius } = layout;
  const ring = { x: move.x - radius, y: move.y - radius, w: 2 * radius, h: 2 * radius };
  const view: HudView = {
    ...{ sim, cam, touch: true, css, time: 0, placing: false, bright: 0, inset: none },
    bow: [...round, camera, layout.words].map(r => rect(r, css)),
    corner: { w: Math.ceil(layout.corner.w / css), h: Math.ceil(layout.corner.h / css) },
    key: () => '',
  };
  hud.draw(view);
  const slots = hud.rooms!.signs[SLOTS];
  const thumbs = [...round, ring].map(r => rect(r, css));
  if (h < w) {
    const { x, y } = freeMiddle(hud.s.w, hud.s.h, slots[1], thumbs);
    const k = cam.h / hud.s.h;
    Object.assign(cam, { offX: Math.round(x * k), offY: Math.round(y * k) });
  }
  cam.follow(s.player.x, s.player.y, 0, 0, 0, true);
  return { sim, hud, cam, view, slots, thumbs };
}

describe('on a phone', () => {
  it('stands the player in the middle between the thumbs, and between the news and the rounds', () => {
    for (const [w, h, dpr, leftHanded] of PHONES.filter(([w, h]) => w > h)) {
      const { sim, hud, cam, slots, thumbs } = phone(w, h, dpr, leftHanded);
      const k = hud.s.h / cam.h;
      const { player: p } = sim.s;
      const x = cam.sx(p.x, p.y) * k;
      // The middle of his body.
      const y = cam.sy(p.x, p.y, 13) * k;
      const beside = thumbs.filter(b => b[1] < y + 15 && b[3] > y - 25);
      const left = Math.max(0, ...beside.filter(b => b[2] < x).map(b => b[2]));
      const right = Math.min(hud.s.w, ...beside.filter(b => b[0] > x).map(b => b[0]));
      const at = `${w}x${h} ${leftHanded ? 'left' : 'right'}`;
      expect(Math.abs(x - (left + right) / 2), at).toBeLessThan((right - left) * 0.2);
      // From below somebody shows his head first, so a little less room is enough there.
      const south = slots[1] - 20 - y;
      expect(south, at).toBeGreaterThan(hud.s.h * 0.3);
      expect(cam.offY, at).toBeLessThan(0);
    }
  });

  it('shows every sign at the rim beside the words and the buttons, from wherever they come', () => {
    for (const [w, h, dpr, leftHanded] of PHONES)
      for (let k = 0; k < 16; k++) {
        const way = (k / 16) * Math.PI * 2;
        const { sim, hud, view } = phone(w, h, dpr, leftHanded);
        const { player: p } = sim.s;
        const words: Box[] = [[hud.s.w * 0.3, 4, hud.s.w * 0.7, 26]];
        hud.draw({ ...view, words });
        const before = hud.s.px.slice();
        sim.s.night.waves = [{ at: 0, budget: 10, ways: [way], state: 1 }];
        spawnZombie(sim, p.x + Math.cos(way) * 255, p.y + Math.sin(way) * 255, 'walker', ZState.Chase);
        hud.draw({ ...view, words });
        const { signs, goal } = hud.rooms!;
        const taken = [...signs.slice(1), ...words, ...view.bow!, ...(goal ? [goal] : [])];
        const under: string[] = [];
        let shown = 0;
        hud.s.px.forEach((c, i) => {
          if (c === before[i]) return;
          const [x, y] = [i % hud.s.w, Math.floor(i / hud.s.w)];
          // The glow of the rim itself lies under everything.
          if (Math.min(x, y, hud.s.w - 1 - x, hud.s.h - 1 - y) < 9) return;
          shown++;
          if (taken.some(b => touch([x, y, x + 1, y + 1], b))) under.push(`${x},${y}`);
        });
        const at = `${w}x${h}, ${k}`;
        // The word about the wave beside the clock changes as well.
        expect(shown, at).toBeGreaterThan(80);
        expect(under, at).toEqual([]);
      }
  });

  it('names whoever stands under the goal or a button as if he were out of the picture', () => {
    const { sim, hud, cam, view } = phone(390, 664, 3, false);
    const { player: p, zombies: z } = sim.s;
    // The first evening has two lines of words at the upper rim.
    sim.s.t = DAY.dawn + 4000;
    sim.s.story.quest = QUEST_IDS.indexOf('night');
    hud.draw(view);
    const plate = hud.rooms!.goal!;
    const dot = hud.s.h / cam.h;
    const eyes = (x: number, y: number): number => {
      z.n = 0;
      hud.draw(view);
      const before = hud.s.px.slice();
      // The place in the world whose picture lies at this point of the display.
      const [u, v] = [x / dot - cam.w / 2 - cam.offX, (y / dot - cam.h / 2 - cam.offY + 10) / TILT];
      const at = { x: p.x + u * cam.cos + v * cam.sin, y: p.y + v * cam.cos - u * cam.sin };
      spawnZombie(sim, at.x, at.y, 'walker', ZState.Chase);
      hud.draw(view);
      return hud.s.px.reduce((n, c, i) => n + (c === before[i] ? 0 : 1), 0);
    };
    const middle = (plate[0] + plate[2]) / 2;
    expect(eyes(middle, (plate[1] + plate[3]) / 2)).toBeGreaterThan(20);
    expect(eyes(middle, plate[3] + 40)).toBe(0);
  });

  it('keeps every sign of need out of the way of the goal when it stands up', () => {
    const [w, h, dpr] = [390, 844, 3];
    const { sim, hud, view } = phone(w, h, dpr, false);
    const { player: p } = sim.s;
    view.bow = [
      ...view.bow!,
      ...CORNER.map(id => rect(touchLayout({ w, h, dpr, dot: 2, inset: none }, 1, false).spots[id], view.css)),
    ];
    const taken = (): { bars: Box; goal: Box } => {
      hud.draw(view);
      return { bars: hud.rooms!.signs[1], goal: hud.rooms!.goal! };
    };
    const calm = taken();
    // Four of them stand beside the bars and cost no height, all seven take a second row.
    Object.assign(p, { water: 10, food: 10, sleep: 10, infection: 40 });
    const four = taken();
    expect([four.bars[3], four.goal[1]]).toEqual([calm.bars[3], calm.goal[1]]);
    expect(four.bars[2]).toBeGreaterThan(calm.bars[2] + 50);
    Object.assign(p, { bleed: 3, wet: 90, dark: 1e6 });
    const all = taken();
    expect(all.bars[3]).toBeGreaterThan(four.bars[3]);
    for (const { bars, goal } of [calm, four, all]) expect(touch(bars, goal)).toBe(false);
  });
});
