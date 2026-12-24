import { dcos, dsin, TAU } from '../core/dmath.ts';
import { LIGHT_RULE, ZOMBIES, type ZombieKind } from '../data/zombies.ts';
import { MAP, SIZE, TILE } from '../world/grid.ts';
import { isFree } from './collide.ts';
import { Who } from './gridmap.ts';
import { kindIndex } from './hurt.ts';
import { lampLight } from './light.ts';
import type { Sim } from './sim.ts';
import { MAX_ZOMBIES, ZState } from './state.ts';

/** Further than any corner of the screen, whichever way the camera is turned and the phone is held. */
export const OFFSCREEN = 350;

export function countAlive(sim: Sim): number {
  const { zombies: z } = sim.s;
  let n = 0;
  for (let i = 0; i < z.n; i++) n += z.alive[i];
  return n;
}

/** Puts one zombie on its feet and returns its index, or -1 when the pool is full. */
export function spawnZombie(
  sim: Sim,
  x: number,
  y: number,
  kind: ZombieKind,
  state: number = ZState.Wander,
  flags = 0,
  region = 0,
): number {
  const { zombies: z } = sim.s;
  const { ai } = sim.rng;
  let i = 0;
  while (i < z.n && z.alive[i] === 1) i++;
  if (i === MAX_ZOMBIES) return -1;
  if (i === z.n) z.n++;
  z.alive[i] = 1;
  z.kind[i] = kindIndex(kind);
  z.look[i] = ai.int(256);
  z.state[i] = state;
  z.region[i] = region;
  z.flags[i] = flags;
  z.x[i] = z.px[i] = z.gx[i] = z.tx[i] = x;
  z.y[i] = z.py[i] = z.gy[i] = z.ty[i] = y;
  z.angle[i] = ai.range(-3.1, 3.1);
  z.hp[i] = ZOMBIES[kind].hp;
  for (const a of [z.vx, z.vy, z.t, z.cool, z.push, z.burn, z.special, z.walked, z.flash]) a[i] = 0;
  z.lost[i] = 99;
  z.goal[i] = 0;
  z.prey[i] = 0;
  z.stuck[i] = 0;
  return i;
}

/** Spreads a group around a point. Returns how many found room. */
export function spawnGroup(
  sim: Sim,
  x: number,
  y: number,
  kind: ZombieKind,
  n: number,
  flags = 0,
  state: number = ZState.Wander,
  region = 0,
): number {
  const { ai } = sim.rng;
  const wide = 12 + Math.sqrt(n) * 11;
  let done = 0;
  for (let k = 0; k < n; k++)
    for (let tries = 0; tries < 14; tries++) {
      const a = ai.range(0, TAU);
      const d = Math.sqrt(ai.float()) * wide;
      const gx = x + dcos(a) * d;
      const gy = y + dsin(a) * d;
      if (!isFree(sim, gx, gy, 5, Who.Zombie)) continue;
      if (spawnZombie(sim, gx, gy, kind, state, flags, region) < 0) return done;
      done++;
      break;
    }
  return done;
}

/** Nobody appears before the player's eyes, in lamplight or inside a house. */
export function hidden(sim: Sim, x: number, y: number, far = OFFSCREEN): boolean {
  const { player: p } = sim.s;
  if (x < 24 || y < 24 || x > SIZE - 24 || y > SIZE - 24) return false;
  if ((x - p.x) * (x - p.x) + (y - p.y) * (y - p.y) < far * far) return false;
  if (sim.world.building[Math.floor(y / TILE) * MAP + Math.floor(x / TILE)] !== 0) return false;
  return lampLight(sim, x, y) < LIGHT_RULE.dark && isFree(sim, x, y, 5, Who.Zombie);
}
