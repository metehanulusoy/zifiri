import { beforeAll, describe, expect, it } from 'vitest';
import { defaultSettings } from '../../src/app/settings.ts';
import { DAY } from '../../src/data/game.ts';
import { TURNS } from '../../src/render/camera.ts';
import type { Box } from '../../src/render/hud/edges.ts';
import { touch } from '../../src/render/hud/places.ts';
import { Stage, Stock, type StageView } from '../../src/render/stage.ts';
import { inReach } from '../../src/sim/combat.ts';
import { Btn } from '../../src/sim/input.ts';
import { bringHome } from '../../src/sim/people/roster.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { TILE } from '../../src/world/grid.ts';
import { HOUSE, run, testSim } from '../helpers.ts';

const stock = new Stock();
const view: StageView = {
  settings: { ...defaultSettings(), shake: false },
  calm: true,
  leadX: 0,
  leadY: 0,
  quality: 0,
  plan: null,
  key: 'E',
  text: 1,
  menu: null,
  aim: null,
  fire: 0,
};
const [W, H] = [480, 270];
const MIDDLE = { x: (HOUSE.x + HOUSE.w / 2) * TILE, y: (HOUSE.y + HOUSE.l / 2) * TILE };
const COLOURS = { hunts: 0xff6a55, seeks: 0xc9c3ea, roams: 0x9a92b4, friend: 0x8dbb66 };

/** A meadow at noon with nobody on it but the player, who stands so many pixels to the right of the house. */
function scene(turn: number, right = 78): { sim: Sim; stage: Stage; behind: (more: number) => [number, number] } {
  const sim = testSim();
  const { s } = sim;
  s.t = DAY.dawn + DAY.day / 2;
  // Past the first seconds, in which a word stands over the head of the player.
  s.tick = DAY.dawn;
  s.zombies.alive.fill(0);
  const stage = new Stage(sim, stock);
  stage.resize(W, H);
  stage.look(turn);
  const a = -stage.cam.angle;
  const [x, y] = [MIDDLE.x + Math.cos(a) * right, MIDDLE.y + Math.sin(a) * right];
  Object.assign(s.player, { x, y, px: x, py: y });
  // Straight away from the eye, out of the house and a few pixels further.
  const [ux, uy] = [Math.cos(a - Math.PI / 2), Math.sin(a - Math.PI / 2)];
  const out = Math.min((HOUSE.w * TILE) / 2 / Math.abs(ux), (HOUSE.l * TILE) / 2 / Math.abs(uy));
  return { sim, stage, behind: more => [MIDDLE.x + ux * (out + more), MIDDLE.y + uy * (out + more)] };
}

function draw(stage: Stage): void {
  for (let k = 0; k < 4; k++) stage.draw(view, 1, 0);
}

/** So many pixels of the picture have this colour, give or take what the air does to it. */
function count(stage: Stage, colour: number): number {
  const [r, g, b] = [colour >> 16, (colour >> 8) & 255, colour & 255];
  const near = (c: number): boolean =>
    Math.abs((c & 255) - r) + Math.abs(((c >> 8) & 255) - g) + Math.abs(((c >> 16) & 255) - b) < 24;
  return stage.out.px.reduce((n, c) => n + (near(c) ? 1 : 0), 0);
}

