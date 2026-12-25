import { clamp, datan2, dcos, dsin, lerp } from '../../core/dmath.ts';
import { CRASH, DRIVING } from '../../data/nature.ts';
import { BIKE, TRUCK } from '../../data/vehicles.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../../data/zombies.ts';
import { EDGE_HP, SUB, SUBS } from '../../world/grid.ts';
import { Ev, HitKind } from '../bus.ts';
import { contact } from '../collide.ts';
import { edgeKind, edgeStructure } from '../gridmap.ts';
import { By, hurtEdge, hurtStructure, hurtZombie } from '../hurt.ts';
import { From, makeNoise } from '../noise.ts';
import type { Sim } from '../sim.ts';
import type { Vehicle } from '../state.ts';
import { DT } from '../time.ts';
import { local, pushOut, SHAPES, spot, touch } from './body.ts';
import { turnBy } from './drive.ts';
import type { Mind } from './mind.ts';

const HEAVY = new Set<number>(ZOMBIE_KINDS.flatMap((k, i) => (ZOMBIES[k].mass > CRASH.heavy ? [i] : [])));
const CRAWLER = ZOMBIE_KINDS.indexOf('crawler');

/** Takes hit points off without a sound; `hurtVehicle` is for blows from outside. */
function dent(v: Vehicle, by: number): void {
  if (v.kind === 'truck') v.hp = Math.max(0, v.hp - by * (v.bumper ? CRASH.bumper : 1));
}

/**
 * Drives into a door, a fence or a shop front. Returns true when it gave way: then the vehicle goes
 * on, only slower. The own walls take damage as well, but never let the truck through.
 */
function smash(sim: Sim, v: Vehicle, key: number, hit: number): boolean {
  if (v.kind !== 'truck' || hit < CRASH.ramFrom) return false;
  const st = edgeStructure(sim, key);
  if (st) {
    if (hit > CRASH.from) hurtStructure(sim, st, hit * CRASH.ramBuilt, false);
    return false;
  }
  const full = EDGE_HP[edgeKind(sim.world, key)];
  if (full === 0 || !hurtEdge(sim, key, hit * CRASH.ram)) return false;
  dent(v, full * CRASH.dent);
  const keep = 1 - clamp(full * CRASH.loss, CRASH.lossMin, CRASH.lossMax);
  v.vx *= keep;
  v.vy *= keep;
  return true;
}

/** Direction and depth of the last push; reused so that nothing is allocated. */
const push = { x: 0, y: 0, deep: 0, post: false };

/** Middle of the lone 8 px cell that stands in the way, if it is one: a tree, a pole, a barrel. */
const post = { x: 0, y: 0 };

function findPost(sim: Sim, x: number, y: number, nx: number, ny: number, r: number): boolean {
  const { solid } = sim.world;
  // The point of contact may lie right on the border of the cell, so look a pixel to both sides as well.
  for (let t = 0; t < 3; t++) {
    const off = t === 2 ? -1 : t;
    const i = Math.floor((x - nx * (r + 1) - ny * off) / SUB);
    const j = Math.floor((y - ny * (r + 1) + nx * off) / SUB);
    const at = j * SUBS + i;
    if (!solid[at]) continue;
    post.x = (i + 0.5) * SUB;
    post.y = (j + 0.5) * SUB;
    return !solid[at - 1] && !solid[at + 1] && !solid[at - SUBS] && !solid[at + SUBS];
  }
  return false;
}

/**
 * Reads the answer of `touch` for a circle of a vehicle that looks towards (c, s). Lone trees are round
 * here, and never met quite head-on, so that a forest turns the nose aside instead of holding it.
 */
function pushed(sim: Sim, x: number, y: number, r: number, c: number, s: number): boolean {
  let nx = contact.x - x;
  let ny = contact.y - y;
  let deep = Math.sqrt(nx * nx + ny * ny);
  push.post = false;
  if (deep < 1e-4) return false;
  nx /= deep;
  ny /= deep;
  if (contact.solid && contact.edge < 0 && findPost(sim, x, y, nx, ny, r)) {
    const dx = x - post.x;
    const dy = y - post.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    deep = r + CRASH.post - d;
    if (deep <= 0 || d === 0) return false;
    push.post = true;
    const ahead = (dx * c + dy * s) / d;
    const side = (dy * c - dx * s) / d;
    const least = CRASH.glance;
    if (Math.abs(side) < least) {
      const b = side < 0 ? -least : least;
      const a = (ahead < 0 ? -1 : 1) * Math.sqrt(1 - least * least);
      nx = a * c - b * s;
      ny = a * s + b * c;
    } else {
      nx = dx / d;
      ny = dy / d;
    }
  }
  push.x = nx;
  push.y = ny;
  push.deep = deep;
  return true;
}

/**
 * Moves the vehicle for one tick. Each circle along its length that meets something is pushed out;
 * pushes away from the middle also turn the body, so it slides along walls instead of sticking to
 * them. Returns the hardest hit in pixels per second.
 */
