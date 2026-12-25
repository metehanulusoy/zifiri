import { dcos, dsin } from '../../core/dmath.ts';
import { PLAYER } from '../../data/player.ts';
import { GAIT, SPECIAL, ZOMBIES, ZOMBIE_KINDS, type ZombieDef } from '../../data/zombies.ts';
import { TILE, WALL_T } from '../../world/grid.ts';
import { Ev } from '../bus.ts';
import { edgeCentre, edgeStops, edgeStructure, structureAt, TILES } from '../gridmap.ts';
import { By, hurtEdge, hurtPerson, hurtStructure, kill, zombieStrikes } from '../hurt.ts';
import { strikes } from '../reach.ts';
import type { Sim } from '../sim.ts';
import { ZState, type Person } from '../state.ts';
import { DT } from '../time.ts';
import { hurtVehicle } from '../vehicle.ts';
import { carOf, face, walker } from './steer.ts';

/** Half the length of a car: that much closer counts as touching. */
const CAR = 15;
const BOOMER = ZOMBIE_KINDS.indexOf('boomer');

export function defOf(sim: Sim, i: number): ZombieDef {
  return ZOMBIES[ZOMBIE_KINDS[sim.s.zombies.kind[i]]];
}

export function preyOf(sim: Sim, i: number): Person | null {
  const id = sim.s.zombies.prey[i];
  return id === 0 ? null : (sim.s.people.find(p => p.id === id - 1) ?? null);
}

function touches(sim: Sim, i: number, x: number, y: number, more: number): boolean {
  const { zombies: z } = sim.s;
  const dx = x - z.x[i];
  const dy = y - z.y[i];
  const r = defOf(sim, i).radius + PLAYER.radius + GAIT.reach + more;
  return dx * dx + dy * dy < r * r && strikes(sim, z.x[i], z.y[i], x, y);
}

/** Can it hit the creature it is after from here? */
function atPrey(sim: Sim, i: number, more = 0): boolean {
  const q = preyOf(sim, i);
  if (q) return (q.state === 'base' || q.state === 'follow') && touches(sim, i, q.x, q.y, more);
  const { player: p } = sim.s;
  return p.mode !== 'dead' && touches(sim, i, p.x, p.y, more + (p.vehicle >= 0 ? CAR : 0));
}

/** Is it standing at the piece of wall or the thing it wants to break? */
function atGoal(sim: Sim, i: number): boolean {
  const { zombies: z } = sim.s;
  const goal = z.goal[i];
  const r = defOf(sim, i).radius + WALL_T / 2 + 3;
  if (goal > 0) {
    if (!edgeStops(sim, goal - 1, walker(z.kind[i]))) {
      z.goal[i] = 0;
      return false;
    }
    const [ex, ey] = edgeCentre(goal - 1);
    const dx = Math.abs(ex - z.x[i]);
    const dy = Math.abs(ey - z.y[i]);
    return goal <= TILES ? dy < r && dx < 13 : dx < r && dy < 13;
  }
  const car = carOf(sim, goal);
  if (car) return (car.x - z.x[i]) ** 2 + (car.y - z.y[i]) ** 2 < (r + CAR + PLAYER.radius) ** 2;
  const st = structureAt(sim, -goal - 1);
  if (!st) {
    z.goal[i] = 0;
    return false;
  }
  const dx = Math.abs(st.x * TILE + 8 - z.x[i]);
  const dy = Math.abs(st.y * TILE + 8 - z.y[i]);
  return dx < r + 7 && dy < r + 7;
}

/** Raises the arm when there is something to hit. */
export function engage(sim: Sim, i: number): boolean {
  const { zombies: z } = sim.s;
  if (z.cool[i] > 0) return false;
  const def = defOf(sim, i);
  const hunts = z.state[i] === ZState.Chase;
  if (hunts && def.damage > 0 && atPrey(sim, i)) z.goal[i] = 0;
  else if (z.goal[i] === 0 || def.breaks === 0 || !atGoal(sim, i)) return false;
  z.state[i] = ZState.Attack;
  z.t[i] = 0;
  sim.bus.emit(Ev.Lunge, z.x[i], z.y[i], i, z.kind[i]);
  return true;
}

function hit(sim: Sim, i: number, def: ZombieDef): void {
  const { zombies: z, player: p, vehicles } = sim.s;
  const goal = z.goal[i];
  if (z.kind[i] === BOOMER) {
    // Its blow is its end; the blast does the rest.
    kill(sim, i, By.Blast, z.angle[i]);
    return;
  }
  if (goal > 0) {
    const st = edgeStructure(sim, goal - 1);
    if (st) hurtStructure(sim, st, def.breaks);
    else hurtEdge(sim, goal - 1, def.breaks);
    return;
  }
  if (goal < 0) {
    const car = carOf(sim, goal);
    const st = structureAt(sim, -goal - 1);
    if (car) hurtVehicle(sim, car, def.breaks);
    else if (st) hurtStructure(sim, st, def.breaks);
    return;
  }
  // The prey had a third of a second to step back or roll away.
  if (!atPrey(sim, i, GAIT.slack)) return;
  const q = preyOf(sim, i);
  const x = q ? q.x : p.x;
  const y = q ? q.y : p.y;
  const dx = x - z.x[i];
  const dy = y - z.y[i];
  if (dx * dcos(z.angle[i]) + dy * dsin(z.angle[i]) < -2) return;
  if (q) {
    hurtPerson(sim, q, def.damage);
    sim.bus.emit(Ev.HitWall, q.x, q.y, z.angle[i], 1);
  } else if (p.vehicle >= 0) {
    const car = vehicles.find(v => v.id === p.vehicle);
    if (!car) return;
    hurtVehicle(sim, car, def.breaks);
    if (car.kind === 'bike') zombieStrikes(sim, i, def.damage);
  } else zombieStrikes(sim, i, def.damage);
}

/** One tick of a blow: arm up, strike, recover. Returns true when it is over. */
export function swingArm(sim: Sim, i: number): boolean {
  const { zombies: z, player: p } = sim.s;
  const def = defOf(sim, i);
  const windup = z.kind[i] === BOOMER ? SPECIAL.boomFuse : Math.min(GAIT.windup, def.every * 0.45);
  const before = z.t[i];
  z.t[i] += DT;
  if (z.goal[i] > 0) {
    const [x, y] = edgeCentre(z.goal[i] - 1);
    face(sim, i, x, y);
  } else if (z.goal[i] === 0 && before < windup) {
    const q = preyOf(sim, i);
    face(sim, i, q ? q.x : p.x, q ? q.y : p.y);
  }
  if (before < windup && z.t[i] >= windup) hit(sim, i, def);
  return z.t[i] >= def.every;
}
