import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../../src/app/settings.ts';
import { def, SOUND_IDS, type SoundId } from '../../src/audio/bank.ts';
import { CAPTION_KEYS, CaptionDesk } from '../../src/audio/captions.ts';
import { Ducker } from '../../src/audio/duck.ts';
import { HEARD, SILENT } from '../../src/audio/events.ts';
import { Sound } from '../../src/audio/index.ts';
import { stepOn, THROATS } from '../../src/audio/materials.ts';
import { telling, turned, type UiSound } from '../../src/audio/menus.ts';
import { Mixer } from '../../src/audio/mixer.ts';
import { NONE, pick, type Playing } from '../../src/audio/pool.ts';
import { dread, pulse, workOf } from '../../src/audio/self.ts';
import { cutoffAt, levelAt, locate, panOf, sideOf, WALL } from '../../src/audio/space.ts';
import { Memory } from '../../src/audio/stage.ts';
import { Store, type Held } from '../../src/audio/store.ts';
import { Voices } from '../../src/audio/voices.ts';
import { ZOMBIE_KINDS } from '../../src/data/zombies.ts';
import { sound as en } from '../../src/i18n/en/sound.ts';
import { sound as tr } from '../../src/i18n/tr/sound.ts';
import { Ev, type EvCode } from '../../src/sim/bus.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZState } from '../../src/sim/state.ts';
import { Ground, TILE } from '../../src/world/grid.ts';
import { HOUSE, place, testSim, testWorld } from '../helpers.ts';

describe('space', () => {
  it('hears the world the way the camera sees it', () => {
    const ear = { x: 100, y: 100, angle: 0 };
    expect(sideOf(locate(ear, 200, 100).u, locate(ear, 200, 100).v)).toBe('right');
    expect(sideOf(locate(ear, 100, 0).u, locate(ear, 100, 0).v)).toBe('up');
    // A quarter turn of the camera carries the east to the bottom of the screen.
    ear.angle = Math.PI / 2;
    const at = { ...locate(ear, 200, 100) };
    expect(sideOf(at.u, at.v)).toBe('down');
    expect(panOf(at.u)).toBeCloseTo(0, 5);
    expect(at.d).toBeCloseTo(100, 5);
    // And the north to the right.
    expect(sideOf(locate(ear, 100, 0).u, locate(ear, 100, 0).v)).toBe('right');
  });

  it('never puts a sound into one ear alone', () => {
    expect(panOf(5000)).toBeLessThan(1);
    expect(panOf(-5000)).toBeGreaterThan(-1);
    expect(panOf(120)).toBeGreaterThan(panOf(40));
  });

  it('grows quieter and duller with distance, alarms later than the rest', () => {
    let last = Infinity;
    for (let d = 0; d <= 400; d += 20) {
      const level = levelAt(d, 400);
      expect(level).toBeLessThan(last);
      expect(levelAt(d, 400, true)).toBeGreaterThanOrEqual(level);
      last = level;
    }
    expect(levelAt(0, 400)).toBe(1);
    expect(levelAt(400, 400)).toBe(0);
    expect(levelAt(9999, 0)).toBe(1);
    expect(cutoffAt(390, 400)).toBeLessThan(2000);
    expect(cutoffAt(0, 400)).toBeGreaterThan(12000);
  });
});

describe('who gets a voice', () => {
  const v = (id: SoundId, rank: number, level: number, born: number, busy = true): Playing => ({
    busy,
    id,
    rank,
    level,
    born,
  });

  it('takes a free one first', () => {
    expect(pick([v('crow', 10, 1, 0), v('crow', 10, 1, 0, false)], 'pistol', 85, 1, 3)).toBe(1);
  });

  it('takes it from the least important, and from nobody who matters more', () => {
    const all = [v('scream', 97, 1, 0), v('crow', 10, 0.4, 1), v('walkerIdle', 40, 0.8, 2)];
    expect(pick(all, 'pistol', 85, 1, 3)).toBe(1);
    expect(pick(all, 'crow', 5, 0.1, 9)).toBe(NONE);
  });

  it('lets only so many of one kind sound, and gives up the faintest', () => {
    const all = [v('walkerIdle', 40, 0.9, 0), v('walkerIdle', 40, 0.2, 1), v('crow', 1, 0, 0, false)];
    expect(pick(all, 'walkerIdle', 40, 0.6, 2)).toBe(1);
    expect(pick(all, 'walkerIdle', 40, 0.1, 2)).toBe(NONE);
  });
});

