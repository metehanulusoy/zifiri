import { PLAYER } from '../../data/player.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../../data/zombies.ts';
import { SIZE } from '../../world/grid.ts';
import { contact, settle } from '../collide.ts';
import type { Sim } from '../sim.ts';
import { MAX_ZOMBIES, ZFlag } from '../state.ts';
import { DT } from '../time.ts';
import { crash } from './special.ts';
import { walker } from './steer.ts';

const CELL = 12;
const COLS = Math.ceil(SIZE / CELL);
const head = new Int16Array(COLS * COLS).fill(-1);
const link = new Int16Array(MAX_ZOMBIES);
const cell = new Int32Array(MAX_ZOMBIES);

/** Nobody is thrown further than this in one tick, or he would land behind the wall. */
const MAX_SPEED = 300;
const MAX_SHOVE = 2.5;
/** Rounds of pushing apart; a crowd at a door needs more than one. */
const ROUNDS = 4;
/**
 * Walls and things feel nobody as thicker than this, or one big body would close an alley for all behind it.
 * The narrowest gap the ways lead through is half a tile, between two things that stand corner to corner.
 */
const SLIM = 3.9;

const RADIUS = ZOMBIE_KINDS.map(k => ZOMBIES[k].radius);
const MASS = ZOMBIE_KINDS.map(k => ZOMBIES[k].mass);

/** Neighbours close enough to touch during this tick. */
let pairs = new Int16Array(4096);
let count = 0;
const touched = new Uint8Array(MAX_ZOMBIES);

function meet(sim: Sim, i: number, j: number): void {
  const { zombies: z } = sim.s;
  const r = RADIUS[z.kind[i]] + RADIUS[z.kind[j]] + 3;
  const dx = z.x[j] - z.x[i];
  const dy = z.y[j] - z.y[i];
  if (dx * dx + dy * dy >= r * r) return;
  if (count + 2 > pairs.length) {
    const more = new Int16Array(pairs.length * 2);
    more.set(pairs);
    pairs = more;
  }
  pairs[count++] = i;
  pairs[count++] = j;
}

/** Pushes two overlapping bodies apart, the lighter one further. */
function part(sim: Sim, i: number, j: number): void {
  const { zombies: z } = sim.s;
  const r = RADIUS[z.kind[i]] + RADIUS[z.kind[j]];
  let dx = z.x[j] - z.x[i];
  let dy = z.y[j] - z.y[i];
  let d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return;
  if (d2 < 0.01) {
    dx = ((i * 7) % 5) - 2.1;
    dy = ((j * 3) % 5) - 1.9;
    d2 = dx * dx + dy * dy;
  }
  touched[i] = 1;
  touched[j] = 1;
  const d = Math.sqrt(d2);
  const shove = Math.min(MAX_SHOVE, r - d);
  const a = MASS[z.kind[i]];
  const b = MASS[z.kind[j]];
  const ux = (dx / d) * shove;
  const uy = (dy / d) * shove;
  const toI = b / (a + b);
  z.x[i] -= ux * toI;
  z.y[i] -= uy * toI;
  z.x[j] += ux * (1 - toI);
  z.y[j] += uy * (1 - toI);
}

function build(sim: Sim): void {
  const { zombies: z } = sim.s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    const c = Math.floor(z.y[i] / CELL) * COLS + Math.floor(z.x[i] / CELL);
    cell[i] = c;
    link[i] = head[c];
    head[c] = i;
  }
}

function clear(sim: Sim): void {
  const { zombies: z } = sim.s;
  for (let i = 0; i < z.n; i++) if (z.alive[i] === 1) head[cell[i]] = -1;
}

/** Moves everybody by their speed, keeps them apart and out of walls. */
export function crowd(sim: Sim, speed: Float32Array): void {
  const { zombies: z, player: p } = sim.s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    const v = Math.sqrt(z.vx[i] * z.vx[i] + z.vy[i] * z.vy[i]);
    const k = v > MAX_SPEED ? MAX_SPEED / v : 1;
    z.x[i] += z.vx[i] * k * DT;
    z.y[i] += z.vy[i] * k * DT;
  }
  build(sim);
  count = 0;
  for (let i = 0; i < z.n; i++) {
    touched[i] = 0;
    if (z.alive[i] === 0) continue;
    const c = cell[i];
    for (let j = link[i]; j >= 0; j = link[j]) meet(sim, i, j);
    // Half of the neighbours are enough: the others find this one themselves.
    for (let k = 0; k < 4; k++) {
      const n = c + (k === 0 ? 1 : COLS + k - 2);
      if (n < 0 || n >= head.length) continue;
      for (let j = head[n]; j >= 0; j = link[j]) meet(sim, i, j);
    }
  }
  clear(sim);
  for (let round = 0; round < ROUNDS; round++) {
    if ((round & 1) === 0) for (let k = 0; k < count; k += 2) part(sim, pairs[k], pairs[k + 1]);
    else for (let k = count - 2; k >= 0; k -= 2) part(sim, pairs[k], pairs[k + 1]);
  }
  const solid = p.mode !== 'dead' && p.mode !== 'roll' && p.vehicle < 0;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    const r = RADIUS[z.kind[i]];
    if (solid) {
      const dx = z.x[i] - p.x;
      const dy = z.y[i] - p.y;
      const d2 = dx * dx + dy * dy;
      const min = r + PLAYER.radius;
      if (d2 < min * min && d2 > 0.01) {
        const d = Math.sqrt(d2);
        z.x[i] += (dx / d) * (min - d) * 0.6;
        z.y[i] += (dy / d) * (min - d) * 0.6;
      }
    }
    settle(sim, z.x[i], z.y[i], Math.min(r, SLIM), walker(z.kind[i]));
    z.x[i] = contact.x;
    z.y[i] = contact.y;
    if ((z.flags[i] & ZFlag.Charging) !== 0) crash(sim, i);
    pace(sim, i, speed[i], contact.edge >= 0 || contact.solid);
  }
}

/** Notes the way made and whether somebody wants to walk but cannot. */
function pace(sim: Sim, i: number, want: number, wall: boolean): void {
  const { zombies: z } = sim.s;
  const dx = z.x[i] - z.px[i];
  const dy = z.y[i] - z.py[i];
  const d = Math.sqrt(dx * dx + dy * dy);
  z.walked[i] += d;
  // Whoever is held up by a wall or by others loses the speed he could not use.
  if (wall || (touched[i] === 1 && z.push[i] <= 0)) {
    z.vx[i] = dx / DT;
    z.vy[i] = dy / DT;
  }
  if (z.stuck[i] >= 100) return;
  if (want > 4 && d < want * DT * 0.25 && z.push[i] <= 0) z.stuck[i] = Math.min(99, z.stuck[i] + 1);
  else if (z.stuck[i] > 0) z.stuck[i]--;
}
