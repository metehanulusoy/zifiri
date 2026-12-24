import { clamp, dcos, dsin, lerp, TAU } from '../../core/dmath.ts';
import { CRASH } from '../../data/nature.ts';
import { PLAYER } from '../../data/player.ts';
import { BIKE } from '../../data/vehicles.ts';
import { sees } from '../../world/cast.ts';
import { EDGE_BLOCKS } from '../../world/grid.ts';
import { Cause, Ev } from '../bus.ts';
import { contact, isFree, settle } from '../collide.ts';
import { Who } from '../gridmap.ts';
import { hurtPlayer } from '../hurt.ts';
import { From, makeNoise } from '../noise.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { Vehicle } from '../state.ts';
import { distanceTo, SHAPES, spot, world } from './body.ts';
import { start, stop } from './engine.ts';
import type { Mind } from './mind.ts';

const GAP = PLAYER.radius + 1.5;

/** The vehicle the player sits in, or null. */
export function driven(sim: Sim): Vehicle | null {
  const { player: p, vehicles } = sim.s;
  return p.vehicle >= 0 && p.mode === 'drive' ? (vehicles[p.vehicle] ?? null) : null;
}

export function enter(sim: Sim, v: Vehicle, m: Mind): void {
  const { s } = sim;
  const { player: p } = s;
  // The key press that ended the last ride must not begin the next one.
  if (m.changed === s.tick || p.mode === 'dead') return;
  if (v.kind === 'bike' && p.carrying >= 0) {
    say(sim, 'say.armsFull');
    return;
  }
  if (v.kind === 'truck' && !start(sim, v, m)) return;
  m.changed = s.tick;
  m.leaving = false;
  m.stuck = m.ahead = 0;
  m.brake = 0;
  p.vehicle = v.id;
  p.mode = 'drive';
  p.action = null;
  p.focus = null;
  p.box = null;
  p.crouch = p.running = false;
  p.reload = 0;
  sit(sim, v);
}

/** Keeps the player in the seat. */
export function sit(sim: Sim, v: Vehicle): void {
  const { player: p } = sim.s;
  p.x = v.x;
  p.y = v.y;
  p.vx = v.vx;
  p.vy = v.vy;
}

function stands(sim: Sim, v: Vehicle, x: number, y: number): boolean {
  if (!isFree(sim, x, y, PLAYER.radius, Who.Friend) || !sees(sim.world, v.x, v.y, x, y, EDGE_BLOCKS)) return false;
  return sim.s.vehicles.every(o => o.kind === 'bike' || distanceTo(o, x, y) > PLAYER.radius);
}

/** Where somebody lands who gets out; reused like `spot`, which other helpers overwrite. */
const landing = { x: 0, y: 0 };

function lands(sim: Sim, v: Vehicle, x: number, y: number): boolean {
  if (!stands(sim, v, x, y)) return false;
  landing.x = x;
  landing.y = y;
  return true;
}

/** A free place next to the vehicle: the driver's door first, then the other sides, then a circle around it. */
function beside(sim: Sim, v: Vehicle): boolean {
  const { long, wide } = SHAPES[v.kind];
  const out = wide + GAP;
  const seat = long * 0.2;
  const doors = [
    [seat, -out],
    [seat, out],
    [-seat * 2, -out],
    [-seat * 2, out],
    [-long - GAP, 0],
    [long + GAP, 0],
  ];
  for (const [x, y] of doors) {
    world(v, x, y);
    if (lands(sim, v, spot.x, spot.y)) return true;
  }
  for (let r = long; r < long + 40; r += 8)
    for (let k = 0; k < 16; k++)
      if (lands(sim, v, v.x + dcos((k * TAU) / 16) * r, v.y + dsin((k * TAU) / 16) * r)) return true;
  return false;
}

/** Gets out. Returns false when there is no room on any side; then the player stays where he is. */
export function leave(sim: Sim, v: Vehicle, m: Mind): boolean {
  const { player: p } = sim.s;
  m.leaving = false;
  if (!beside(sim, v)) {
    say(sim, 'say.noRoom');
    return false;
  }
  p.x = landing.x;
  p.y = landing.y;
  standUp(sim, v, m);
  p.vx = p.vy = 0;
  return true;
}

function standUp(sim: Sim, v: Vehicle, m: Mind): void {
  const { player: p } = sim.s;
  p.vehicle = -1;
  if (p.mode === 'drive') p.mode = 'free';
  m.changed = sim.s.tick;
  m.leaving = false;
  stop(sim, v);
}

/** Somebody who died or was carried off no longer drives. */
export function abandon(sim: Sim, v: Vehicle | null, m: Mind): void {
  if (v) standUp(sim, v, m);
  sim.s.player.vehicle = -1;
}

/** The rider goes over the handlebars. */
export function fall(sim: Sim, v: Vehicle, m: Mind, hit: number): void {
  const { player: p } = sim.s;
  const k = clamp((hit - BIKE.fallSpeed) / (BIKE.speed - BIKE.fallSpeed), 0, 1);
  settle(sim, v.x, v.y, PLAYER.radius, Who.Friend);
  p.x = contact.x;
  p.y = contact.y;
  standUp(sim, v, m);
  p.vx = dcos(v.angle) * hit * 0.6;
  p.vy = dsin(v.angle) * hit * 0.6;
  v.vx = v.vy = v.speed = 0;
  sim.bus.emit(Ev.Crash, v.x, v.y, 0.25 + 0.35 * k, v.angle);
  makeNoise(sim, v.x, v.y, CRASH.noise[0], From.World);
  hurtPlayer(sim, lerp(CRASH.fall[0], CRASH.fall[1], k), Cause.Crash, v.angle);
  if (p.hp > 0) say(sim, 'say.fell');
}