describe('ducking', () => {
  it('goes to the deepest press, holds, and comes back', () => {
    const d = new Ducker();
    d.press('music', -5, 0, 0.01, 0.1, 0.4);
    d.press('music', -10, 0, 0.04, 0.5, 0.6);
    expect(d.level('music', 0.3)).toBe(-10);
    expect(d.level('music', 0.84)).toBeCloseTo(-5, 0);
    expect(d.level('music', 2)).toBe(0);
    expect(d.level('air', 0.1)).toBe(0);
  });

  it('is held by rapid fire instead of piling up', () => {
    const d = new Ducker();
    for (let t = 0; t < 3; t += 0.09) {
      d.press('air', -6, t, 0.01, 0.12, 0.4);
      expect(d.level('air', t + 0.05)).toBeCloseTo(-6, 5);
    }
  });
});

describe('captions', () => {
  const none = new Float32Array(4);
  const meadow = testWorld();
  /** A desk with the player at 800, 800. `at` moves its clock. */
  const setup = () => {
    const desk = new CaptionDesk();
    const at = (clock: number): CaptionDesk => {
      desk.begin(clock, 0, 800, 800, meadow, none, none);
      return desk;
    };
    return { desk, at, keys: () => desk.standing.map(c => c.key) };
  };

  it('says what, where and how far', () => {
    const { desk, at } = setup();
    at(1).hear('scream', 1300, 800, 900);
    expect(desk.standing).toEqual([
      expect.objectContaining({ key: 'sub.scream', angle: 0, near: false, far: true }),
    ]);
    at(5).hear('fuseBlow', 720, 800, 400);
    expect(desk.standing[0]).toMatchObject({ key: 'sub.fuse', near: true, far: false, behind: false });
    expect(desk.standing[0].angle).toBeCloseTo(Math.PI, 5);
    at(9).hear('heart', 0, 0, 0);
    expect(desk.standing).toEqual([expect.objectContaining({ key: 'sub.heart', angle: null, near: false })]);
    expect(at(12).standing).toEqual([]);
  });

  it('names every side of one alarm', () => {
    const { desk, at } = setup();
    at(5);
    for (const u of [-600, 600]) desk.point('horde', 90, 4, 800 + u, 800);
    expect(desk.standing.map(c => Math.round(c.angle!))).toEqual([3, 0]);
  });

  it('stays readable in a crowd, but lets danger through', () => {
    const { desk, at, keys } = setup();
    const seen = new Set<object>();
    for (let f = 0; f < 60 * 60; f++) {
      at(f / 60);
      for (const id of ['walkerIdle', 'runnerIdle', 'hitWood', 'lunge', 'crawlerIdle'] as const)
        desk.hear(id, 680 + (f % 7) * 40, 1000, 600);
      for (const c of desk.standing) seen.add(c);
      expect(desk.standing.length).toBeLessThanOrEqual(2);
    }
    expect(seen.size).toBeGreaterThan(8);
    expect(seen.size).toBeLessThan(40);
    at(400).hear('walkerIdle', 900, 800, 400);
    at(400.05).hear('scream', 900, 800, 400);
    at(400.1).hear('fuseBlow', 900, 800, 400);
    expect(keys()).toEqual(['sub.groan', 'sub.scream']);
  });

  it('says only what is dangerous when asked to', () => {
    const { desk, at, keys } = setup();
    desk.all = false;
    const said = (['owl', 'generatorStart', 'doorOpen', 'walkerIdle', 'hitWood', 'glassBreak'] as const).flatMap(
      (id, k) => {
        at(k * 10).hear(id, 1000, 800, 400);
        return keys();
      },
    );
    expect(said).toEqual(['sub.groan', 'sub.bang', 'sub.glassBreak']);
  });

  it('has words for every alarm, in both languages', () => {
    expect(Object.keys(tr).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(tr).sort()).toEqual([...CAPTION_KEYS].sort());
    for (const id of SOUND_IDS) {
      if (def(id).bus !== 'alarm') continue;
      const { at, keys } = setup();
      at(0).hear(id, 900, 800, 400);
      expect(keys(), id).toHaveLength(1);
    }
    for (const text of Object.values(tr)) expect(text).not.toMatch(/[–—]| - /);
  });
});

describe('menus', () => {
  it('make one sound of whatever happens at once', () => {
    expect(turned(['bag'], [])).toBe('open');
    expect(turned([], ['bag'])).toBe('close');
    expect(turned(['map'], ['bag'])).toBe('page');
    // Drawn again in another language.
    expect(turned(['settings'], ['settings'])).toBeNull();
    // The motif for the end has the floor for itself.
    expect(turned(['death'], ['bag'])).toBeNull();
    expect((['move', 'open', 'ok'] as const).reduce<UiSound | null>(telling, null)).toBe('open');
  });
});

