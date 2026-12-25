import { lerp } from '../core/dmath.ts';
import { DRIVING, MOTOR } from '../data/nature.ts';
import { NOISE, PLAYER } from '../data/player.ts';
import { BIKE, TRUCK } from '../data/vehicles.ts';
import { Ev } from './bus.ts';
import { contact, settle } from './collide.ts';
import { Who } from './gridmap.ts';
import { Btn } from './input.ts';
import { From, makeNoise } from './noise.ts';
import { sayRarely } from './say.ts';
import type { Sim, System } from './sim.ts';
import type { Vehicle } from './state.ts';
import { DT } from './time.ts';
import { gauge, pushOut, spot } from './vehicle/body.ts';
import { move, plough } from './vehicle/crash.ts';
import { VEHICLE_DEEDS } from './vehicle/deeds.ts';
import { drive, rollOut } from './vehicle/drive.ts';
import { battery, condition, hum } from './vehicle/engine.ts';
import { mindOf, type Mind } from './vehicle/mind.ts';
import { abandon, driven, fall, leave, sit } from './vehicle/seat.ts';
import { comeFree } from './vehicle/wedge.ts';

export { isReady, missing, tank } from './vehicle/engine.ts';
export { driven } from './vehicle/seat.ts';

/** Puts a vehicle into the world, the truck as it is found: no battery, no tyre, a dry tank. */
export function addVehicle(sim: Sim, kind: Vehicle['kind'], x: number, y: number, angle: number): Vehicle {
  const truck = kind === 'truck';
  const v: Vehicle = {
    id: sim.s.vehicles.length,
    kind,
    x,
    y,
    px: x,
    py: y,
    vx: 0,
    vy: 0,
    angle,
    speed: 0,
    hp: truck ? Math.round(TRUCK.hp * MOTOR.foundHp) : 1,
    fuel: 0,
    battery: 0,
    hasBattery: !truck,
    hasTyre: !truck,
    engine: false,
    lights: false,
    bumper: false,
    spot: false,
    bed: false,
    store: Array.from({ length: truck ? TRUCK.slots : BIKE.slots }, () => null),
  };
  sim.s.vehicles.push(v);
  return v;
}

/** A blow against the truck, for zombies that cannot get at the driver. */
export function hurtVehicle(sim: Sim, v: Vehicle, damage: number): void {
  if (v.kind !== 'truck' || v.hp <= 0) return;
  v.hp = Math.max(0, v.hp - damage);
  sim.bus.emit(Ev.HitWall, v.x, v.y, v.angle, 2);
  condition(sim, v);
}

/** From the seat the own barricade looks like any other shadow: whoever goes on pushing at it is told. */
function lean(sim: Sim, v: Vehicle, m: Mind): void {
  const { mx, my } = sim.input;
  const pushes = m.own && m.along > 0 && mx * m.wallX + my * m.wallY < -0.5 && Math.abs(v.speed) < DRIVING.getOut;
  m.held = Math.max(0, m.held + (pushes ? DT : -DT));
  if (m.held > 1) sayRarely(sim, 'say.ownWall');
}

function atTheWheel(sim: Sim, v: Vehicle, m: Mind): void {
  const { s, input } = sim;
  if ((input.buttons & Btn.Roll) !== 0) m.brake = DRIVING.handbrake;
  if ((sim.pressed & Btn.Light) !== 0 && v.kind === 'truck' && v.battery > 0) {
    v.lights = !v.lights;
    sim.bus.emit(Ev.LightSwitch, v.x, v.y, v.lights ? 1 : 0);
  }
  // Getting out at full speed means braking first; a second press changes the mind.
  if ((sim.pressed & Btn.Interact) !== 0 && m.changed !== s.tick) m.leaving = !m.leaving;
  const truck = v.kind === 'truck';
  if (truck && v.engine && comeFree(sim, v, m)) {
    sit(sim, v);
    return;
  }
  const load = drive(sim, v, m, truck ? v.engine : true);
  const hit = move(sim, v, m);
  const thrown = plough(sim, v, m);
  const before = Math.abs(v.speed);
  gauge(v);
  if (truck) {
    lean(sim, v, m);
    hum(sim, v, m, load);
    battery(sim, v, m);
  } else {
    pedal(sim, v, m);
    if (hit > BIKE.fallSpeed || thrown) {
      fall(sim, v, m, Math.max(hit, before, BIKE.fallSpeed));
      return;
    }
  }
  condition(sim, v);
  if (m.leaving && v.vx * v.vx + v.vy * v.vy < DRIVING.getOut * DRIVING.getOut && leave(sim, v, m)) return;
  sit(sim, v);
}