export function move(sim: Sim, v: Vehicle, m: Mind): number {
  const b = SHAPES[v.kind];
  v.x += v.vx * DT;
  v.y += v.vy * DT;
  let hardest = 0;
  let hx = v.x;
  let hy = v.y;
  let nose = false;
  for (let pass = 0; pass < 2; pass++)
    for (const at of b.at) {
      const c = dcos(v.angle);
      const s = dsin(v.angle);
      const x = v.x + c * at;
      const y = v.y + s * at;
      touch(sim, x, y, b.r);
      if (!pushed(sim, x, y, b.r, c, s)) continue;
      const { x: nx, y: ny, deep } = push;
      const yaw = m.yaw[v.id] ?? 0;
      const hit = -((v.vx - yaw * at * s) * nx + (v.vy + yaw * at * c) * ny);
      if (hit > 0 && contact.edge >= 0 && smash(sim, v, contact.edge, hit)) continue;
      if (!push.post) {
        m.wallX = nx;
        m.wallY = ny;
        m.along = DRIVING.along;
        m.own = contact.edge >= 0 && edgeStructure(sim, contact.edge) !== null;
      }
      // Leaning on one end turns the body and moves its middle less.
      const lever = at * (c * ny - s * nx);
      const share = 1 / (1 + (lever * lever) / b.spin);
      v.x += nx * deep * share;
      v.y += ny * deep * share;
      turnBy(v, (lever * deep * share) / b.spin);
      if (at > 0 && nx * c + ny * s < -0.75) nose = true;
      if (hit <= 0) continue;
      const kick =
        hit * share * (1 + (hit > CRASH.from ? (contact.solid ? CRASH.bounceSolid : CRASH.bounceWall) : 0));
      v.vx += nx * kick;
      v.vy += ny * kick;
      m.yaw[v.id] = clamp(yaw + (lever * kick * CRASH.twist) / b.spin, -CRASH.twistMost, CRASH.twistMost);
      if (hit > hardest) {
        hardest = hit;
        hx = x - nx * b.r;
        hy = y - ny * b.r;
      }
    }
  if (nose && Math.abs(v.speed) < 40) m.stuck = DRIVING.backOff;
  else if (m.stuck > 0) m.stuck -= DT;
  if (m.along > 0) m.along -= DT;
  if (m.ahead > 0) m.ahead -= DT;
  if (m.crash > 0) m.crash -= DT;
  // A rider who falls makes his own noise, see `fall`.
  const tumbles = v.kind === 'bike' && hardest > BIKE.fallSpeed;
  if (hardest > CRASH.from && m.crash <= 0 && !tumbles) {
    m.crash = 0.25;
    const k = clamp((hardest - CRASH.from) / (TRUCK.speed - CRASH.from), 0.08, 1);
    dent(v, (hardest - CRASH.from) * CRASH.harm);
    sim.bus.emit(Ev.Crash, hx, hy, k, v.angle);
    makeNoise(sim, hx, hy, lerp(CRASH.noise[0], CRASH.noise[1], k), From.World);
  }
  return hardest;
}

/**
 * Bodies in the way: a fast truck runs them over and throws them aside, a slow one shoves them off.
 * Returns true when a bicycle hit somebody so hard that its rider falls.
 */
export function plough(sim: Sim, v: Vehicle, m: Mind): boolean {
  const { s } = sim;
  const { zombies: z } = s;
  const truck = v.kind === 'truck';
  const b = SHAPES[v.kind];
  const far = b.long + b.wide + 12;
  let fell = false;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    const dx = z.x[i] - v.x;
    const dy = z.y[i] - v.y;
    if (dx > far || dx < -far || dy > far || dy < -far) continue;
    const kind = z.kind[i];
    const { radius } = ZOMBIES[ZOMBIE_KINDS[kind]];
    local(v, z.x[i], z.y[i]);
    const side = spot.y;
    if (Math.abs(spot.x) >= b.long + radius || Math.abs(side) >= b.wide + radius) continue;
    const speed = Math.sqrt(v.vx * v.vx + v.vy * v.vy);
    const towards = v.vx * dx + v.vy * dy > 0;
    const fast = speed >= (truck ? TRUCK.ramFrom : BIKE.fallSpeed);
    if (fast && towards && s.tick - m.hitAt[i] > CRASH.again) {
      m.hitAt[i] = s.tick;
      if (runOver(sim, v, i, speed, side)) fell = true;
    } else if (((truck && kind !== CRAWLER) || speed > 5) && pushOut(v, z.x[i], z.y[i], radius, 3)) {
      z.x[i] = spot.x;
      z.y[i] = spot.y;
      if (truck || !towards || s.tick - m.hitAt[i] <= CRASH.again) continue;
      m.hitAt[i] = s.tick;
      v.vx *= DRIVING.brush;
      v.vy *= DRIVING.brush;
    }
  }
  return fell;
}

function runOver(sim: Sim, v: Vehicle, i: number, speed: number, side: number): boolean {
  const { zombies: z } = sim.s;
  const angle = datan2(v.vy, v.vx) + (side < 0 ? -1 : 1) * CRASH.throwSide;
  const push = CRASH.throwBase + speed * CRASH.throwSpeed;
  if (v.kind === 'bike') {
    hurtZombie(sim, i, CRASH.bikeHit, HitKind.Car, angle, push * 0.5, By.Car);
    return true;
  }
  const heavy = HEAVY.has(z.kind[i]);
  const k = clamp((speed - TRUCK.ramFrom) / (TRUCK.speed - TRUCK.ramFrom), 0, 1);
  const damage = lerp(TRUCK.ramMin, TRUCK.ramMax, k);
  const x = z.x[i];
  const y = z.y[i];
  hurtZombie(sim, i, damage, HitKind.Car, angle, push, By.Car);
  v.hp = Math.max(0, v.hp - damage * (v.bumper ? TRUCK.wearBumper : TRUCK.wear));
  const keep = heavy ? CRASH.heavyKeep : 1 - (v.bumper ? TRUCK.slowBumper : TRUCK.slowPerHit);
  v.vx *= keep;
  v.vy *= keep;
  if (heavy) sim.bus.emit(Ev.Crash, x, y, 0.4 + 0.4 * k, v.angle);
  return false;
}
