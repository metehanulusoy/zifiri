import { describe, expect, it } from 'vitest';
import { ACH_ICON_SIZE, ACH_ICONS } from '../../src/data/ach-icons.ts';
import { ACHIEVEMENT_IDS, ACHIEVEMENTS, COUNTING, type AchievementId } from '../../src/data/achievements.ts';
import { TICKS } from '../../src/data/game.ts';
import { REGION_KEYS } from '../../src/data/regions.ts';
import { WEAPON_IDS } from '../../src/data/weapons.ts';
import { ZOMBIE_KINDS, type ZombieKind } from '../../src/data/zombies.ts';
import { story as en } from '../../src/i18n/en/story.ts';
import { story as tr } from '../../src/i18n/tr/story.ts';
import { MAP, TILE } from '../../src/world/grid.ts';
import { parseIcon } from '../../src/ui/icons/pix.ts';
import { achievements } from '../../src/sim/achievements.ts';
import { Cause, CAUSE_KIND, Ev, HitKind } from '../../src/sim/bus.ts';
import { clock } from '../../src/sim/clock.ts';
import { By, hurtZombie } from '../../src/sim/hurt.ts';
import { createPerson } from '../../src/sim/people/roster.ts';
import { tally } from '../../src/sim/say.ts';
import type { Sim, System } from '../../src/sim/sim.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import { ZFlag, ZState } from '../../src/sim/state.ts';
import { place } from '../helpers.ts';
import { inTown, play, skipTo, type Seen } from './story-kit.ts';

/** What the rest of the game would have done in this tick. */
let act: ((sim: Sim) => void) | null = null;
const stage: System = {
  name: 'stage',
  step(sim) {
    act?.(sim);
  },
};
const SYSTEMS: readonly System[] = [clock, stage, achievements];

const game = (options: Parameters<typeof inTown>[1] = {}): Sim => inTown(SYSTEMS, options);

/** Does something inside of a tick, `times` times. */
function during(sim: Sim, what: (sim: Sim) => void, times = 1): Seen[] {
  act = what;
  const seen = play(sim, times, SYSTEMS);
  act = null;
  return seen;
}

/** Waits until the state has been looked at again. */
const wait = (sim: Sim): Seen[] => play(sim, 61, SYSTEMS);

const won = (night: number) => (sim: Sim) => sim.bus.emit(Ev.NightWon, 0, 0, night);

function victim(sim: Sim, kind: ZombieKind = 'walker', flags = 0): number {
  return spawnZombie(sim, sim.s.player.x + 60, sim.s.player.y, kind, ZState.Wander, flags);
}

const slay =
  (hit: number, by: number, flags = 0, kind: ZombieKind = 'walker', n = 1) =>
  (sim: Sim): void => {
    for (let k = 0; k < n; k++) hurtZombie(sim, victim(sim, kind, flags), 1e6, hit, 0, 0, by);
  };

const has = (sim: Sim, id: AchievementId): boolean => sim.s.achievements.includes(id);

describe('list', () => {
  it('has twenty-four, half skill and half curiosity, each with a picture and words', () => {
    expect(ACHIEVEMENT_IDS).toHaveLength(24);
    for (const kind of ['skill', 'curiosity'])
      expect(ACHIEVEMENT_IDS.filter(id => ACHIEVEMENTS[id].kind === kind)).toHaveLength(12);
    expect(new Set(Object.values(ACH_ICONS)).size).toBe(24);
    for (const id of ACHIEVEMENT_IDS) {
      const rows = ACH_ICONS[id].trim().split('\n');
      expect(rows, id).toHaveLength(ACH_ICON_SIZE);
      for (const row of rows) expect(row, id).toHaveLength(ACH_ICON_SIZE);
      expect(parseIcon(ACH_ICONS[id]).colors.filter(Boolean).length, id).toBeGreaterThan(30);
      for (const text of [tr, en] as Record<string, string>[]) {
        expect(text['ach.' + id], id).toBeTruthy();
        const { goal } = ACHIEVEMENTS[id];
        // Two kilometres are easier to picture than two thousand metres.
        if (goal > 1) expect(text[`ach.${id}.d`], id).toContain(String(goal >= 1000 ? goal / 1000 : goal));
      }
    }
  });
});

