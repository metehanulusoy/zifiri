/**
 * Small plays for the ear: they move the dead, fire guns and break walls by a script, so that the mix can be
 * heard and measured without the rules of the game around it. Each one is the same every time.
 */
import { ticksAt } from '../src/app/address.ts';
import { DAY } from '../src/data/game.ts';
import { KIND_LIST } from '../src/sim/hurt.ts';
import { WEAPON_IDS } from '../src/data/weapons.ts';
import { ZOMBIE_KINDS, type ZombieKind } from '../src/data/zombies.ts';
import { Rng } from '../src/core/rng.ts';
import { Ev, HitKind } from '../src/sim/bus.ts';
import { createState, openSim } from '../src/sim/create.ts';
import { step, SYSTEMS } from '../src/sim/index.ts';
import { Btn } from '../src/sim/input.ts';
import { equip } from '../src/sim/kit.ts';
import type { Sim } from '../src/sim/sim.ts';
import { spawnZombie } from '../src/sim/spawn.ts';
import { ZFlag, ZState } from '../src/sim/state.ts';
import { NIGHT_START } from '../src/sim/time.ts';
import { fillGround } from '../src/world/builder.ts';
import { sees } from '../src/world/cast.ts';
import { Ground, TILE } from '../src/world/grid.ts';
import { generateTown } from '../src/world/town.ts';
import { place, testSim, testWorld } from '../tests/helpers.ts';

export type SceneName = 'day' | 'night' | 'battle' | 'dawn' | 'game';

export interface Play {
  sim: Sim;
  /** Moves the world on by one frame and announces what happens in it. */
  step(t: number, dt: number): void;
}

const gun = (id: (typeof WEAPON_IDS)[number]): number => WEAPON_IDS.indexOf(id);
const kind = (id: ZombieKind): number => ZOMBIE_KINDS.indexOf(id);

/** True in the one frame in which `at` lies. */
const now = (t: number, dt: number, at: number): boolean => at >= t && at < t + dt;
const beat = (t: number, dt: number, every: number, from = 0): boolean =>
  t >= from && Math.floor((t - from) / every) !== Math.floor((t - from - dt) / every);

/** A meadow with a house, and a wood in the west. */
function stageSet(): Sim {
  const world = testWorld();
  fillGround(world, 60, 90, 36, 40, Ground.Forest);
  const sim = testSim({ mode: 'story' }, [], world);
  sim.s.day = 5;
  sim.s.player.hot = 0;
  return sim;
}

/** Walks up and down and leaves steps. */
function stroll(sim: Sim, t: number, dt: number, speed: number): void {
  const { player: p } = sim.s;
  const way = Math.floor(t / 6) % 2 === 0 ? 1 : -1;
  p.x += way * speed * dt;
  p.vx = way * speed;
  p.running = speed > 70;
  const every = speed > 70 ? 0.29 : 0.44;
  if (beat(t, dt, every))
    sim.bus.emit(Ev.Step, p.x, p.y, 45, sim.world.ground[Math.floor(p.y / TILE) * 256 + Math.floor(p.x / TILE)]);
}

function day(): Play {
  const sim = stageSet();
  const { s, bus } = sim;
  s.t = DAY.dawn + 40 * 60;
  s.player.x -= 9 * TILE;
  for (const a of [0.4, 2.2, 4]) {
    const i = spawnZombie(
      sim,
      s.player.x + 230 * Math.cos(a),
      s.player.y + 230 * Math.sin(a),
      'walker',
      ZState.Wander,
    );
    s.zombies.flags[i] |= ZFlag.Day;
  }
  return {
    sim,
    step(t, dt) {
      stroll(sim, t, dt, 48);
      const { x, y } = s.player;
      if (now(t, dt, 8)) bus.emit(Ev.SearchStart, x, y);
      if (now(t, dt, 11)) bus.emit(Ev.SearchDone, x, y, 2);
      if (now(t, dt, 11.4)) bus.emit(Ev.Pickup, x, y, 0, 2);
      if (now(t, dt, 15)) bus.emit(Ev.Door, x + 20, y, 1);
      if (now(t, dt, 18)) bus.emit(Ev.Door, x + 20, y, 0);
    },
  };
}

function base(sim: Sim): void {
  const { x, y } = sim.s.player;
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  place(sim, 'generator', tx - 5, ty - 1, 0, { powered: true, fuel: 4 });
  for (const [dx, dy] of [
    [4, -2],
    [6, 3],
    [-6, 4],
    [-3, 6],
  ])
    place(sim, 'projector', tx + dx, ty + dy, 0, { powered: true });
}

function night(): Play {
  const sim = stageSet();
  const { s } = sim;
  s.t = NIGHT_START + 20 * 60;
  base(sim);
  s.base.x = s.player.x;
  s.base.y = s.player.y;
  for (let k = 0; k < 4; k++)
    spawnZombie(sim, s.player.x + 380 + 30 * k, s.player.y - 200 + 90 * k, 'walker', ZState.Wander);
  return { sim, step: (t, dt) => stroll(sim, t, dt, 40) };
}