/** A bicycle ticks and rattles a little, louder the faster it goes. */
function pedal(sim: Sim, v: Vehicle, m: Mind): void {
  m.hum -= DT;
  const k = Math.abs(v.speed) / BIKE.speed;
  if (m.hum > 0 || k < 0.1) return;
  m.hum = DRIVING.noiseEvery;
  makeNoise(sim, v.x, v.y, BIKE.noise * lerp(0.5, 1, Math.min(1, k)), From.Step);
}

/** Nobody inside: roll out, hold off the crowd, live from the battery. */
function parked(sim: Sim, v: Vehicle, m: Mind): void {
  if (v.vx !== 0 || v.vy !== 0) {
    if (rollOut(v, m)) move(sim, v, m);
  }
  if (v.kind !== 'truck') return;
  plough(sim, v, m);
  battery(sim, v, m);
  condition(sim, v);
}

/** A parked truck is a wall for people on foot; the map knows nothing about it. */
function keepOut(sim: Sim, v: Vehicle): void {
  const { player: p, people } = sim.s;
  const afoot = p.mode === 'free' || p.mode === 'act' || p.mode === 'roll';
  if (afoot && p.vehicle < 0 && pushOut(v, p.x, p.y, PLAYER.radius - 0.5, 4)) {
    // Walls win: otherwise the truck would press somebody through one.
    settle(sim, spot.x, spot.y, PLAYER.radius, Who.Friend);
    p.x = contact.x;
    p.y = contact.y;
  }
  for (const q of people) {
    if (q.state !== 'base' && q.state !== 'follow' && q.state !== 'waiting') continue;
    if (!pushOut(v, q.x, q.y, PLAYER.radius - 0.5, 2)) continue;
    settle(sim, spot.x, spot.y, PLAYER.radius, Who.Friend);
    q.x = contact.x;
    q.y = contact.y;
  }
}

export const vehicle: System = {
  name: 'vehicle',
  init(sim, fresh) {
    if (!fresh) return;
    for (const p of sim.world.spots)
      if (p.kind === 'truck' || p.kind === 'bike') addVehicle(sim, p.kind, p.x, p.y, p.angle);
  },
  step(sim) {
    const { s } = sim;
    if (s.vehicles.length === 0) return;
    const { player: p } = s;
    const m = mindOf(sim);
    if (m.horn > 0) m.horn -= DT;
    if (m.brake > 0) m.brake -= DT;
    if (p.vehicle >= 0 && p.mode !== 'drive') abandon(sim, s.vehicles[p.vehicle] ?? null, m);
    if (p.mode === 'drive' && p.vehicle < 0) p.mode = 'free';
    const now = driven(sim);
    for (const v of s.vehicles) {
      if (v === now) atTheWheel(sim, v, m);
      else parked(sim, v, m);
      if (v.kind === 'truck' && p.vehicle !== v.id) keepOut(sim, v);
    }
  },
  commands: {
    horn(sim) {
      const v = driven(sim);
      const m = mindOf(sim);
      if (!v || m.horn > 0 || (v.kind === 'truck' && v.battery <= 0)) return;
      m.horn = MOTOR.hornEvery;
      const bell = v.kind === 'bike';
      sim.bus.emit(Ev.Horn, v.x, v.y, bell ? 1 : 0);
      makeNoise(sim, v.x, v.y, bell ? MOTOR.bell : NOISE.horn, From.Lure);
    },
    leave(sim) {
      if (driven(sim)) mindOf(sim).leaving = true;
    },
  },
  deeds: VEHICLE_DEEDS,
};
