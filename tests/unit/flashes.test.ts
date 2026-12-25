import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../src/app/settings.ts';
import { Rng } from '../../src/core/rng.ts';
import { DAY, TICKS } from '../../src/data/game.ts';
import { WEAPON_IDS, type WeaponId } from '../../src/data/weapons.ts';
import { Flares } from '../../src/render/flares.ts';
import type { LightMap } from '../../src/render/lightmap.ts';
import { Stage, Stock, type StageView } from '../../src/render/stage.ts';
import { Ev } from '../../src/sim/bus.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { place, testSim } from '../helpers.ts';

const FRAMES = 60;
/** Snow gives back more of a light than anything else on the ground. */
const SNOW = 0.92;
const stock = new Stock();

const linear = Float64Array.from({ length: 256 }, (_, v) => ((v / 255 + 0.055) / 1.055) ** 2.4);

/** Goes up and down by a tenth of full brightness, as the web accessibility guidelines count a flash. */
class Eye {
  readonly ups: number[] = [];
  private low = 1;
  private high = 0;
  private rising = false;

  see(v: number, frame: number): void {
    if (this.rising) {
      this.high = Math.max(this.high, v);
      if (this.high - v < 0.1 || v >= 0.8) return;
      this.rising = false;
      this.low = v;
    } else {
      this.low = Math.min(this.low, v);
      if (v - this.low < 0.1 || this.low >= 0.8) return;
      this.rising = true;
      this.high = v;
      this.ups.push(frame);
    }
  }

  /** The most flashes that begin within any one second. */
  worst(): number {
    return Math.max(0, ...this.ups.map((from, k) => this.ups.slice(k).filter(f => f < from + FRAMES).length));
  }
}