function dawn(): Play {
  const sim = stageSet();
  const { s, bus } = sim;
  s.t = 5 * 60;
  return {
    sim,
    step(t, dt) {
      if (now(t, dt, 0.5)) {
        bus.emit(Ev.Phase, s.player.x, s.player.y, 0, 6);
        bus.emit(Ev.NightWon, s.player.x, s.player.y, 5);
      }
      if (t > 6) stroll(sim, t, dt, 40);
    },
  };
}

/** The worst minute the game knows: a hundred and forty of them, a rifle, a turret, bombs, and a storm. */
function battle(): Play {
  const sim = stageSet();
  const { s, bus } = sim;
  const { zombies: z, player: p } = s;
  const rng = new Rng(11, 'battle');
  s.t = NIGHT_START + 60 * 60;
  s.player.slots[0] = { id: 'smg', n: 1, cond: 1, load: 30 } as never;
  base(sim);
  const tx = Math.floor(p.x / TILE);
  const ty = Math.floor(p.y / TILE);
  const walls = [-2, 0, 2].map(k => place(sim, 'barricade', tx + 4, ty + k));
  walls.push(place(sim, 'steelWall', tx + 4, ty + 4));
  s.sky.now = s.sky.next = 'storm';
  s.sky.blend = 1;
  s.base.x = p.x;
  s.base.y = p.y;
  s.night.waves = [{ at: 0, budget: 1, ways: [0], state: 2 }];
  s.night.warned = 1;
  s.night.left = 120;
  s.director.phase = 1;
  s.director.tension = 92;

  const mix: ZombieKind[] = [
    'walker',
    'walker',
    'walker',
    'walker',
    'runner',
    'runner',
    'crawler',
    'spitter',
    'armored',
  ];
  const rise = (i: number): void => {
    const a = rng.range(-0.9, 0.9);
    const d = rng.range(300, 620);
    z.x[i] = p.x + Math.cos(a) * d;
    z.y[i] = p.y + Math.sin(a) * d;
    z.alive[i] = 1;
    z.hp[i] = 50;
    z.state[i] = ZState.Chase;
    z.flags[i] = ZFlag.Wave;
  };
  for (let k = 0; k < 140; k++) {
    const i = spawnZombie(sim, p.x + 400, p.y + 200, mix[k % mix.length], ZState.Chase, ZFlag.Wave);
    if (i >= 0) rise(i);
  }
  const special = (k: ZombieKind, d: number): number =>
    spawnZombie(sim, p.x + d, p.y - 60, k, ZState.Chase, ZFlag.Wave);
  const giant = special('giant', 260);
  const boomer = special('boomer', 120);
  const screamer = special('screamer', 220);
  const shepherd = special('shepherd', 300);

  const march = (dt: number): void => {
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0) continue;
      const dx = p.x - z.x[i];
      const dy = p.y - z.y[i];
      const d = Math.hypot(dx, dy) || 1;
      const stop = 34 + (i % 7) * 12;
      const v = z.kind[i] === kind('runner') ? 92 : 38;
      if (d < stop) {
        z.state[i] = ZState.Attack;
        continue;
      }
      z.x[i] += (dx / d) * v * dt;
      z.y[i] += (dy / d) * v * dt;
      z.walked[i] += v * dt;
    }
  };
  const nearest = (): number => {
    let best = 0;
    let near = Infinity;
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0 || i === giant || i === shepherd) continue;
      const d = (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 + rng.range(0, 9000);
      if (d < near) {
        near = d;
        best = i;
      }
    }
    return best;
  };
  const strike = (i: number, how: number, deadly: number): void => {
    const a = Math.atan2(z.y[i] - p.y, z.x[i] - p.x);
    bus.emit(Ev.HitZombie, z.x[i], z.y[i], i, 18, a, how);
    if (!rng.chance(deadly)) return;
    z.alive[i] = 0;
    bus.emit(Ev.Killed, z.x[i], z.y[i], i, z.kind[i], 0, a);
    rise(i);
  };
  const shoot = (weapon: number, hits: number): void => {
    bus.emit(Ev.Shot, p.x + 10, p.y, weapon, 0, 0);
    for (let k = 0; k < hits; k++) strike(nearest(), HitKind.Bullet, 0.3);
  };

  return {
    sim,
    step(t, dt) {
      march(dt);
      // Four seconds of rapid fire and a new magazine, then the shotgun, and so on.
      const c = t % 9;
      if (c < 2.2 && beat(t, dt, 0.09)) shoot(gun('smg'), 1);
      if (now(c, dt, 2.4)) {
        p.reload = 1.9;
        bus.emit(Ev.ReloadStart, p.x, p.y, gun('smg'), 1.9);
      }
      if (p.reload > 0) {
        p.reload = Math.max(0, p.reload - dt);
        if (p.reload === 0) bus.emit(Ev.ReloadDone, p.x, p.y, gun('smg'));
      }
      if (c > 4.6 && beat(t, dt, 0.95)) shoot(gun('shotgun'), 5);
      if (beat(t, dt, 0.26)) {
        const i = nearest();
        bus.emit(Ev.Tracer, p.x + 70, p.y - 40, z.x[i], z.y[i], -2);
        strike(i, HitKind.Nail, 0.1);
      }
      for (const [k, w] of walls.entries())
        if (beat(t, dt, 0.52, k * 0.13)) bus.emit(Ev.StructureHit, w.x * TILE, w.y * TILE, w.id, 8);
      if (beat(t, dt, 0.8)) bus.emit(Ev.Lunge, 0, 0, nearest(), 0);
      if (beat(t, dt, 5.3)) bus.emit(Ev.Hurt, p.x, p.y, 9, 0, 0);
      if (beat(t, dt, 13)) bus.emit(Ev.Thunder, p.x, p.y, 0.8);
      if (now(t, dt, 1)) bus.emit(Ev.WaveStart, p.x, p.y, 0, 1, 3);

      if (now(t, dt, 12)) bus.emit(Ev.Windup, z.x[screamer], z.y[screamer], screamer, kind('screamer'));
      if (now(t, dt, 13.5)) bus.emit(Ev.Scream, z.x[screamer], z.y[screamer], 700);
      if (now(t, dt, 20)) bus.emit(Ev.Windup, z.x[giant], z.y[giant], giant, kind('giant'));
      if (now(t, dt, 20.9)) bus.emit(Ev.Charge, z.x[giant], z.y[giant], giant);
      if (now(t, dt, 22.2)) bus.emit(Ev.Stunned, z.x[giant], z.y[giant], giant);
      if (now(t, dt, 26)) bus.emit(Ev.Lunge, z.x[boomer], z.y[boomer], boomer, kind('boomer'));
      if (now(t, dt, 26.8)) {
        bus.emit(Ev.Killed, z.x[boomer], z.y[boomer], boomer, kind('boomer'), 0, 0);
        bus.emit(Ev.Explosion, z.x[boomer], z.y[boomer], 60, 1);
        z.alive[boomer] = 0;
      }
      if (now(t, dt, 32)) bus.emit(Ev.Swing, p.x, p.y, WEAPON_IDS.length);
      if (now(t, dt, 32.8)) bus.emit(Ev.Landed, p.x + 130, p.y + 20, 1);
      if (now(t, dt, 34.5)) bus.emit(Ev.Explosion, p.x + 130, p.y + 20, 90, 0);
      if (now(t, dt, 40)) {
        bus.emit(Ev.Landed, p.x + 110, p.y - 30, 0);
        bus.emit(Ev.Explosion, p.x + 110, p.y - 30, 50, 2);
        s.patches.push({ kind: 'fire', x: p.x + 110, y: p.y - 30, radius: 44, t: 8, total: 8 });
      }
      if (now(t, dt, 46)) bus.emit(Ev.Glass, p.x + 50, p.y - 90);
      if (now(t, dt, 47)) bus.emit(Ev.StructureBroken, p.x + 64, p.y, walls[1].id, KIND_LIST.indexOf('barricade'));
      if (now(t, dt, 48)) bus.emit(Ev.Door, p.x - 40, p.y - 90, 2);
      if (now(t, dt, 51)) bus.emit(Ev.Windup, z.x[shepherd], z.y[shepherd], shepherd, kind('shepherd'));
      if (now(t, dt, 53)) bus.emit(Ev.Scream, z.x[shepherd], z.y[shepherd], 900);
      for (const q of s.patches) q.t = Math.max(0, q.t - dt);
    },
  };
}