describe('events', () => {
  it('are all heard, or named as silent', () => {
    for (const [name, code] of Object.entries(Ev) as [string, EvCode][])
      expect(Boolean(HEARD[code]) !== SILENT.has(code), name).toBe(true);
  });

  it('find a sound for every ground and every kind of the dead', () => {
    for (const g of Object.values(Ground)) expect(SOUND_IDS).toContain(stepOn(g, false));
    expect(stepOn(Ground.Asphalt, true)).toBe('stepSnow');
    expect(new Set(ZOMBIE_KINDS.map(k => THROATS[k].idle)).size).toBe(ZOMBIE_KINDS.length);
  });

  it('are counted, so that a crowd is not a chorus', () => {
    const m = new Memory();
    expect([m.once(1, 5, 2), m.once(2, 5, 2), m.once(2, 6, 2), m.once(3, 5, 2)]).toEqual([true, false, true, true]);
    expect([m.turn(1), m.turn(1), m.turn(1), m.turn(1.1)]).toEqual([0, 1, 2, 0]);
  });

  it('say in one line that a wave comes from everywhere', () => {
    const lines = (ways: number[]) => {
      const sim = testSim();
      const { x, y } = sim.s.player;
      sim.s.night.waves = [{ at: 0, budget: 1, ways, state: 1 }];
      for (const a of ways) sim.bus.emit(Ev.WaveWarn, x + 500 * Math.cos(a), y + 500 * Math.sin(a), a, 1, 1);
      const sound = new Sound(defaultSettings('tr'));
      sound.update(sim, 1 / 60, { x, y, angle: 0 });
      return sound.captions().map(c => [c.key, c.angle === null]);
    };
    expect(lines([0, Math.PI])).toEqual([
      ['sub.horde', false],
      ['sub.horde', false],
    ]);
    expect(lines([0, 1, 2, 3, 4])).toEqual([['sub.hordeAll', true]]);
  });

  it('turn work into the right noises', () => {
    const action = { kind: 'deed:search', id: 0, t: 0, total: 3, slot: 0 };
    expect(workOf(action, '')?.[0][0]).toBe('rummage');
    expect(workOf({ ...action, kind: 'deed:refit' }, 'act.pourFuel')?.[0][0]).toBe('pour');
    // Every blow of the axe is announced, so nothing runs beside it.
    expect(workOf({ ...action, kind: 'deed:chop' }, '')).toBeNull();
    expect(workOf({ ...action, kind: 'deed:pet' }, '')?.[0][0]).toBe('purr');
  });

  it('let the heart be heard in fear and at the end of one’s strength', () => {
    expect(pulse(100, 100, false, 0)).toBe(0);
    expect(pulse(30, 100, false, 0)).toBeGreaterThan(70);
    expect(pulse(5, 100, false, 0)).toBeGreaterThan(pulse(25, 100, false, 0));
    expect(pulse(100, 100, true, 40)).toBeGreaterThan(80);
    // Fear lets go in between.
    expect(dread(4.5)).toBe(1);
    expect([dread(0), dread(9), dread(20)]).toEqual([0, 0, 0]);
  });
});

// ---- A desk without a sound card ---------------------------------------------------------------------

interface Fake {
  currentTime: number;
  made: number;
  stopped: number;
}

function fakeContext(): Fake & BaseAudioContext {
  const param = () => ({
    value: 0,
    setValueAtTime: () => undefined,
    setTargetAtTime: () => undefined,
    cancelScheduledValues: () => undefined,
  });
  const ctx = { currentTime: 0, made: 0, stopped: 0, state: 'running', destination: {} };
  const node = (): object => {
    ctx.made++;
    const self = {
      connect: (to: object) => to,
      disconnect: () => undefined,
      start: () => undefined,
      stop: () => void ctx.stopped++,
    };
    for (const k of [
      'gain',
      'pan',
      'frequency',
      'Q',
      'playbackRate',
      'threshold',
      'knee',
      'ratio',
      'attack',
      'release',
    ])
      Object.assign(self, { [k]: param() });
    return self;
  };
  for (const k of ['Gain', 'BiquadFilter', 'StereoPanner', 'BufferSource', 'DynamicsCompressor'])
    Object.assign(ctx, { [`create${k}`]: node });
  return ctx as unknown as Fake & BaseAudioContext;
}

class FullStore extends Store {
  override pick(): Held {
    return { buffer: { duration: 0.5 } as AudioBuffer, gain: 0.5 };
  }
}