describe('whoever stands behind a roof', () => {
  // The first picture bakes the models and takes a while.
  beforeAll(() => draw(scene(0).stage));

  it('is shown in the colour of what he wants, from every side', () => {
    const wants = [
      [ZState.Chase, COLOURS.hunts],
      [ZState.Investigate, COLOURS.seeks],
      [ZState.Wander, COLOURS.roams],
    ] as const;
    for (let turn = 0; turn < TURNS; turn++) {
      const [state, colour] = wants[turn % wants.length];
      const { sim, stage, behind } = scene(turn);
      draw(stage);
      const before = count(stage, colour);
      spawnZombie(sim, ...behind(9), 'walker', state);
      draw(stage);
      expect(stage.behind.shown, `side ${turn}, state ${state}`).toBe(1);
      // A line around the whole figure has about seventy pixels.
      expect(count(stage, colour) - before, `side ${turn}, state ${state}`).toBeGreaterThan(35);
    }
  });

  it('is green when he is one of us', () => {
    const { sim, stage, behind } = scene(0);
    draw(stage);
    const before = count(stage, COLOURS.friend);
    bringHome(sim, 0, ...behind(9));
    draw(stage);
    expect(stage.behind.shown).toBe(1);
    expect(count(stage, COLOURS.friend) - before).toBeGreaterThan(35);
  });

  it('stays a secret when he sleeps in there, or walks about far away', () => {
    const { sim, stage, behind } = scene(0, 150);
    const i = spawnZombie(sim, MIDDLE.x, MIDDLE.y, 'walker', ZState.Sleep);
    draw(stage);
    expect(stage.behind.shown).toBe(0);
    // The same one on his feet, but further off than seven tiles.
    sim.s.zombies.state[i] = ZState.Wander;
    draw(stage);
    expect(stage.behind.shown).toBe(0);
    sim.s.zombies.state[i] = ZState.Chase;
    draw(stage);
    expect(stage.behind.shown).toBe(1);
    sim.s.zombies.alive[i] = 0;
    // Behind the house one who sleeps on the grass is only known when nothing stands between him and the player.
    spawnZombie(sim, ...behind(9), 'walker', ZState.Sleep);
    draw(stage);
    expect(stage.behind.shown).toBe(0);
  });

  it('is one of the nearest when a whole horde stands there, and our own is never left out', () => {
    const { sim, stage, behind } = scene(0);
    bringHome(sim, 0, ...behind(60));
    draw(stage);
    const before = count(stage, COLOURS.friend);
    const [x, y] = behind(9);
    for (let k = 0; k < 90; k++)
      spawnZombie(sim, x + (k % 10) * 5 - 25, y - Math.floor(k / 10) * 2, 'walker', ZState.Chase);
    draw(stage);
    expect(stage.behind.shown).toBe(48);
    expect(stage.horde.shown).toBe(90);
    expect(count(stage, COLOURS.friend)).toBeGreaterThan(before * 0.5);
    expect(before).toBeGreaterThan(35);
  });

  it('is still shown low in the picture once the screen was turned', () => {
    const { sim, stage, behind } = scene(0);
    // The player has walked on behind the house, so that the other one stands below him in the picture.
    const [x, y] = behind(110);
    Object.assign(sim.s.player, { x, y, px: x, py: y });
    stage.cam.jump(x, y);
    spawnZombie(sim, ...behind(9), 'walker', ZState.Chase);
    draw(stage);
    const lying = count(stage, COLOURS.hunts);
    expect(lying).toBeGreaterThan(35);
    stage.resize(H, W);
    draw(stage);
    expect(stage.behind.shown).toBe(1);
    expect(count(stage, COLOURS.hunts)).toBeGreaterThan(lying * 0.8);
  });

  it('is left alone when he can be seen, or stands in a crowd', () => {
    const { sim, stage } = scene(0);
    const { player: p } = sim.s;
    for (let k = 0; k < 12; k++)
      spawnZombie(sim, p.x + 24 + (k % 4) * 5, p.y + 20 + (k >> 2) * 5, 'walker', ZState.Chase);
    draw(stage);
    expect(stage.horde.shown).toBe(12);
    expect(stage.behind.shown).toBe(0);
  });
});

describe('the offer of a thing in reach', () => {
  it('keeps clear of whoever comes at the player, by a roof or in the open', () => {
    const { sim, stage } = scene(0);
    const { player: p } = sim.s;
    const plate = (): Box => {
      const { x, y, w, h } = stage.signs.plate;
      return [x, y, x + w, y + h];
    };
    p.focus = { kind: 'prop', id: 0, x: p.x, y: p.y - 8, label: 'act.search', arg: '', hold: 1 };
    // How high the words stand over the feet of the player, whatever the camera does.
    const high = (): number => stage.cam.sy(p.x, p.y) - plate()[1];
    draw(stage);
    const own = plate();
    const before = high();
    // One who stands just where the words were.
    const { x, y } = stage.cam.toWorld((own[0] + own[2]) / 2, own[3] + 4);
    spawnZombie(sim, x, y, 'walker', ZState.Chase);
    draw(stage);
    expect(stage.behind.bodies).toHaveLength(1);
    expect(touch(own, stage.behind.bodies[0])).toBe(true);
    expect(touch(plate(), stage.behind.bodies[0])).toBe(false);
    expect(touch(plate(), stage.hero.body!)).toBe(false);
    sim.s.zombies.alive.fill(0);
    for (let k = 0; k < 40; k++) stage.draw(view, 1, 1 / 60);
    expect(Math.abs(high() - before)).toBeLessThan(2);
  });
});

describe('the reach of a blow', () => {
  it('names those whom it will strike, and nobody with a pistol in the hand', () => {
    const sim = testSim();
    const { player: p, zombies: z } = sim.s;
    z.alive.fill(0);
    p.angle = 0;
    p.slots[p.hot] = { id: 'machete', n: 1, q: 1 };
    const spots: [number, number][] = [
      [16, -8],
      [17, 9],
      [60, 0],
      [-18, 0],
    ];
    const all = spots.map(([dx, dy]) => spawnZombie(sim, p.x + dx, p.y + dy, 'walker', ZState.Sleep));
    run(sim, 1);
    const near = [...inReach(sim)].sort((a, b) => a - b);
    expect(near).toEqual(all.slice(0, 2));
    const before = [...z.hp];
    for (let k = 0; k < 40 && z.hp[all[0]] === before[all[0]]; k++) run(sim, 1, { buttons: Btn.Fire });
    expect(all.filter(i => z.hp[i] < before[i])).toEqual(near);
    p.slots[p.hot] = { id: 'pistol', n: 1, q: 1, mag: 5 };
    expect(inReach(sim)).toEqual([]);
  });
});
