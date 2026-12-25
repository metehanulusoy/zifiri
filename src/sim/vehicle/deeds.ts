import { clamp } from '../../core/dmath.ts';
import type { ItemId } from '../../data/items.ts';
import { DRIVING, MOTOR } from '../../data/nature.ts';
import { SKILLS } from '../../data/skills.ts';
import { TRUCK } from '../../data/vehicles.ts';
import { sees } from '../../world/cast.ts';
import { EDGE_BLOCKS } from '../../world/grid.ts';
import { countIn, hasSkill, owned, takeFrom, takeOwned } from '../bag.ts';
import { Ev } from '../bus.ts';
import { fitBonus } from '../fitness.ts';
import { watchHands } from '../nature/hand.ts';
import { say } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import type { Focus, GameState, Vehicle } from '../state.ts';
import { DT } from '../time.ts';
import { distanceTo, local, SHAPES, spot, world } from './body.ts';
import { isReady } from './engine.ts';
import { mindOf, type Work } from './mind.ts';
import { enter } from './seat.ts';

type Found = Focus & { rank: number };

/** Distance to the outline from which hands reach a vehicle. */
const NEAR = 13;

/** Not through a garage wall: the nearest point of the outline has to be in sight. */
function touches(sim: Sim, v: Vehicle, x: number, y: number): boolean {
  const { long, wide } = SHAPES[v.kind];
  local(v, x, y);
  world(v, clamp(spot.x, -long, long), clamp(spot.y, -wide, wide));
  return sees(sim.world, x, y, spot.x, spot.y, EDGE_BLOCKS);
}

/** The nearest vehicle at hand; `spot` then holds where the player stands, as the vehicle sees it. */
function atHand(sim: Sim, x: number, y: number): Vehicle | null {
  let best: Vehicle | null = null;
  let least = NEAR;
  for (const v of sim.s.vehicles) {
    const d = distanceTo(v, x, y);
    if (d >= least || Math.abs(v.speed) > DRIVING.getOut || !touches(sim, v, x, y)) continue;
    least = d;
    best = v;
  }
  if (best) local(best, x, y);
  return best;
}

function focus(v: Vehicle, kind: string, lx: number, ly: number, label: string, rank: number, hold = 0): Found {
  world(v, lx, ly);
  return { kind, id: v.id, x: spot.x, y: spot.y, label, arg: '', hold, rank };
}

/** Material lies in the bag, in the chests at home or in the truck itself. */
const have = (s: GameState, v: Vehicle, id: ItemId): number => owned(s, id) + countIn(v.store, id);
function use(s: GameState, v: Vehicle, id: ItemId): boolean {
  return takeOwned(s, id, 1) > 0 || takeFrom(v.store, id, 1) > 0;
}

const LABELS: Record<Work, string> = {
  battery: 'act.fitBattery',
  tyre: 'act.fitTyre',
  fuel: 'act.pourFuel',
  weld: 'act.weld',
};

/** What there is to do on the truck where the player stands: bonnet, filler cap, or any side for missing parts. */
function workAt(s: GameState, v: Vehicle, lx: number, ly: number): { work: Work; units: number } | null {
  if (!v.hasBattery && have(s, v, 'carBattery') > 0) return { work: 'battery', units: 1 };
  if (!v.hasTyre && have(s, v, 'tyre') > 0) return { work: 'tyre', units: 1 };
  const cans = Math.min(Math.floor(TRUCK.tank - v.fuel + 0.25), have(s, v, 'fuel'));
  const plates = Math.min(Math.ceil((TRUCK.hp - v.hp) / TRUCK.repairHp), have(s, v, 'metal'));
  const { long, wide } = SHAPES.truck;
  const front = lx > long * 0.45;
  const filler = lx < -long * 0.25 && lx > -long && Math.abs(ly) > wide;
  if (front && v.battery < TRUCK.battery / 4 && v.hasBattery && have(s, v, 'carBattery') > 0)
    return { work: 'battery', units: 1 };
  if (plates > 0 && (front || v.hp <= 0)) return { work: 'weld', units: plates };
  // Without battery and tyre it goes nowhere, and what is in its tank is lost for the generator.
  if (cans === 0 || !v.hasBattery || !v.hasTyre) return null;
  // As long as it cannot start for want of fuel it asks for some from every side, but only for what it takes to
  // start: the generator needs its share of the cans. Then its doors are doors again, and the cap fills the tank.
  if (isReady(s, v)) return filler ? { work: 'fuel', units: cans } : null;
  const thirst = Math.ceil(TRUCK.needsFuel - v.fuel);
  return thirst > 0 && lx > -long ? { work: 'fuel', units: Math.min(cans, thirst) } : null;
}

