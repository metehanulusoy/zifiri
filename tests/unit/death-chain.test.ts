import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { pack, unpack } from '../../src/core/save.ts';
import { DAY, TICKS } from '../../src/data/game.ts';
import { CHAIN } from '../../src/data/quests.ts';
import { WEAPON_IDS } from '../../src/data/weapons.ts';
import { ZOMBIE_KINDS, type ZombieKind } from '../../src/data/zombies.ts';
import { en } from '../../src/i18n/en.ts';
import { t } from '../../src/i18n/index.ts';
import { tr } from '../../src/i18n/tr.ts';
import { makeStack } from '../../src/sim/bag.ts';
import { Cause, Ev } from '../../src/sim/bus.ts';
import { setEdgeKind } from '../../src/sim/gridmap.ts';
import { By, hurtPlayer, kill, kindIndex, zombieStrikes } from '../../src/sim/hurt.ts';
import { Btn } from '../../src/sim/input.ts';
import { From } from '../../src/sim/noise.ts';
import { lastWords, type Told } from '../../src/sim/quest/chain.ts';
import { deathKeys } from '../../src/sim/quest/death.ts';
import { spawnZombie } from '../../src/sim/spawn.ts';
import type { NewGame } from '../../src/sim/create.ts';
import type { Sim } from '../../src/sim/sim.ts';
import { ZFlag, ZState, type GameState } from '../../src/sim/state.ts';
import { NIGHT_START } from '../../src/sim/time.ts';
import { Edge, MAP, TILE } from '../../src/world/grid.ts';
import { HOUSE, place, run, testSim } from '../helpers.ts';
import { Booth } from './page-kit.ts';

/** On the open meadow, far from the house, where nothing but the test makes a noise. */
function meadow(options: Partial<NewGame> = {}, t = NIGHT_START + 40 * TICKS): Sim {
  const sim = testSim(options);
  const { s } = sim;
  // Nobody else may come: the waves of this night are over.
  s.day = 2;
  s.t = t;
  s.night.calm = true;
  Object.assign(s.player, { x: 1600, y: 2600, px: 1600, py: 2600, picks: 0, offer: [] });
  s.player.light.on = false;
  s.director.t = 999;
  return sim;
}

/** Puts them in a ring around the player, each with his back to him. */
function ring(
  sim: Sim,
  n: number,
  r: number,
  kind: ZombieKind = 'walker',
  state: number = ZState.Wander,
): number[] {
  const { player: p, zombies: z } = sim.s;
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * 2 * Math.PI;
    const i = spawnZombie(sim, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, kind, state);
    z.angle[i] = Math.atan2(Math.sin(a), Math.cos(a));
    return i;
  });
}

/** The links as one line, the way the leaf shows them. */
function line(told: Told): string {
  const out: string[] = [];
  for (let k = 0; told['link' + k]; k++)
    out.push([told['link' + k], told['what' + k], told['n' + k]].filter(v => v !== undefined).join(' '));
  return out.join(' > ');
}

function untilDead(sim: Sim, seconds: number): void {
  for (let k = 0; k < seconds * TICKS && sim.s.player.mode !== 'dead'; k++) run(sim, 1);
  expect(sim.s.player.mode).toBe('dead');
}

