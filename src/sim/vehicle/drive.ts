import { angleDiff, clamp, datan2, dcos, dsin, PI, TAU } from '../../core/dmath.ts';
import { BIKE_FEEL, DRIVING, TRUCK_FEEL } from '../../data/nature.ts';
import { BIKE, TRUCK } from '../../data/vehicles.ts';
import { Ev } from '../bus.ts';
import type { Sim } from '../sim.ts';
import type { Vehicle } from '../state.ts';
import { DT } from '../time.ts';
import { groundGrip, weatherGrip } from './grip.ts';
import type { Mind } from './mind.ts';
import { roomToSwing } from './swing.ts';

/** What the driver wants right now: speed along the vehicle, wheel from -1 to 1, foot on the brake. */
const wish = { speed: 0, wheel: 0, brake: false, coast: true };

/** The stick after a wall had its say; reused so that nothing is allocated. */
const stick = { x: 0, y: 0 };

/** Only the truck has a reverse gear worth the name; a bicycle just rides a tight curve. */
const leadsBack = (v: Vehicle, u: number, off: number): boolean =>
  v.kind === 'truck' && off > (u < -3 ? DRIVING.frontAt : DRIVING.backAt);

/**
 * Scraping along a wall: keeps the part of the wish that leads past it. Head-on stays head-on. Where the way
 * past needs the other gear, the vehicle first gets clear of the wall, or it would change gears for ever.
 */
function pastWall(v: Vehicle, m: Mind, u: number): void {
  const into = stick.x * m.wallX + stick.y * m.wallY;
  if (m.along <= 0 || into >= 0) return;
  const x = stick.x - into * m.wallX;
  const y = stick.y - into * m.wallY;
  const left = Math.sqrt(x * x + y * y);
  if (left <= 0.35) return;
  const off = Math.abs(angleDiff(v.angle, datan2(y, x)));
  const tail = leadsBack(v, u, Math.abs(angleDiff(v.angle, datan2(stick.y, stick.x))));
  if (tail ? leadsBack(v, u, off) : off < DRIVING.past) {
    stick.x = x / Math.sqrt(left);
    stick.y = y / Math.sqrt(left);
  } else if (tail) m.ahead = DRIVING.pullAhead;
  else if (u > -3 && u < 40) m.stuck = DRIVING.backOff;
}

/**
 * Twin-stick driving: the stick says where to go on the map and not how to turn the wheel. The vehicle
 * steers there by itself, takes corners slower, and backs up when the way leads behind it.
 */
function read(sim: Sim, v: Vehicle, m: Mind, u: number, top: number): void {
  stick.x = sim.input.mx;
  stick.y = sim.input.my;
  pastWall(v, m, u);
  const { x: mx, y: my } = stick;
  const feel = v.kind === 'truck' ? TRUCK_FEEL : BIKE_FEEL;
  const reverse = v.kind === 'truck' ? TRUCK.reverse : DRIVING.bikeReverse;
  const l = Math.min(1, Math.sqrt(mx * mx + my * my));
  wish.speed = 0;
  wish.wheel = 0;
  wish.brake = m.leaving;
  wish.coast = l <= 0.15 && !m.leaving;
  if (l <= 0.15 || m.leaving) {
    m.back = 0;
    m.swing = 0;
    return;
  }
  const a = datan2(my, mx);
  const d = angleDiff(v.angle, a);
  const off = Math.abs(d);
  if (m.ahead <= 0 && leadsBack(v, u, off)) {
    wish.speed = -reverse * l;
    wish.brake = u > 4;
    if (!wish.brake) wish.wheel = backUp(sim, v, m, u, d, a);
    return;
  }
  m.back = 0;
  m.swing = 0;
  wish.wheel = clamp(d * 3, -1, 1);
  if (m.stuck > 0 && off > 0.4) {
    // Nose against something and the way leads sideways: back off a little while turning.
    wish.speed = -reverse * 0.8;
    wish.wheel = d < 0 ? -1 : 1;
    return;
  }
  wish.speed = top * l * (1 - (1 - feel.corner) * Math.min(1, off / (PI / 2)));
}

/**
 * The wheel while the tail goes first. A short way back is driven backwards; whoever wants to go further
 * gets the nose swung round as soon as there is room for it.
 */
function backUp(sim: Sim, v: Vehicle, m: Mind, u: number, d: number, a: number): number {
  m.back += DT;
  if (m.swing !== 0) {
    if (m.along <= 0 || u < -12) return m.swing;
    // The tail met something after all: try again a little later.
    m.swing = 0;
    m.back = 0;
  } else if (m.back > DRIVING.patience) {
    m.swing = roomToSwing(sim, v, d);
    if (m.swing !== 0) return m.swing;
  }
  return clamp(angleDiff(v.angle + PI, a) * 3, -1, 1);
}