/**
 * The game itself: the sixth night in the real town with what an average player owns by then, and somebody
 * at the gun who shoots at the nearest one he sees and does not die of it.
 */
function game(): Play {
  const sim = openSim(
    createState({ seed: 1234, mode: 'story', difficulty: 'normal', day: 6 }),
    generateTown(1234),
    SYSTEMS,
    true,
  );
  const { s, input } = sim;
  const { player: p, zombies: z } = s;
  s.t = ticksAt(20, 1);
  equip(sim, 6);
  return {
    sim,
    step(t, dt) {
      let best = -1;
      let near = 280 * 280;
      for (let i = 0; i < z.n; i++) {
        const d = (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
        if (z.alive[i] === 0 || d >= near || !sees(sim.world, p.x, p.y, z.x[i], z.y[i])) continue;
        near = d;
        best = i;
      }
      input.mx = Math.sin(t / 3);
      input.buttons = 0;
      if (best >= 0) {
        input.ax = z.x[best] - p.x;
        input.ay = z.y[best] - p.y;
        // Lets go now and then, because a pistol wants to be pulled again and again.
        input.buttons = Math.floor(t / 0.12) % 2 === 0 ? Btn.Fire : 0;
      }
      p.hp = Math.max(p.hp, 60);
      p.infection = 0;
      for (let k = 0; k < Math.round(dt * 60); k++) step(sim, SYSTEMS);
    },
  };
}

export const SCENES: Record<SceneName, () => Play> = { day, night, battle, dawn, game };