describe('nights', () => {
  it('counts the first one, the red ones and the tenth', () => {
    const sim = game();
    const seen = during(sim, won(2));
    expect(sim.s.achievements).toEqual(['firstNight', 'untouched', 'darkNight']);
    expect(seen.filter(q => q.type === Ev.Achievement).map(q => ACHIEVEMENT_IDS[q.a])).toEqual(sim.s.achievements);
    during(sim, won(3));
    expect(has(sim, 'redNight')).toBe(true);
    expect(has(sim, 'tenth')).toBe(false);
    during(sim, won(10));
    expect(has(sim, 'tenth')).toBe(true);
    expect(has(sim, 'oneLife')).toBe(false);
    // Nothing is given twice.
    expect(during(sim, won(12)).filter(q => q.type === Ev.Achievement)).toEqual([]);
    expect(new Set(sim.s.achievements).size).toBe(sim.s.achievements.length);

    const brave = game({ oneLife: true });
    during(brave, won(9));
    expect(has(brave, 'oneLife')).toBe(false);
    during(brave, won(10));
    expect(has(brave, 'oneLife')).toBe(true);
  });

  it('knows a night without a scratch', () => {
    const after = (t: number, why: number): boolean => {
      const sim = game({ day: 4 });
      skipTo(sim, t);
      during(sim, s => s.bus.emit(Ev.Hurt, 0, 0, 5, 0, why));
      during(sim, won(4));
      return has(sim, 'untouched');
    };
    expect(after(500, Cause.Zombie + CAUSE_KIND)).toBe(false);
    expect(after(500, Cause.Fire)).toBe(false);
    expect(after(500, Cause.Hunger)).toBe(true);
    expect(after(300, Cause.Zombie + CAUSE_KIND)).toBe(true);
  });

  it('knows a night in the dark; the light in the hand does not count', () => {
    const after = (t: number, light: (sim: Sim) => void): boolean => {
      const sim = game({ day: 4 });
      light(sim);
      skipTo(sim, t);
      play(sim, 130, SYSTEMS);
      for (const st of sim.s.structures) if (st) st.fuel = 0;
      sim.s.patches.length = 0;
      during(sim, won(4));
      return has(sim, 'darkNight');
    };
    const fire = (far: number) => (sim: Sim) => {
      const { x, y } = sim.s.base;
      place(sim, 'campfire', Math.floor(x / TILE) + far, Math.floor(y / TILE), 0, { fuel: 900 });
    };
    expect(after(500, fire(4))).toBe(false);
    expect(after(300, fire(4))).toBe(true);
    expect(after(500, fire(60))).toBe(true);
    expect(
      after(500, sim => {
        sim.s.player.light = { ...sim.s.player.light, owned: true, on: true, charge: 100 };
        sim.s.player.torch = 60;
      }),
    ).toBe(true);
    expect(
      after(500, ({ s }) => {
        s.patches.push({ kind: 'candle', x: s.base.x, y: s.base.y, radius: 4, t: 99, total: 99 });
      }),
    ).toBe(false);
  });
});

describe('news', () => {
  it('announces one after the other, each of them once', () => {
    const sim = game();
    during(sim, won(1));
    const { achievements: list, news } = sim.s;
    expect(list).toHaveLength(3);
    const told = (): string[] => news.filter(q => q.key === 'ach.got').map(q => String(q.args.name));
    play(sim, 10, SYSTEMS);
    expect(told()).toEqual(['@ach.' + list[0]]);
    play(sim, COUNTING.pause * TICKS + 6, SYSTEMS);
    expect(told()).toEqual(list.slice(0, 2).map(id => '@ach.' + id));
    play(sim, 10 * TICKS, SYSTEMS);
    expect(told()).toEqual(list.map(id => '@ach.' + id));
  });
});