function secondsFor(s: GameState, work: Work): number {
  if (work === 'fuel') return MOTOR.pour;
  const hands = fitBonus(s) * (hasSkill(s, 'handyman') ? SKILLS.handyman.value : 1);
  return (work === 'weld' ? MOTOR.weld : work === 'tyre' ? MOTOR.fitTyre : MOTOR.fitBattery) / hands;
}

function finish(sim: Sim, v: Vehicle, work: Work): boolean {
  const { s } = sim;
  const before = isReady(s, v);
  switch (work) {
    case 'battery':
      if (!use(s, v, 'carBattery')) return false;
      v.hasBattery = true;
      v.battery = TRUCK.battery;
      break;
    case 'tyre':
      if (!use(s, v, 'tyre')) return false;
      v.hasTyre = true;
      break;
    case 'fuel':
      if (!use(s, v, 'fuel')) return false;
      v.fuel = Math.min(TRUCK.tank, v.fuel + 1);
      break;
    case 'weld':
      if (!use(s, v, 'metal')) return false;
      v.hp = Math.min(TRUCK.hp, v.hp + TRUCK.repairHp);
  }
  sim.bus.emit(Ev.Repairing, v.x, v.y);
  if (work === 'battery' || work === 'tyre') say(sim, work === 'tyre' ? 'say.tyreOn' : 'say.batteryIn');
  if (!before && isReady(s, v)) say(sim, 'say.truckReady');
  return true;
}

const refit: Deed = {
  kind: 'refit',
  find(sim, x, y) {
    const { s } = sim;
    const v = atHand(sim, x, y);
    if (!v || v.kind !== 'truck') return null;
    const { x: lx, y: ly } = spot;
    const job = workAt(s, v, lx, ly);
    if (!job) return null;
    const m = mindOf(sim);
    m.work = job.work;
    m.unit = secondsFor(s, job.work);
    const { long, wide } = SHAPES.truck;
    const px = clamp(lx, -long, long);
    const py = clamp(ly, -wide, wide);
    // How many plates or cans it takes stands in the words.
    return { ...focus(v, 'refit', px, py, LABELS[job.work], 1, m.unit * job.units), arg: `${job.units}` };
  },
  during(sim, id) {
    const v = sim.s.vehicles[id];
    const a = sim.s.player.action;
    const m = mindOf(sim);
    if (!v || !a || !m.work) return false;
    watchHands(sim);
    if (Math.floor(a.t / 0.4) !== Math.floor((a.t + DT) / 0.4)) sim.bus.emit(Ev.Repairing, v.x, v.y);
    // Cans and plates count one by one, so letting go early keeps what is done.
    const next = a.t + DT;
    if (next < a.total - DT / 2 && Math.floor(next / m.unit) > Math.floor(a.t / m.unit))
      return finish(sim, v, m.work);
    return true;
  },
  done(sim, id) {
    const v = sim.s.vehicles[id];
    const { work } = mindOf(sim);
    if (v && work && finish(sim, v, work) && work === 'weld')
      say(sim, 'say.welded', { n: Math.round((v.hp / TRUCK.hp) * 100) });
  },
};

const ride: Deed = {
  kind: 'vehicle',
  find(sim, x, y) {
    const v = atHand(sim, x, y);
    if (!v) return null;
    const side = spot.y < 0 ? -1 : 1;
    if (v.kind === 'bike') return focus(v, 'vehicle', 0, 0, 'act.ride', 2);
    const label = isReady(sim.s, v) ? 'act.drive' : 'act.truckLook';
    return focus(v, 'vehicle', SHAPES.truck.long * 0.2, side * SHAPES.truck.wide, label, 2);
  },
  done(sim, id) {
    const v = sim.s.vehicles[id];
    if (v) enter(sim, v, mindOf(sim));
  },
};

const trunk: Deed = {
  kind: 'trunk',
  find(sim, x, y) {
    const v = atHand(sim, x, y);
    if (!v) return null;
    const { long, wide } = SHAPES[v.kind];
    const { x: lx, y: ly } = spot;
    if (v.kind === 'bike')
      return lx < -long * 0.7 && Math.abs(ly) < 9 ? focus(v, 'trunk', -long, 0, 'act.basket', 1) : null;
    const bed = lx < -long * 0.25;
    if (!bed) return null;
    const behind = lx < -long;
    return focus(v, 'trunk', behind ? -long : -long * 0.6, behind ? 0 : ly < 0 ? -wide : wide, 'act.trunk', 1.5);
  },
  done(sim, id) {
    sim.s.player.box = { kind: 'vehicle', id };
  },
};

export const VEHICLE_DEEDS: Deed[] = [ride, refit, trunk];