describe('the last seconds on the leaf', () => {
  it('leads from a shot over the ears that heard it to the one who came first', () => {
    const sim = meadow();
    const { player: p } = sim.s;
    p.slots[0] = { ...makeStack('pistol'), mag: 3 };
    p.hp = 5;
    ring(sim, 5, 300, 'walker', ZState.Sleep);
    ring(sim, 1, 190, 'runner', ZState.Sleep);
    run(sim, 30);
    run(sim, 1, { buttons: Btn.Fire, ax: 0, ay: 50 });
    untilDead(sim, CHAIN.seconds);
    expect(line(lastWords(sim.s))).toBe('noise item.pistol > heard 6 > inDark death.kind.runner');
    expect(lastWords(sim.s).tip).toBe('loud');
  });

  it('tells who saw the flashlight, and that a floodlight shows the player as well', () => {
    const sim = meadow();
    const { player: p, zombies: z } = sim.s;
    p.light.on = true;
    for (const i of ring(sim, 4, 120)) z.angle[i] += Math.PI;
    run(sim, 30);
    hurtPlayer(sim, 999, Cause.Zombie, 0, kindIndex('walker'));
    run(sim, 1);
    expect(line(lastWords(sim.s))).toMatch(/^lamp > saw 4 > in\w+ death\.kind\.walker$/);
    expect(lastWords(sim.s).tip).toBe('lamp');

    const base = meadow();
    place(base, 'projector', 98, 162, 0, { powered: true, on: true });
    for (const i of ring(base, 3, 120, 'armored')) base.s.zombies.angle[i] += Math.PI;
    run(base, 30);
    hurtPlayer(base, 999, Cause.Zombie, 0, kindIndex('armored'));
    run(base, 1);
    expect(line(lastWords(base.s))).toMatch(/^under > saw 3 > in\w+ death\.kind\.armored$/);
    expect(lastWords(base.s).tip).toBe('under');
    // Another game that is played on beside it does not change what the first one remembers.
    expect(lastWords(sim.s).tip).toBe('lamp');
  });

  it('puts what lungs and hands could not do before one or two who came along', () => {
    const sim = meadow();
    const { bus } = sim;
    const { player: p } = sim.s;
    const [i] = ring(sim, 1, 60, 'giant');
    sim.s.zombies.angle[i] += Math.PI;
    p.slots[0] = { ...makeStack('pistol'), mag: 0 };
    p.slots[7] = makeStack('ammo9', 5);
    run(sim, 20);
    bus.emit(Ev.NoStamina, p.x, p.y);
    bus.emit(Ev.DryFire, p.x, p.y);
    hurtPlayer(sim, 999, Cause.Zombie, 0, kindIndex('giant'));
    run(sim, 1);
    expect(line(lastWords(sim.s))).toMatch(/^breath > empty > in\w+ death\.kind\.giant$/);
    expect(lastWords(sim.s).tip).toBe('breath');
  });

  it('knows an empty magazine from an empty bag', () => {
    const sim = meadow();
    const { player: p } = sim.s;
    p.slots[0] = { ...makeStack('pistol'), mag: 0 };
    sim.bus.emit(Ev.DryFire, p.x, p.y);
    hurtPlayer(sim, 999, Cause.Zombie, 0, kindIndex('walker'));
    run(sim, 1);
    expect(line(lastWords(sim.s))).toBe('dry > blow death.kind.walker');
    expect(lastWords(sim.s).tip).toBe('dry');
  });

  it('leaves the advice to the killer when only one had seen the player', () => {
    const sim = meadow();
    const [i] = ring(sim, 1, 60, 'giant');
    sim.s.zombies.angle[i] += Math.PI;
    run(sim, 20);
    hurtPlayer(sim, 999, Cause.Zombie, 0, kindIndex('giant'));
    run(sim, 1);
    expect(line(lastWords(sim.s))).toMatch(/^saw 1 > in\w+ death\.kind\.giant$/);
    expect(lastWords(sim.s).tip).toBeUndefined();
  });

  it('counts those who stand around', () => {
    const sim = meadow();
    const all = ring(sim, 4, 20, 'walker', ZState.Stun);
    for (const i of all) sim.s.zombies.cool[i] = 9;
    zombieStrikes(sim, all[0], 999);
    run(sim, 1);
    expect(line(lastWords(sim.s))).toMatch(/^around 4 > in\w+ death\.kind\.walker$/);
    expect(lastWords(sim.s).tip).toBe('zombie');
  });

  describe('while a wave is at the house', () => {
    /** The player at home on a bare night, five of the wave around him and a shotgun that has just been heard. */
    function siege(x: number, y: number, t = NIGHT_START + 40 * TICKS): Sim {
      const sim = meadow({}, t);
      const { player: p, zombies: z } = sim.s;
      Object.assign(p, { x, y, px: x, py: y });
      p.slots[0] = { ...makeStack('shotgun'), mag: 2 };
      const all = ring(sim, 5, 24, 'walker', ZState.Investigate);
      for (const i of all) {
        z.flags[i] = ZFlag.Wave;
        z.tx[i] = x;
        z.ty[i] = y;
        z.t[i] = 0;
      }
      sim.bus.emit(Ev.Shot, x, y, WEAPON_IDS.indexOf('shotgun'));
      sim.bus.emit(Ev.Noise, x, y, 600, From.Weapon);
      return sim;
    }
    const end = (sim: Sim): Told => {
      hurtPlayer(sim, 999, Cause.Zombie, 0, kindIndex('walker'));
      run(sim, 1);
      return lastWords(sim.s);
    };
    const inside = [103 * TILE, 103 * TILE] as const;

    it('blames the open door and not the shot', () => {
      const told = end(siege(...inside));
      expect(line(told)).toMatch(/^gap gap\.door\.\w+ > around 5 > in\w+ death\.kind\.walker$/);
      expect(told.tip).toBe('gap');
    });

    it('says that he stood outside', () => {
      const told = end(siege(103 * TILE, 110 * TILE));
      expect(line(told)).toMatch(/^outside > around 5 > in\w+ death\.kind\.walker$/);
      expect(told.tip).toBe('outside');
    });

    it('leaves it to the blow when the house is shut', () => {
      const sim = siege(...inside);
      setEdgeKind(sim, HOUSE.y * MAP + 102, Edge.Door);
      expect(line(end(sim))).toMatch(/^around 5 > in\w+ death\.kind\.walker$/);
    });

    it('counts them as called in the morning after', () => {
      const told = end(siege(103 * TILE, 110 * TILE, DAY.dawn + 3000));
      expect(line(told)).toMatch(/^noise item\.shotgun > heard 5 > in\w+ death\.kind\.walker$/);
      expect(told.tip).toBe('loud');
    });
  });

  it('does not speak of the night by day: dark is then the inside of a house', () => {
    const sim = meadow({}, DAY.dawn + 6000);
    const { player: p, zombies: z } = sim.s;
    // The far corner, where no daylight falls in through the door or the window.
    const [x, y] = [105 * TILE, 101 * TILE];
    Object.assign(p, { x, y, px: x, py: y });
    const [i] = ring(sim, 1, 16, 'runner', ZState.Stun);
    z.cool[i] = 9;
    run(sim, 10);
    hurtPlayer(sim, 999, Cause.Zombie, 0, kindIndex('runner'));
    run(sim, 1);
    expect(line(lastWords(sim.s))).toMatch(/inShade death\.kind\.runner$/);
  });

  it('tells whoever bled to death with a bandage in the bag', () => {
    for (const [n, tip] of [
      [2, 'hadBandage'],
      [0, undefined],
    ] as const) {
      const sim = meadow();
      const { player: p } = sim.s;
      p.slots.fill(null);
      if (n > 0) p.slots[8] = makeStack('bandage', n);
      hurtPlayer(sim, 999, Cause.Bleeding, 0);
      run(sim, 1);
      expect(lastWords(sim.s).tip).toBe(tip);
    }
  });

  it('does not call it bleeding when a crowd has just struck him down', () => {
    const sim = meadow();
    const { player: p } = sim.s;
    p.hp = 60;
    ring(sim, 4, 14, 'walker', ZState.Attack);
    for (let k = 0; k < 30 * TICKS && p.hp > 12; k++) run(sim, 1);
    // The last of them is gone and the wound takes what is left.
    sim.s.zombies.n = 0;
    Object.assign(p, { hp: 2, bleed: 20 });
    untilDead(sim, 4);
    const told = lastWords(sim.s);
    expect(deathKeys(Number(told.cause)).name).toBe('walker');
    expect(told.tip).not.toBe('hadBandage');
    // A single blow and a wound that nobody looked after is another story.
    const other = meadow();
    const [i] = ring(other, 1, 20, 'walker', ZState.Stun);
    zombieStrikes(other, i, 10);
    Object.assign(other.s.player, { hp: 3, bleed: 20 });
    other.s.zombies.n = 0;
    untilDead(other, 5);
    expect(deathKeys(Number(lastWords(other.s).cause)).name).toBe('bleeding');
  });

  it('forgets what is longer ago than eight seconds', () => {
    const sim = meadow();
    const { player: p } = sim.s;
    // For so long somebody might stroll by and look at him.
    sim.s.custom.count = 0;
    sim.bus.emit(Ev.NoStamina, p.x, p.y);
    run(sim, (CHAIN.seconds + 1) * TICKS);
    sim.s.zombies.n = 0;
    hurtPlayer(sim, 999, Cause.Zombie, 0, kindIndex('walker'));
    run(sim, 1);
    expect(line(lastWords(sim.s))).toBe('blow death.kind.walker');
    expect(lastWords(sim.s).tip).toBeUndefined();
  });

  it('knows whose explosion it was and how close', () => {
    const sim = meadow();
    const { player: p } = sim.s;
    p.hp = 10;
    const i = spawnZombie(sim, p.x + 33, p.y, 'boomer');
    kill(sim, i, By.Player, 0);
    run(sim, 1);
    expect(line(lastWords(sim.s))).toBe('bang death.kind.boomer > away 2');
    expect(deathKeys(Number(lastWords(sim.s).cause)).text).toBe('death.boomer');
  });

  it('explains the slow deaths with the last blow and with the rule behind them', () => {
    const sim = meadow({}, DAY.dawn + 3000);
    const { player: p } = sim.s;
    p.hp = 30;
    p.food = 0;
    const [i] = ring(sim, 1, 20, 'runner', ZState.Stun);
    sim.s.zombies.cool[i] = 20;
    zombieStrikes(sim, i, 28);
    p.bleed = 0;
    untilDead(sim, 15);
    expect(line(lastWords(sim.s))).toBe('hungry 5');

    p.mode = 'free';
    p.hp = 9;
    zombieStrikes(sim, i, 8);
    p.bleed = 9;
    untilDead(sim, 3);
    expect(line(lastWords(sim.s))).toBe('blow death.kind.runner > bleeding 1');
  });

  it('tells the pace that the chosen damage leaves to hunger, thirst and a wound', () => {
    const told = (cause: number): string[] => {
      const sim = meadow();
      sim.s.harm = 0.5;
      hurtPlayer(sim, 999, cause);
      run(sim, 3 * TICKS);
      const b = new Booth(sim);
      b.ui.frame(0.02);
      return b.page.html.querySelectorAll('.leaf-chain li').map(e => e.textContent);
    };
    expect(told(Cause.Hunger)).toEqual([t('death.link.hungry', { n: 10 })]);
    expect(told(Cause.Thirst)).toEqual([t('death.link.thirsty', { n: 8 })]);
    expect(told(Cause.Bleeding)).toEqual([t('death.link.bleeding', { n: '0,5' })]);
    vi.unstubAllGlobals();
  });

  it('goes into the save with the question, and starts empty in a new game', () => {
    const sim = meadow();
    sim.bus.emit(Ev.NoStamina, 1600, 2600);
    hurtPlayer(sim, 999, Cause.Zombie, 0, kindIndex('shade'));
    run(sim, 3 * TICKS);
    const { dialog } = sim.s;
    expect(dialog?.kind).toBe('death');
    expect(line(dialog!.data as Told)).toBe('breath > blow death.kind.shade');
    const again = unpack(pack(sim.s)) as GameState;
    expect(again.dialog).toEqual(dialog);
    expect(lastWords(testSim().s)).toEqual({});
  });

  it('has a text for every link, tip and name, and no text that no death tells', () => {
    const code = readFileSync('src/sim/quest/chain.ts', 'utf8');
    for (const texts of [tr, en] as Record<string, string>[]) {
      for (const k of ZOMBIE_KINDS) expect(texts['death.kind.' + k], k).toBeTruthy();
      for (const id of WEAPON_IDS) expect(texts['item.' + id], id).toBeTruthy();
      for (const [, tip] of code.matchAll(/^ {2}\w+: '(\w+)',$/gm))
        expect(texts['death.tip.' + tip], tip).toBeTruthy();
      for (const [, key] of code.matchAll(/key: '(\w+)'/g)) expect(texts['death.link.' + key], key).toBeTruthy();
      for (const [, key] of code.matchAll(/heard\(sim, '(\w+)'/g))
        expect(texts['death.link.' + key], key).toBeTruthy();
    }
    for (const key of Object.keys(tr).filter(k => k.startsWith('death.link.')))
      expect(code, key).toContain(`'${key.slice('death.link.'.length)}'`);
  });
});
