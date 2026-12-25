import { datan2 } from '../core/dmath.ts';
import { TICKS } from '../data/game.ts';
import { NOISE } from '../data/player.ts';
import { SPECIAL, ZOMBIES, ZOMBIE_KINDS } from '../data/zombies.ts';
import { FIRE, THROWN } from '../data/weapons.ts';
import { castRay } from '../world/cast.ts';
import { EDGE_BLOCKS, EDGE_BULLET, SUB, SUBS, TILE } from '../world/grid.ts';
import { makeStack } from './bag.ts';
import { Cause, Ev, HitKind } from './bus.ts';
import { weather } from './fitness.ts';
import { flareHeat } from './glare.ts';
import { blast, By, hurtPerson, hurtPlayer, hurtStructure, hurtZombie } from './hurt.ts';
import { isIndoors } from './light.ts';
import { From, makeNoise } from './noise.ts';
import { sayRarely } from './say.ts';
import type { Sim, System } from './sim.ts';
import { ZState, type Patch, type Shot } from './state.ts';
import { GRAVITY } from './throw.ts';
import { DT } from './time.ts';

const WOODEN = new Set<string>([
  'barricade',
  'reinforced',
  'gate',
  'spikes',
  'rainCatcher',
  'garden',
  'bed',
  'chest',
]);

export function addPatch(
  sim: Sim,
  kind: Patch['kind'],
  x: number,
  y: number,
  radius: number,
  seconds: number,
): void {
  sim.s.patches.push({ kind, x, y, radius, t: seconds, total: seconds });
}

function drop(sim: Sim, x: number, y: number): void {
  if (sim.rng.ai.chance(FIRE.arrowBack)) sim.s.drops.push({ x, y, stack: makeStack('arrows'), t: 0 });
}

/** An arrow flies level. Returns true when it is gone. */
function arrow(sim: Sim, q: Shot): boolean {
  const { zombies: z } = sim.s;
  const v = Math.sqrt(q.vx * q.vx + q.vy * q.vy);
  const ux = q.vx / v;
  const uy = q.vy / v;
  const step = v * DT;
  const wall = castRay(sim.world, q.x, q.y, ux, uy, step, EDGE_BULLET);
  let best = -1;
  let at = wall;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    const dx = z.x[i] - q.x;
    const dy = z.y[i] - q.y;
    const t = dx * ux + dy * uy;
    if (t < -2 || t >= at) continue;
    const r = ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].radius + 2;
    if ((dx * uy - dy * ux) ** 2 > r * r) continue;
    at = t;
    best = i;
  }
  q.x += ux * at;
  q.y += uy * at;
  if (best >= 0) {
    hurtZombie(sim, best, q.damage, HitKind.Arrow, datan2(uy, ux), 40, By.Player);
    drop(sim, q.x, q.y);
    return true;
  }
  const solid = sim.world.solid[Math.floor(q.y / SUB) * SUBS + Math.floor(q.x / SUB)] === 2;
  if (wall < step || solid) {
    sim.bus.emit(Ev.HitWall, q.x, q.y, datan2(uy, ux), solid ? 1 : 0);
    drop(sim, q.x - ux * 4, q.y - uy * 4);
    return true;
  }
  if (q.t > 0) return false;
  drop(sim, q.x, q.y);
  return true;
}

/** What Ev.Landed calls the things that come down. */
export const LANDED = { molotov: 0, pipebomb: 1, clock: 2, flare: 3, acid: 4, arrow: 5 } as const;

/** Things in the air come down where they were aimed, or in front of the wall they meet. */
function lob(sim: Sim, q: Shot): boolean {
  const v = Math.sqrt(q.vx * q.vx + q.vy * q.vy);
  if (v > 0.01) {
    const ux = q.vx / v;
    const uy = q.vy / v;
    const step = v * DT;
    // Low flights stop at fences and windows, high ones only at walls.
    const free = castRay(sim.world, q.x, q.y, ux, uy, step + 3, q.z > 16 ? EDGE_BULLET : EDGE_BLOCKS);
    if (free < step + 3) {
      q.vx *= -0.15;
      q.vy *= -0.15;
    } else {
      q.x += q.vx * DT;
      q.y += q.vy * DT;
    }
  }
  q.vz -= GRAVITY * DT;
  q.z += q.vz * DT;
  if (q.z > 0) return false;
  q.z = 0;
  touchDown(sim, q);
  return true;
}

/** Acid eats at the player's people as well, at everybody the zombies hunt. */
function scald(sim: Sim, damage: number, wet: (x: number, y: number) => boolean): void {
  for (const q of sim.s.people)
    if ((q.state === 'base' || q.state === 'follow') && wet(q.x, q.y))
      hurtPerson(sim, q, damage * SPECIAL.acidPeople);
}

