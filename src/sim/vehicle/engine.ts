import { clamp, dcos, dsin } from '../../core/dmath.ts';
import type { ItemId } from '../../data/items.ts';
import { CRASH, DRIVING, MOTOR } from '../../data/nature.ts';
import { HEAT } from '../../data/player.ts';
import { SKILLS } from '../../data/skills.ts';
import { TRUCK } from '../../data/vehicles.ts';
import { hasSkill } from '../bag.ts';
import { Ev } from '../bus.ts';
import { addHeat, From, makeNoise } from '../noise.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Vehicle } from '../state.ts';
import { daylight, DT } from '../time.ts';
import type { Mind } from './mind.ts';

/** Set once the truck has run for the first time; the first start needs more than a drop of fuel. */
export const RUNS = 'truckRuns';

/** What the truck still lacks before it drives, in the order it should be brought. */
export function missing(s: GameState, v: Vehicle): ItemId[] {
  if (v.kind !== 'truck') return [];
  const out: ItemId[] = [];
  if (!v.hasBattery) out.push('carBattery');
  if (!v.hasTyre) out.push('tyre');
  if (v.fuel <= 0 || (!s.story.flags[RUNS] && v.fuel < TRUCK.needsFuel)) out.push('fuel');
  return out;
}

export function isReady(s: GameState, v: Vehicle): boolean {
  return v.kind === 'bike' || (v.hp > 0 && missing(s, v).length === 0);
}

/** Tells the player what is wrong, in one line. */
export function complain(sim: Sim, v: Vehicle): void {
  if (v.hp <= 0) {
    say(sim, 'say.truckBroken');
    return;
  }
  const [a, b, c] = missing(sim.s, v);
  if (c) say(sim, 'say.truckNeeds3', { a: `@item.${a}`, b: `@item.${b}`, c: `@item.${c}` });
  else if (b) say(sim, 'say.truckNeeds2', { a: `@item.${a}`, b: `@item.${b}` });
  else if (a) say(sim, 'say.truckNeeds1', { a: `@item.${a}` });
}

/** Turns the key. Returns true when the engine runs. */
export function start(sim: Sim, v: Vehicle, m: Mind): boolean {
  const { s } = sim;
  if (!isReady(s, v)) {
    if (v.hasBattery) sim.bus.emit(Ev.Engine, v.x, v.y, 2);
    complain(sim, v);
    return false;
  }
  if (v.battery < MOTOR.start) {
    // The battery comes back by itself with the lights off, so nobody is stranded for good.
    v.lights = false;
    sim.bus.emit(Ev.Engine, v.x, v.y, 2);
    say(sim, 'say.truckFlat');
    return false;
  }
  if (!s.story.flags[RUNS]) {
    s.story.flags[RUNS] = 1;
    say(sim, 'say.truckRuns');
  }
  v.engine = true;
  m.hum = 0;
  m.warnedFuel = m.warnedBattery = false;
  if (!v.lights && daylight(s) < MOTOR.autoLights) v.lights = true;
  sim.bus.emit(Ev.Engine, v.x, v.y, 1);
  return true;
}

export function stop(sim: Sim, v: Vehicle): void {
  if (!v.engine) return;
  v.engine = false;
  sim.bus.emit(Ev.Engine, v.x, v.y, 0);
}

/** Fuel, noise and heat of the running engine. `load` is what the driver asks of it. */
export function hum(sim: Sim, v: Vehicle, m: Mind, load: number): void {
  const { s } = sim;
  if (!v.engine) return;
  const busy = load > 0 || Math.abs(v.speed) > 12;
  v.fuel = Math.max(0, v.fuel - (DT / TRUCK.fuelEvery) * (busy ? 1 : DRIVING.idleFuel));
  v.battery = Math.min(TRUCK.battery, v.battery + MOTOR.charge * DT);
  addHeat(sim, v.x, v.y, HEAT.engine * DT);
  m.hum -= DT;
  if (m.hum <= 0) {
    m.hum += DRIVING.noiseEvery;
    const quiet = hasSkill(s, 'muffler') ? SKILLS.muffler.value : 1;
    makeNoise(sim, v.x, v.y, TRUCK.noise * quiet * (busy ? 1 : DRIVING.idleNoise), From.Engine);
  }
  if (v.fuel <= 0) {
    stop(sim, v);
    say(sim, 'say.truckEmpty');
  } else if (v.fuel < MOTOR.lowFuel && !m.warnedFuel) {
    m.warnedFuel = true;
    say(sim, 'say.truckLow');
  }
}

/** Headlights live from the battery while the engine is off. */
export function battery(sim: Sim, v: Vehicle, m: Mind): void {
  if (v.kind !== 'truck' || !v.hasBattery || v.engine) return;
  if (!v.lights) {
    const rest = MOTOR.start * 2;
    if (v.battery < rest) v.battery = Math.min(rest, v.battery + MOTOR.recover * DT);
    return;
  }
  v.battery = Math.max(0, v.battery - DT);
  if (v.battery <= 0) {
    v.lights = false;
    sim.bus.emit(Ev.LightSwitch, v.x, v.y, 0);
    say(sim, 'say.truckDark');
  } else if (v.battery < MOTOR.lowBattery && !m.warnedBattery) {
    m.warnedBattery = true;
    say(sim, 'say.truckDim');
  }
}

/** Notices when the last hit point is gone: the engine dies in a cloud of smoke. */
export function condition(sim: Sim, v: Vehicle): void {
  if (v.kind !== 'truck') return;
  const { flags } = sim.s.story;
  const key = `wreck${v.id}`;
  if (v.hp > 0) {
    if (flags[key]) flags[key] = 0;
    return;
  }
  if (flags[key]) return;
  flags[key] = 1;
  stop(sim, v);
  const nose = TRUCK.length * 0.35;
  const x = v.x + dcos(v.angle) * nose;
  const y = v.y + dsin(v.angle) * nose;
  sim.s.patches.push({ kind: 'smoke', x, y, radius: 12, t: CRASH.smoke, total: CRASH.smoke });
  sim.bus.emit(Ev.Crash, x, y, 1, v.angle);
  say(sim, 'say.truckDied');
}

/** Share of the tank that is full, for the display. */
export function tank(v: Vehicle): number {
  return clamp(v.fuel / TRUCK.tank, 0, 1);
}