/** Draws some seconds of night and looks at the light on snow in many places. Returns the worst of them. */
function watch(flash: boolean, seconds: number, happen: (sim: Sim, frame: number) => void): number {
  const sim = testSim({ day: 5 });
  const { s } = sim;
  s.t = DAY.dawn + DAY.day + DAY.dusk + 40 * TICKS;
  const stage = new Stage(sim, stock);
  stage.resize(160, 90);
  const lm = Reflect.get(stage, 'map') as LightMap;
  const view: StageView = {
    settings: { ...defaultSettings(), flash, shake: false },
    calm: false,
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
  const eyes = new Map<number, Eye>();
  for (let k = 0; k < seconds * FRAMES; k++) {
    sim.bus.clear();
    happen(sim, k);
    stage.draw(view, 1, 1 / FRAMES);
    const { sky, flash: bolt } = stage.sky.mood;
    const on = (ambient: number, lamp: number): number =>
      linear[Math.round(Math.min(255, ambient + bolt * 200 + lamp) * SNOW)];
    for (let row = 4; row < lm.rows - 36; row += 4)
      for (let col = 4; col < lm.cols - 4; col += 4) {
        const o = row * lm.cols + col;
        const v = 0.2126 * on(sky[0], lm.R[o]) + 0.7152 * on(sky[1], lm.G[o]) + 0.0722 * on(sky[2], lm.B[o]);
        let eye = eyes.get(o);
        if (!eye) eyes.set(o, (eye = new Eye()));
        eye.see(v, k);
      }
  }
  return Math.max(...[...eyes.values()].map(e => e.worst()));
}

/** `guard` is where a guard stands who fires, counted from the player; without him the player does. */
const shoot = (sim: Sim, weapon: WeaponId, guard = 0): void => {
  const { player: p } = sim.s;
  sim.bus.emit(Ev.Shot, p.x + guard, p.y, WEAPON_IDS.indexOf(weapon), 0.4, 0, guard === 0 ? 0 : 1);
};

/** Everything that can light up, all at once and more often than it ever happens in a game. */
function chaos(): (sim: Sim, frame: number) => void {
  const rng = new Rng(4, 'flashes');
  return (sim, frame) => {
    const { s, bus, world } = sim;
    const { player: p } = s;
    if (frame === 0) {
      place(sim, 'projector', Math.floor(p.x / 16) - 4, Math.floor(p.y / 16) + 1, 0, { powered: true });
      s.story.flags.flicker = 1;
      for (let k = 0; k < 40; k++) world.lamps.push({ x: p.x + 40, y: p.y + 20, prop: 1000 + k });
    }
    const far = (): number => rng.range(-60, 60);
    if (frame % 300 < 90 && frame % 4 === 0) shoot(sim, 'flamer');
    else if (frame % 300 > 200 && frame % 6 === 0) shoot(sim, 'smg');
    for (const [weapon, guard] of [
      ['pistol', -60],
      ['pistol', -40],
      ['shotgun', 80],
      ['sniper', -110],
    ] as const)
      if (rng.chance(0.03)) shoot(sim, weapon, guard);
    if (rng.chance(0.04)) bus.emit(Ev.Explosion, p.x + far(), p.y + far(), 90, rng.int(2));
    if (rng.chance(0.02)) bus.emit(Ev.Landed, p.x + far(), p.y + far(), 0);
    const t = (frame % 200) / FRAMES;
    s.sky.flash = t < 0.08 ? t / 0.08 : Math.max(0, 1 - (t - 0.08) / 0.6);
  };
}

describe('flashing light', () => {
  it('comes fewer than three times in a second, however much happens', () => {
    const worst = watch(true, 10, chaos());
    expect(worst).toBeGreaterThan(0);
    expect(worst).toBeLessThan(3);
  });

  it('does not come at all when the player has switched it off', () => {
    expect(watch(false, 10, chaos())).toBe(0);
  });

  it('is a steady glow while a flamethrower burns or a gun fires fast', () => {
    for (const [weapon, every] of [
      ['flamer', 4],
      ['smg', 6],
    ] as const)
      expect(
        watch(true, 3, (sim, k) => {
          if (k % every === 0) shoot(sim, weapon);
        }),
        weapon,
      ).toBeLessThanOrEqual(2);
  });

  it('still comes with a single shot and with a blast', () => {
    expect(watch(true, 2, (sim, k) => void (k === 30 && shoot(sim, 'shotgun')))).toBe(1);
    const blast = (sim: Sim, k: number): void => {
      if (k === 30) sim.bus.emit(Ev.Explosion, sim.s.player.x, sim.s.player.y, 90, 0);
    };
    expect(watch(true, 2, blast)).toBe(1);
  });

  it('belongs to a lamp that dips from the moment it goes dark until it has come back', () => {
    const f = new Flares();
    f.step(5);
    expect(f.ask()).toBe(true);
    // The shot of this very moment has sunk before the lamp comes back, so the two are not one flash.
    expect(f.blink(1, true, 0.2)).toBe(true);
    f.step(0.1);
    expect(f.ask()).toBe(false);
    // Counted from its return, not from the beginning of the dark.
    f.step(1);
    expect(f.ask()).toBe(true);
    f.step(0.1);
    expect(f.ask()).toBe(false);
    f.step(0.1);
    expect(f.ask()).toBe(true);
  });

  it('is counted over all sources together', () => {
    const f = new Flares();
    const rng = new Rng(9, 'flares');
    const begun: number[] = [];
    let lit = false;
    for (let k = 0; k < 600; k++) {
      f.step(1 / FRAMES);
      const blink = f.blink(1, k % 40 < 6);
      if (rng.chance(0.1) && f.ask(0.5)) begun.push(k);
      if (rng.chance(0.1) && f.ask()) begun.push(k);
      if (blink && !lit) begun.push(k);
      lit = blink;
    }
    // Two in neighbouring pictures are one flash for the eye.
    const flashes = begun.filter((k, i) => i === 0 || k - begun[i - 1] > 1);
    for (const from of flashes) expect(flashes.filter(k => k >= from && k < from + FRAMES).length).toBeLessThan(3);
    expect(flashes.length).toBeGreaterThan(14);
  });
});
