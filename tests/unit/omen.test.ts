import { describe, expect, it, vi } from 'vitest';
import { defaultSettings } from '../../src/app/settings.ts';
import { Sound } from '../../src/audio/index.ts';
import { LIGHT_RULE, ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { Camera } from '../../src/render/camera.ts';
import { Cast } from '../../src/render/actors/cast.ts';
import { Folk } from '../../src/render/actors/folk.ts';
import { Guests } from '../../src/render/actors/guests.ts';
import { Library } from '../../src/render/actors/library.ts';
import { Decals } from '../../src/render/fx/decals.ts';
import { Particles } from '../../src/render/fx/particles.ts';
import { Ev } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { openSim } from '../../src/sim/create.ts';
import { happenings } from '../../src/sim/happenings.ts';
import { omenOf } from '../../src/sim/happenings/omen.ts';
import { step } from '../../src/sim/index.ts';
import { isIndoors, lightSeen } from '../../src/sim/light.ts';
import type { Sim } from '../../src/sim/sim.ts';
import type { GameState } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { nightTime } from '../../src/sim/waves.ts';
import { TILE } from '../../src/world/grid.ts';
import { place, testSim, testWorld } from '../helpers.ts';

const SYSTEMS = [clock, happenings];
const WAVE = [8, 41, 74, 107, 140];
const LINE = 'say.shepherdFar';

/** A ninth night on the test meadow; every wave comes from the east. */
function night(more: Parameters<typeof testSim>[0] = {}): Sim {
  const sim = testSim({ day: 9, ...more }, SYSTEMS);
  sim.s.t = NIGHT_START + 1;
  sim.s.night.waves = WAVE.map(at => ({ at, budget: 0.2, ways: [0], state: 0 }));
  return sim;
}

interface Seen {
  /** Seconds after nightfall at which he came and went, NaN if he did not. */
  came: number;
  went: number;
  bells: { x: number; y: number }[];
}

/** Lets the night go on up to a second of it, or as long as `until` says no. */
function watch(sim: Sim, to: number, until?: (sim: Sim) => boolean): Seen {
  const { s, bus } = sim;
  const seen: Seen = { came: NaN, went: NaN, bells: [] };
  while (nightTime(s) < to && !until?.(sim)) {
    for (const w of s.night.waves) if (nightTime(s) >= w.at) w.state = 2;
    step(sim, SYSTEMS);
    const he = omenOf(sim);
    if (he && he.gone < 1 && Number.isNaN(seen.came)) seen.came = nightTime(s);
    if (!Number.isNaN(seen.came) && Number.isNaN(seen.went) && (!he || he.gone >= 1)) seen.went = nightTime(s);
    for (let e = 0; e < bus.n; e++) if (bus.type[e] === Ev.Bell) seen.bells.push({ x: bus.x(e), y: bus.y(e) });
    bus.clear();
  }
  return seen;
}

const stands = (sim: Sim): boolean => omenOf(sim) !== undefined;
const lines = (s: GameState): number => s.news.filter(n => n.key === LINE).length;

describe('the Shepherd in the ninth night', () => {
  it('stands once in the dark on the side of the next wave and rings his bell three times', () => {
    const sim = night();
    const { s } = sim;
    watch(sim, 170, stands);
    const at = { ...omenOf(sim)! };
    expect(nightTime(s)).toBeGreaterThan(WAVE[1]);
    expect(nightTime(s)).toBeLessThan(WAVE[2]);
    const [dx, dy] = [at.x - s.player.x, at.y - s.player.y];
    expect(Math.hypot(dx, dy)).toBeGreaterThan(150);
    expect(Math.hypot(dx, dy)).toBeLessThan(180);
    expect(Math.abs(Math.atan2(dy, dx))).toBeLessThan(0.7);
    expect(isIndoors(sim, at.x, at.y)).toBe(false);
    expect(lightSeen(sim, at.x, at.y)).toBeLessThan(LIGHT_RULE.dark);

    const from = nightTime(s);
    const seen = watch(sim, 170);
    expect(seen.went - from).toBeGreaterThan(8.5);
    expect(seen.went - from).toBeLessThan(10.5);
    expect(seen.bells).toHaveLength(3);
    for (const b of seen.bells) expect([b.x, b.y]).toEqual([at.x, at.y]);
    expect(lines(s)).toBe(1);
    // Nothing to shoot at, and nothing left of him.
    const him = ZOMBIE_KINDS.indexOf('shepherd');
    expect(s.zombies.kind.some((k, i) => k === him && s.zombies.alive[i] === 1)).toBe(false);
    expect(omenOf(sim)).toBeUndefined();
  });

  it('does not come again in a game that was saved while he stood there', () => {
    const sim = night();
    watch(sim, 170, stands);
    const again = openSim(structuredClone(sim.s), testWorld(), SYSTEMS, false);
    expect(watch(again, 170).came).toBeNaN();
    expect(lines(again.s)).toBe(1);
  });

  it('belongs to the ninth night of the story and to no other', () => {
    for (const other of [{ day: 8 }, { day: 10 }, { mode: 'endless' as const }]) {
      const sim = night(other);
      expect(watch(sim, 170).came).toBeNaN();
      expect(lines(sim.s)).toBe(0);
    }
  });

  it('waits until the player is outdoors near his base, but not for ever', () => {
    const inside = night();
    inside.s.player.y = 103 * TILE;
    expect(watch(inside, 170).came).toBeGreaterThan(WAVE[3] - 12);
    const away = night();
    away.s.base.x += 900;
    expect(watch(away, 170).came).toBeGreaterThan(WAVE[3] - 12);
    const later = night();
    later.s.player.y = 103 * TILE;
    watch(later, 60);
    later.s.player.y = 108.5 * TILE;
    expect(watch(later, 170).came).toBeLessThan(62);
  });

  it('is gone as soon as somebody comes near or light falls on him, and the bell rings on in the dark', () => {
    const met = night();
    watch(met, 170, stands);
    met.s.player.x += 40;
    const from = nightTime(met.s);
    const seen = watch(met, 170);
    expect(seen.went - from).toBeLessThan(1);
    expect(seen.bells).toHaveLength(3);

    const lit = night();
    watch(lit, 170, stands);
    const { x, y } = omenOf(lit)!;
    place(lit, 'projector', Math.floor(x / TILE) - 6, Math.floor(y / TILE), 0, { powered: true, angle: 0 });
    const since = nightTime(lit.s);
    expect(watch(lit, 170).went - since).toBeLessThan(1);
  });

  it('looks for another place when a lamp shines on the first one', () => {
    const dark = night();
    watch(dark, 170, stands);
    const first = { ...omenOf(dark)! };
    const lit = night();
    place(lit, 'projector', Math.floor(first.x / TILE) - 6, Math.floor(first.y / TILE), 0, {
      powered: true,
      angle: 0,
    });
    watch(lit, 170, stands);
    const at = { ...omenOf(lit)! };
    expect(at).not.toMatchObject({ x: first.x, y: first.y });
    expect(lightSeen(lit, at.x, at.y)).toBeLessThan(LIGHT_RULE.dark);
    const since = nightTime(lit.s);
    expect(watch(lit, 170).went - since).toBeGreaterThan(8.5);
  });

  it('is in the picture while he stands there', () => {
    const sim = night();
    const { player: p } = sim.s;
    const cam = new Camera();
    cam.follow(p.x, p.y, 0, 0, 0, true);
    const lib = new Library();
    const guests = new Guests(lib, new Folk(lib), new Particles(new Decals()));
    // Somebody else may walk through the picture, a fox for instance, so only his own place counts.
    const figuresAt = (at: { x: number; y: number }): number => {
      const cast = new Cast(sim.world);
      const add = vi.spyOn(cast, 'add');
      guests.draw(sim, cast, cam, 1, 0, 1 / 60);
      return add.mock.calls.filter(([, , x, y]) => x === at.x && y === at.y).length;
    };
    watch(sim, 170, stands);
    const { x, y } = omenOf(sim)!;
    expect(figuresAt({ x, y })).toBe(1);
    watch(sim, 170);
    expect(figuresAt({ x, y })).toBe(0);
  });

  it('is heard from where he stands, with words on the screen', () => {
    const sim = night();
    watch(sim, 170, stands);
    const { x, y } = omenOf(sim)!;
    const { player: p } = sim.s;
    sim.bus.emit(Ev.Bell, x, y, 1);
    const sound = new Sound(defaultSettings('tr'));
    sound.update(sim, 1 / 60, { x: p.x, y: p.y, angle: 0 });
    const words = sound.captions().find(c => c.key === 'sub.bell');
    expect(words?.angle).toBeCloseTo(Math.atan2(y - p.y, x - p.x), 1);
  });
});