describe('voices', () => {
  const world = testWorld();
  const nowhere = new Float32Array(4);
  const setup = (limit: number, x = 800, y = 800) => {
    const ctx = fakeContext();
    const words = new CaptionDesk();
    const voices = new Voices(new FullStore(), words, limit);
    voices.attach(new Mixer(ctx));
    const frame = (act: () => void): void => {
      ctx.currentTime += 1 / 60;
      voices.begin(ctx.currentTime, { x, y, angle: 0 }, x, y, world, nowhere, nowhere);
      act();
      voices.settle();
    };
    return { ctx, voices, words, frame };
  };

  it('never uses more than it has, and reuses its strips', () => {
    const { ctx, voices, frame } = setup(24);
    const ids = SOUND_IDS.filter(id => !def(id).loop);
    for (let f = 0; f < 1200; f++)
      frame(() => {
        for (let k = 0; k < 6; k++) voices.play(ids[(f * 7 + k * 13) % ids.length], 800 + ((f * 31) % 200), 820);
      });
    expect(voices.count()).toBeLessThanOrEqual(24);
    expect(voices.strips()).toBeLessThan(60);
    // Four nodes per strip, one per sound, and the desk itself.
    expect(ctx.made).toBeLessThan(voices.started + voices.strips() * 4 + 40);
    expect(voices.started).toBeGreaterThan(300);
  });

  it('keeps a loop running while it is wanted, and only then', () => {
    const { ctx, voices, frame } = setup(8);
    for (let f = 0; f < 60; f++) frame(() => voices.hold('fireLoop', 3, 820, 800));
    expect(voices.started).toBe(1);
    expect(voices.count()).toBe(1);
    frame(() => undefined);
    expect(voices.count()).toBe(0);
    expect(ctx.stopped).toBe(1);
  });

  it('does not play what is out of reach', () => {
    const { voices, frame } = setup(8);
    frame(() => expect(voices.play('stepHard', 3000, 800)).toBe(false));
    expect(voices.started).toBe(0);
  });

  it('hears less through a wall, and says so', () => {
    // In the middle of the house; its west wall stands between, the road in the south is just as far.
    const x = (HOUSE.x + HOUSE.w / 2) * TILE;
    const y = (HOUSE.y + HOUSE.l / 2) * TILE;
    const { range } = def('walkerIdle');
    const { voices, words, frame } = setup(8, x, y);
    frame(() => voices.play('walkerIdle', x - 100, y));
    expect(words.standing[0].behind).toBe(true);
    frame(() => expect(voices.play('walkerIdle', x - range * WALL.range - 1, y)).toBe(false));
    const open = setup(8);
    open.frame(() => expect(open.voices.play('walkerIdle', 800 - range * WALL.range - 1, 800)).toBe(true));
    expect(open.words.standing[0].behind).toBe(false);
  });

  it('gives a voice up when something more important comes', () => {
    const { voices, frame } = setup(2);
    frame(() => {
      voices.play('crow', 900, 800);
      voices.play('scream', 900, 800);
      voices.play('explosion', 900, 800);
      voices.play('songbird', 900, 800);
    });
    expect(voices.started).toBe(3);
    expect(voices.count()).toBe(2);
  });
});

describe('without any sound', () => {
  it('the engine hears everything, throws nothing and still writes captions', async () => {
    const sound = new Sound(defaultSettings('tr'));
    await sound.unlock();
    const sim = testSim({}, []);
    const { player: p, zombies: z } = sim.s;
    place(sim, 'generator', 98, 108, 0, { powered: true, fuel: 2 });
    place(sim, 'projector', 101, 109, 0, { powered: true });
    for (const [k, kind] of ZOMBIE_KINDS.entries())
      spawnZombie(sim, p.x + 60 + k * 9, p.y + 30, kind, ZState.Chase);
    const lines = new Set<object>();
    for (let f = 0; f < 1800; f++) {
      for (const code of Object.values(Ev))
        if ((f + code * 7) % 90 === 0)
          sim.bus.emit(code, p.x + (f % 200) - 100, p.y + 20, f % z.n, f % 4, f % 3, f % 8);
      sound.update(sim, 1 / 60, { x: p.x, y: p.y, angle: f / 300 });
      sim.bus.clear();
      for (const c of sound.captions()) lines.add(c);
      if (f % 400 === 0) {
        sound.ui('ok');
        sound.suspend();
        sound.resume();
        sound.setVolumes(defaultSettings('en'));
      }
      if (f === 900) sound.scene('menu');
    }
    expect(lines.size).toBeGreaterThan(10);
    expect(sound.stats().started).toBe(0);
    sound.dispose();
  });
});