describe('fights', () => {
  it('counts what falls in the light, quietly, under the wheels', () => {
    const sim = game();
    const { stats } = sim.s.player;
    during(sim, slay(HitKind.Bullet, By.Player, ZFlag.Bright));
    during(sim, slay(HitKind.Blow, By.Player));
    during(sim, slay(HitKind.Arrow, By.Player, ZFlag.Bright));
    during(sim, slay(HitKind.Nail, By.Player));
    during(sim, slay(HitKind.Bullet, By.Guard, ZFlag.Bright));
    during(sim, slay(HitKind.Trap, By.Trap));
    expect(stats.litKills).toBe(2);
    expect(stats.quietKills).toBe(2);

    for (const kind of ['bike', 'truck'] as const) {
      const v = sim.s.vehicles.push({ kind } as Sim['s']['vehicles'][number]) - 1;
      sim.s.player.vehicle = v;
      during(sim, slay(HitKind.Car, By.Car));
      sim.s.player.vehicle = -1;
      sim.s.vehicles.length = 0;
    }
    expect(stats.roadkill).toBe(1);
  });

  it('gives a counted one with the last piece, not before', () => {
    for (const id of ACHIEVEMENT_IDS) {
      const { stat, goal } = ACHIEVEMENTS[id];
      if (!stat || id === 'regions') continue;
      const sim = game();
      tally(sim, stat, goal - 1);
      wait(sim);
      expect(has(sim, id), id).toBe(false);
      tally(sim, stat);
      wait(sim);
      expect(has(sim, id), id).toBe(true);
    }
  });

  it('wants eight in one blast', () => {
    const sim = game();
    const { goal } = ACHIEVEMENTS.bigBang;
    const bomb =
      (n: number) =>
      (g: Sim): void => {
        g.bus.emit(Ev.Explosion, g.s.player.x, g.s.player.y, 72, 0);
        slay(HitKind.Blast, By.Blast, 0, 'walker', n)(g);
      };
    during(sim, bomb(goal - 1));
    play(sim, COUNTING.blast + 2, SYSTEMS);
    during(sim, bomb(1));
    expect(has(sim, 'bigBang')).toBe(false);
    play(sim, COUNTING.blast + 2, SYSTEMS);
    during(sim, bomb(goal));
    expect(has(sim, 'bigBang')).toBe(true);
  });

  it('counts a boomer that the player set off, not one that blew itself up', () => {
    const { goal } = ACHIEVEMENTS.bigBang;
    const crowd = slay(HitKind.Blast, By.Blast, 0, 'walker', goal);
    for (const [by, counts] of [
      [By.Player, true],
      [By.Trap, true],
      [By.Guard, false],
      [By.Blast, false],
    ] as const) {
      const sim = game();
      during(sim, slay(HitKind.Bullet, by, 0, 'boomer'));
      during(sim, crowd);
      expect(has(sim, 'bigBang'), String(by)).toBe(counts);
    }
    // One boomer sets off the next: the chain belongs to him who began it.
    const sim = game();
    during(sim, slay(HitKind.Bullet, By.Player, 0, 'boomer'));
    during(sim, slay(HitKind.Blast, By.Blast, 0, 'boomer'));
    during(sim, slay(HitKind.Blast, By.Blast, 0, 'walker', goal - 1));
    expect(has(sim, 'bigBang')).toBe(true);
  });

  it('knows the shepherd', () => {
    const sim = game();
    for (const kind of ZOMBIE_KINDS) if (kind !== 'shepherd') during(sim, slay(HitKind.Bullet, By.Player, 0, kind));
    expect(has(sim, 'shepherd')).toBe(false);
    during(sim, slay(HitKind.Trap, By.Trap, 0, 'shepherd'));
    expect(has(sim, 'shepherd')).toBe(true);
  });

  it('hears a loud shot under the thunder', () => {
    const sim = game();
    const { stats } = sim.s.player;
    const shot =
      (weapon: string, silenced = 0, guard = 0) =>
      (g: Sim): void =>
        g.bus.emit(
          Ev.Shot,
          0,
          0,
          WEAPON_IDS.findIndex(w => w === weapon),
          0,
          silenced,
          guard,
        );
    during(sim, shot('pistol'));
    expect(stats.thunderShots).toBeUndefined();
    sim.s.sky.cover = 2;
    during(sim, shot('pistol'));
    during(sim, shot('shotgun'));
    during(sim, shot('pistol', 1));
    during(sim, shot('pistol', 0, 1));
    during(sim, shot('bow'));
    expect(stats.thunderShots).toBe(2);
  });
});

describe('curiosity', () => {
  it('sees the whole town', () => {
    const sim = game();
    const { s, world } = sim;
    for (let id = 1; id <= REGION_KEYS.length; id++) {
      const tile = world.region.indexOf(id);
      expect(tile, REGION_KEYS[id - 1]).toBeGreaterThan(0);
      s.player.x = ((tile % MAP) + 0.5) * TILE;
      s.player.y = (Math.floor(tile / MAP) + 0.5) * TILE;
      expect(has(sim, 'regions')).toBe(false);
      wait(sim);
      wait(sim);
    }
    expect(s.player.stats.regions).toBe(11);
    expect(has(sim, 'regions')).toBe(true);
  });

  it('measures the way on two wheels', () => {
    const sim = game();
    const { player: p, vehicles } = sim.s;
    const ride = (g: Sim): void => {
      g.s.player.x += 112;
    };
    const metres = (): number => Math.round(p.stats.bikeMetres ?? 0);
    during(sim, ride);
    expect(metres()).toBe(0);
    vehicles.push({ kind: 'bike' } as Sim['s']['vehicles'][number]);
    p.vehicle = vehicles.length - 1;
    p.mode = 'drive';
    during(sim, ride);
    expect(metres()).toBe(10);
  });

  it('reads the marks the story leaves', () => {
    const marks = { safe: 'safe', dog: 'dog', hordePassed: 'hush', tower: 'tower', antidote: 'cure' } as const;
    for (const [flag, id] of Object.entries(marks)) {
      const sim = game();
      wait(sim);
      expect(has(sim, id)).toBe(false);
      sim.s.story.flags[flag] = 1;
      wait(sim);
      expect(has(sim, id), id).toBe(true);
    }
  });

  it('counts the people at the table and the levels of the base', () => {
    const sim = game();
    const { s } = sim;
    for (let who = 0; who < 6; who++) {
      expect(has(sim, 'full')).toBe(false);
      createPerson(sim, who, s.base.x, s.base.y)!.state = who % 2 ? 'base' : 'away';
      wait(sim);
    }
    expect(has(sim, 'full')).toBe(true);
    s.base.level = 4;
    wait(sim);
    expect(has(sim, 'fortress')).toBe(false);
    s.base.level = 5;
    wait(sim);
    expect(has(sim, 'fortress')).toBe(true);
  });
});