function touchDown(sim: Sim, q: Shot): void {
  const { x, y } = q;
  sim.bus.emit(Ev.Landed, x, y, LANDED[q.kind]);
  switch (q.kind) {
    case 'acid': {
      const { player: p } = sim.s;
      const d2 = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d2 < SPECIAL.acidSplash ** 2) hurtPlayer(sim, q.damage, Cause.Acid, datan2(p.y - y, p.x - x), q.from - 1);
      scald(sim, q.damage, (a, b) => (a - x) ** 2 + (b - y) ** 2 < SPECIAL.acidSplash ** 2);
      addPatch(sim, 'acid', x, y, SPECIAL.acidRadius, SPECIAL.acidTime);
      makeNoise(sim, x, y, NOISE.acid, From.Zombie);
      return;
    }
    case 'molotov':
      addPatch(sim, 'fire', x, y, THROWN.molotov.radius, THROWN.molotov.time);
      sim.bus.emit(Ev.Explosion, x, y, THROWN.molotov.radius, 2);
      makeNoise(sim, x, y, THROWN.molotov.noise, From.Weapon);
      return;
    case 'pipebomb':
      addPatch(sim, 'bomb', x, y, 4, FIRE.bombFuse);
      return;
    case 'clock':
      addPatch(sim, 'clock', x, y, 4, THROWN.clock.time);
      return;
    case 'flare':
      addPatch(sim, 'flare', x, y, 4, THROWN.flare.time);
      flareHeat(sim, x, y);
      makeNoise(sim, x, y, THROWN.flare.noise, From.Weapon);
      return;
    default:
  }
}

const inside = (q: Patch, x: number, y: number, more = 0): boolean =>
  (q.x - x) ** 2 + (q.y - y) ** 2 < (q.radius + more) ** 2;

function burn(sim: Sim, q: Patch): void {
  const { s } = sim;
  const { zombies: z, player: p } = s;
  // Four times a second is plenty for something that hurts by the second.
  const part = 0.25;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || !inside(q, z.x[i], z.y[i], 3)) continue;
    z.burn[i] = Math.max(z.burn[i], 1.4);
    hurtZombie(sim, i, THROWN.molotov.damage * part, HitKind.Fire, 0, 0, By.Fire);
  }
  if (inside(q, p.x, p.y, 2) && p.mode !== 'roll') hurtPlayer(sim, FIRE.self * part, Cause.Fire);
  for (const st of s.structures)
    if (st && WOODEN.has(st.kind) && inside(q, st.x * TILE + 8, st.y * TILE + 8, 6))
      hurtStructure(sim, st, FIRE.wood * part, false);
}

/** The ground burns whoever stands in acid. It hurts once, however many puddles have run together under his feet. */
function soak(sim: Sim): void {
  const { patches, player: p, tick } = sim.s;
  if (tick % 15 !== 0 || !patches.some(q => q.kind === 'acid')) return;
  const wet = (x: number, y: number): boolean => patches.some(q => q.kind === 'acid' && inside(q, x, y, 1));
  const bite = SPECIAL.acidDamage * 0.25;
  if (p.mode !== 'roll' && p.mode !== 'dead' && wet(p.x, p.y)) {
    sayRarely(sim, 'say.acid');
    hurtPlayer(sim, bite, Cause.Acid);
  }
  scald(sim, bite, wet);
}

/** How many of those it has called stand on it by now; there is room for three. */
function trodden(sim: Sim, q: Patch): number {
  const { zombies: z } = sim.s;
  let n = 0;
  for (let i = 0; i < z.n; i++)
    if (z.alive[i] === 1 && z.state[i] === ZState.Investigate && inside(q, z.x[i], z.y[i], 16)) n++;
  return Math.min(SPECIAL.maxPerEdge, n);
}

/** Lets a patch work for a tick. Returns false when it is over. */
function patch(sim: Sim, q: Patch, k: number): boolean {
  const { s } = sim;
  const outdoors = !isIndoors(sim, q.x, q.y);
  const flame = q.kind === 'fire' || q.kind === 'candle';
  q.t -= DT * (flame && outdoors ? weather(s, 'fire') : 1);
  switch (q.kind) {
    case 'fire':
      if ((s.tick + k * 5) % 15 === 0) burn(sim, q);
      break;
    case 'clock':
      q.t -= DT * trodden(sim, q) * SPECIAL.clockTread;
      if (s.tick % TICKS === 0) makeNoise(sim, q.x, q.y, THROWN.clock.noise, From.Lure);
      break;
    case 'bomb':
      if (q.t <= 0) {
        const { radius, damage, noise } = THROWN.pipebomb;
        sim.bus.emit(Ev.Explosion, q.x, q.y, radius, 0);
        blast(sim, q.x, q.y, radius, 45, damage, 120, HitKind.Blast);
        makeNoise(sim, q.x, q.y, noise, From.Weapon);
      }
      break;
    default:
  }
  return q.t > 0;
}

/** Bodies that caught fire keep burning after they left the flames, and pass it on to nobody. */
function burning(sim: Sim): void {
  const { zombies: z, tick } = sim.s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.burn[i] <= 0) continue;
    z.burn[i] -= DT;
    if ((tick + i) % 15 === 0) hurtZombie(sim, i, FIRE.body * 0.25, HitKind.Fire, 0, 0, By.Fire);
  }
}

function keep<T>(list: T[], stays: (item: T, k: number) => boolean): void {
  let n = 0;
  for (let k = 0; k < list.length; k++) {
    const item = list[k];
    if (stays(item, k)) list[n++] = item;
  }
  list.length = n;
}

export const shots: System = {
  name: 'shots',
  step(sim) {
    const { s } = sim;
    // Lists may grow while they are walked (a blast drops things), so new entries wait for the next tick.
    const flying = s.shots.length;
    keep(s.shots, (q, k) => {
      if (k >= flying) return true;
      q.t -= DT;
      return !(q.kind === 'arrow' ? arrow(sim, q) : lob(sim, q) || q.t <= 0);
    });
    if (s.patches.length > 0) {
      soak(sim);
      const old = s.patches;
      s.patches = [];
      const alive = old.filter((q, k) => patch(sim, q, k));
      s.patches = alive.concat(s.patches);
    }
    burning(sim);
    for (const b of s.bodies) b.t += DT;
  },
};
