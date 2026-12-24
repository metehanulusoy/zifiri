import { dcos, dsin, TAU } from '../../core/dmath.ts';
import { AID, HELICOPTER } from '../../data/happenings.ts';
import { TILE } from '../../world/grid.ts';
import { makeStack } from '../bag.ts';
import { Ev } from '../bus.ts';
import { hiddenSpot } from '../director.ts';
import { handOver } from '../economy/drops.ts';
import { withinReach } from '../interact.ts';
import { From, makeNoise } from '../noise.ts';
import { say } from '../say.ts';
import type { Deed, Sim } from '../sim.ts';
import { countAlive, spawnGroup } from '../spawn.ts';
import { ZFlag, ZState } from '../state.ts';
import { DT } from '../time.ts';
import type { Kind } from './kinds.ts';
import { acting, dice, Stage, ticks, type Entry } from './plan.ts';
import { dangerOf, near, newcomers, openPlace, pickSpot, regionName, sendGroup } from './place.ts';

/** Seconds the machine needs to fly past, half of it before and half after the point. */
export const FLIGHT = 9;

/** Direction of the flight, kept in n so that a loaded game draws the same line. */
export const flightAngle = (e: Entry): number => (e.n / 16) * TAU;

function march(sim: Sim, i: number, x: number, y: number): void {
  const { zombies: z } = sim.s;
  z.state[i] = ZState.Wander;
  z.flags[i] = (z.flags[i] & ~(ZFlag.Lying | ZFlag.Lured)) | ZFlag.Migrating;
  z.tx[i] = x + sim.rng.ai.range(-70, 70);
  z.ty[i] = y + sim.rng.ai.range(-70, 70);
  z.t[i] = 0;
}

/** Those who live close by get up and follow the sound. */
function stirNear(sim: Sim, x: number, y: number): number {
  const { zombies: z } = sim.s;
  let n = 0;
  for (let i = 0; i < z.n && n < HELICOPTER.near; i++) {
    if (z.alive[i] === 0 || (z.state[i] !== ZState.Sleep && z.state[i] !== ZState.Wander)) continue;
    if ((z.flags[i] & (ZFlag.Wave | ZFlag.Old | ZFlag.Migrating)) !== 0) continue;
    if (!near({ x, y }, z.x[i], z.y[i], HELICOPTER.nearRange)) continue;
    march(sim, i, x, y);
    n++;
  }
  return n;
}

/** Groups from the regions further away. They are missing there afterwards, which is the good side of it. */
function callFar(sim: Sim, x: number, y: number, most: number): number {
  const { s, world } = sim;
  const away = world.areas
    .filter(a => {
      const r = s.regions[a.id];
      return r !== undefined && !r.live && r.asleep + r.awake > 0;
    })
    .map(a => ({ id: a.id, d: (a.x + a.w / 2 - x / TILE) ** 2 + (a.y + a.l / 2 - y / TILE) ** 2 }))
    .sort((a, b) => a.d - b.d);
  let n = 0;
  for (const { id } of away.slice(0, HELICOPTER.groups)) {
    const at = hiddenSpot(sim, x, y, HELICOPTER.from[0], HELICOPTER.from[1]);
    if (!at) continue;
    const r = s.regions[id];
    const want = Math.min(Math.floor(most / HELICOPTER.groups), r.asleep + r.awake, s.cap - countAlive(sim));
    if (want <= 0) continue;
    const came = newcomers(
      sim,
      () => spawnGroup(sim, at.x, at.y, 'walker', want, 0, ZState.Wander, id),
      i => march(sim, i, x, y),
    );
    const awake = Math.min(came, r.awake);
    r.awake -= awake;
    r.asleep -= came - awake;
    n += came;
  }
  return n;
}

export const helicopter: Kind = {
  warn(sim, e) {
    const { player: p } = sim.s;
    e.n = Math.floor(dice(sim.s, 'helicopter', 1) * 16);
    e.x = p.x;
    e.y = p.y;
    say(sim, 'event.helicopter.warn');
    const a = flightAngle(e);
    sim.bus.emit(Ev.Helicopter, p.x - dcos(a) * 900, p.y - dsin(a) * 900, 0);
    return true;
  },
  begin(sim, e) {
    sim.bus.emit(Ev.Helicopter, e.x, e.y, 1);
    const n = stirNear(sim, e.x, e.y);
    callFar(sim, e.x, e.y, HELICOPTER.walkers - n);
  },
  step(sim, e) {
    const { t, player: p } = sim.s;
    if (e.state === Stage.Told) {
      // It heads for the player until it comes into view; from then on it flies straight on.
      if (t >= e.at - ticks(FLIGHT / 2)) return;
      e.x = p.x;
      e.y = p.y;
    } else if (t >= e.at + ticks(FLIGHT / 2)) {
      e.state = Stage.Over;
      say(sim, 'event.helicopter.over');
    }
  },
};

/** Height of the box above the ground while it hangs on its parachute, 0 once it has landed. */
export function boxHeight(sim: Sim, e: Entry): number {
  const left = (e.at - sim.s.t) * DT;
  return e.state !== Stage.Told || left <= 0 ? 0 : left * 13;
}

/** Bit in n: the box has been emptied. */
const EMPTY = 1;
export const isEmpty = (e: Entry): boolean => (e.n & EMPTY) !== 0;

export const aid: Kind = {
  place(sim, e) {
    const { s, world } = sim;
    const { base } = s;
    const salt = s.day * 8 + 1;
    // Never at the door, and in the first days not in the worst corners either.
    const fits = (x: number, y: number): boolean =>
      !near(base, x, y, 520) && dangerOf(world, x, y) <= (s.day < 6 ? 2 : 4);
    const at =
      pickSpot(sim, 'aid', salt, q => fits(q.x, q.y)) ?? openPlace(sim, base.x, base.y, 540, 1300, salt, fits);
    if (!at) return false;
    e.x = at.x;
    e.y = at.y;
    return true;
  },
  warn(sim, e) {
    say(sim, 'event.aid.warn', { region: regionName(sim, e.x, e.y) });
    return true;
  },
  begin(sim, e) {
    const { s } = sim;
    s.patches.push({ kind: 'smoke', x: e.x, y: e.y, radius: AID.smokeRadius, t: AID.smoke, total: AID.smoke });
    makeNoise(sim, e.x, e.y, AID.lure, From.Lure);
    sendGroup(sim, e, AID.from, AID.group);
    say(sim, 'event.aid.land');
  },
};

export const aidDeed: Deed = {
  kind: 'aid',
  find(sim, _x, _y, reach) {
    const e = acting(sim.s, 'aid');
    if (!e || isEmpty(e) || !withinReach(sim, e.x, e.y, reach)) return null;
    return { kind: 'aid', id: 0, x: e.x, y: e.y, label: 'event.do.aid', arg: '', hold: AID.hold, rank: 0 };
  },
  done(sim) {
    const e = acting(sim.s, 'aid');
    if (!e || isEmpty(e)) return;
    e.n |= EMPTY;
    e.state = Stage.Over;
    for (const [id, n] of AID.goods) handOver(sim, makeStack(id, n));
    say(sim, 'event.aid.done');
  },
};