/** Changes the speed along the vehicle for one tick. */
function pedals(v: Vehicle, u: number, grip: number, powered: boolean, hand: boolean): number {
  const truck = v.kind === 'truck';
  const def = truck ? TRUCK : BIKE;
  const feel = truck ? TRUCK_FEEL : BIKE_FEEL;
  const slow = (by: number): number => (u > 0 ? Math.max(0, u - by * DT) : Math.min(0, u + by * DT));
  if (hand) u = slow(DRIVING.handbrakeSlow * grip);
  if (wish.brake) return slow(def.brake * grip);
  if (wish.coast || !powered) return slow(Math.abs(u) * (truck ? TRUCK.drag : DRIVING.bikeDrag) + feel.roll);
  const { speed } = wish;
  if (hand) return u;
  if (u * speed < 0) return slow(def.brake * grip);
  if (Math.abs(u) > Math.abs(speed)) {
    const by = def.brake * DRIVING.lift * grip * DT;
    return speed >= 0 ? Math.max(speed, u - by) : Math.min(speed, u + by);
  }
  const part = u / def.speed;
  const by = def.accel * grip * (1 - feel.fade * part * part) * DT;
  return speed >= 0 ? Math.min(speed, u + by) : Math.max(speed, u - by);
}

/** One tick at the wheel: sets speed and direction, moves nothing yet. Returns the load of the engine, 0..1. */
export function drive(sim: Sim, v: Vehicle, m: Mind, powered: boolean): number {
  const truck = v.kind === 'truck';
  const def = truck ? TRUCK : BIKE;
  const feel = truck ? TRUCK_FEEL : BIKE_FEEL;
  const firm = groundGrip(sim, v.x, v.y);
  const grip = firm * weatherGrip(sim, v.x, v.y);
  const hand = m.brake > 0;
  const c = dcos(v.angle);
  const s = dsin(v.angle);
  let u = v.vx * c + v.vy * s;
  let w = v.vy * c - v.vx * s;
  read(sim, v, m, u, def.speed * firm);
  u = pedals(v, u, grip, powered, hand);
  // Tyres pull the body into line; how hard depends on the ground.
  const hold = feel.hold * grip * grip * (hand ? DRIVING.handbrakeHold : 1) * DT;
  const caught = clamp(w, -hold, hold);
  if (u > 0 && wish.speed > u) u = Math.min(wish.speed, u + (DRIVING.carry * caught * w) / Math.max(30, u));
  w -= caught;
  v.vx = u * c - w * s;
  v.vy = u * s + w * c;
  v.speed = u;

  const fast = Math.abs(u);
  const more = hand ? DRIVING.handbrakeTurn : 1;
  const limit = Math.min(def.turn * more, fast / feel.radius, (feel.bite * more) / Math.max(1, fast));
  const step = (def.turn / feel.lock) * DT;
  const yaw = m.yaw[v.id] ?? 0;
  m.yaw[v.id] = yaw + clamp(wish.wheel * limit - yaw, -step, step);
  turnBy(v, m.yaw[v.id] * DT);
  squeal(sim, v, m, Math.abs(w), hand && fast > 45);
  return wish.coast || wish.brake ? 0 : 1;
}

/** Nobody at the wheel: rolls out and comes to rest. Returns false once it stands. */
export function rollOut(v: Vehicle, m: Mind): boolean {
  const l = Math.sqrt(v.vx * v.vx + v.vy * v.vy);
  const by = DRIVING.parked * DT;
  if (l <= by) {
    v.vx = v.vy = v.speed = 0;
    m.yaw[v.id] = 0;
    return false;
  }
  v.vx -= (v.vx / l) * by;
  v.vy -= (v.vy / l) * by;
  v.speed = v.vx * dcos(v.angle) + v.vy * dsin(v.angle);
  m.yaw[v.id] = (m.yaw[v.id] ?? 0) * 0.9;
  turnBy(v, m.yaw[v.id] * DT);
  return true;
}

export function turnBy(v: Vehicle, by: number): void {
  v.angle += by;
  v.angle -= TAU * Math.floor(v.angle / TAU + 0.5);
}

function squeal(sim: Sim, v: Vehicle, m: Mind, side: number, hand: boolean): void {
  if (m.skid > 0) m.skid -= DT;
  if ((side < DRIVING.skidFrom && !hand) || m.skid > 0 || v.kind !== 'truck') return;
  m.skid = DRIVING.skidEvery;
  const back = -TRUCK.length * 0.3;
  const strength = clamp(side / 110, hand ? 0.5 : 0.2, 1);
  sim.bus.emit(Ev.Skid, v.x + dcos(v.angle) * back, v.y + dsin(v.angle) * back, strength, v.angle);
}
