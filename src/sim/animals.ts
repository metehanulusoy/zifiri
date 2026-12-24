import { datan2, turnTo } from '../core/dmath.ts';
import { hash2 } from '../core/rng.ts';
import { ANIMALS, CAT, HERDS } from '../data/nature.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../data/zombies.ts';
import { sees } from '../world/cast.ts';
import { comeBack, isBird, startle, stepBird, strangers } from './animals/birds.ts';
import { flee, stepGround } from './animals/ground.ts';
import { inRange, isGame, shotAt, stepHunt } from './animals/hunt.ts';
import { newDay, onWing, poolOf, populate, type Animal, type Pool } from './animals/pool.ts';
import { Ev } from './bus.ts';
import { watchWork } from './nature/hand.ts';
import { strikes } from './reach.ts';
import { say, tally } from './say.ts';
import type { Deed, Sim, System } from './sim.ts';
import { ZState } from './state.ts';
import { DT } from './time.ts';

export type { Animal, Stance } from './animals/pool.ts';

/** Every animal that can be seen now. The list changes from tick to tick: read it, do not keep it. */
export function animalsOf(sim: Sim): readonly Animal[] {
  return poolOf(sim).list;
}

/** Runs or flies from a point; on the run it only looks for a better way. */
function scare(sim: Sim, pool: Pool, a: Animal, x: number, y: number): void {
  if (a.stance === 'dead') return;
  if (isBird(a)) {
    startle(sim, pool, a, x, y);
    return;
  }
  if (a.fear > 0) a.fear = Math.max(a.fear, 0.9);
  flee(sim, pool, a, x, y);
}

/** Looks for people first, then for the dead. */
function lookAround(sim: Sim, pool: Pool, a: Animal): void {
  const def = ANIMALS[a.kind];
  const { player: p, zombies: z } = sim.s;
  if (p.mode !== 'dead') {
    const car = p.vehicle >= 0;
    const r = def.sight * (car ? HERDS.fearOfCars : p.crouch ? def.crouch : 1);
    const d2 = (p.x - a.x) ** 2 + (p.y - a.y) ** 2;
    // A cat only minds people who run.
    const calm = a.kind === 'cat' && !car && !p.running;
    if (!calm && d2 < (r * HERDS.watch) ** 2 && sees(sim.world, a.x, a.y, p.x, p.y)) {
      if (d2 < r * r) {
        scare(sim, pool, a, p.x, p.y);
        return;
      }
      // Too far to run, near enough to stop chewing: a warning for whoever hunts.
      if (isGame(a) && a.fear <= 0) {
        a.stance = 'stand';
        a.z = 0;
        a.rest = Math.max(a.rest, 0.7);
        a.angle = turnTo(a.angle, datan2(p.y - a.y, p.x - a.x), HERDS.turn * DT * HERDS.look);
      }
    }
  }
  if (isBird(a)) return;
  const near = def.sight * HERDS.fearOfZombies;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.state[i] === ZState.Sleep) continue;
    const dx = z.x[i] - a.x;
    const dy = z.y[i] - a.y;
    const r = near + ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].radius;
    if (dx * dx + dy * dy > r * r) continue;
    scare(sim, pool, a, z.x[i], z.y[i]);
    return;
  }
}

/** Stroking a cat: the only thing out here that asks for nothing. */
const pet: Deed = {
  kind: 'pet',
  find(sim, x, y, reach) {
    let best: Animal | null = null;
    let least = reach * reach;
    for (const a of poolOf(sim).list) {
      const d2 = (a.x - x) ** 2 + (a.y - y) ** 2;
      if (a.kind !== 'cat' || a.fear > 0 || d2 >= least || !strikes(sim, x, y, a.x, a.y)) continue;
      least = d2;
      best = a;
    }
    if (!best) return null;
    return { kind: 'pet', id: best.id, x: best.x, y: best.y, label: 'act.pet', arg: '', hold: CAT.pet, rank: 5.5 };
  },
  during(sim, id) {
    const cat = poolOf(sim).list.find(a => a.id === id);
    if (!cat || cat.fear > 0) return false;
    const { player: p } = sim.s;
    watchWork(sim, cat.x, cat.y);
    cat.rest = Math.max(cat.rest, 1.5);
    cat.stance = 'sit';
    cat.angle = turnTo(cat.angle, datan2(p.y - cat.y, p.x - cat.x), HERDS.turn * DT);
    return true;
  },
  done(sim, id) {
    const { s } = sim;
    s.player.dark = 0;
    say(sim, `say.cat${hash2(id, tally(sim, 'cats'), s.seed) % CAT.lines}`);
  },
};

function start(sim: Sim): void {
  const pool = poolOf(sim);
  pool.list = populate(sim);
  pool.away = [];
  pool.seed = sim.s.seed + sim.s.day * 7919;
  pool.swing = 1;
}

/** Life that wants nothing from the player. It is not saved: seed and day bring it back. */
export const animals: System = {
  name: 'animals',
  init: start,
  step(sim) {
    const pool = poolOf(sim);
    const { player: p, tick } = sim.s;
    stepHunt(sim, pool);
    comeBack(sim, pool);
    // Birds that take off or vanish change the list, so it is walked from the end.
    for (let i = pool.list.length - 1; i >= 0; i--) {
      const a = pool.list[i];
      a.px = a.x;
      a.py = a.y;
      if (!onWing(a) && (a.x - p.x) ** 2 + (a.y - p.y) ** 2 > HERDS.live ** 2) continue;
      if (a.stance === 'dead') {
        a.rest -= DT;
        if (a.rest <= 0) pool.list.splice(i, 1);
        continue;
      }
      if ((tick + a.id) % HERDS.look === 0 && !onWing(a)) lookAround(sim, pool, a);
      if (!isBird(a)) stepGround(sim, pool, a);
      else if (!stepBird(sim, pool, a)) {
        pool.list.splice(i, 1);
        if (a.herd >= 0) pool.away.push(a);
      }
    }
  },
  on: {
    [Ev.Phase](sim, e) {
      if (sim.bus.a(e) === 0) newDay(sim);
    },
    [Ev.Noise](sim, e) {
      const { bus } = sim;
      const pool = poolOf(sim);
      const x = bus.x(e);
      const y = bus.y(e);
      const loud = bus.a(e);
      const r = loud * HERDS.ears;
      for (const a of pool.list) {
        if (onWing(a) || (a.x - x) ** 2 + (a.y - y) ** 2 > r * r) continue;
        if (a.kind !== 'cat' || loud > HERDS.catNerves) scare(sim, pool, a, x, y);
      }
    },
    [Ev.Tracer](sim, e) {
      shotAt(sim, poolOf(sim), e);
    },
    [Ev.Explosion](sim, e) {
      inRange(sim, poolOf(sim), sim.bus.x(e), sim.bus.y(e), sim.bus.a(e));
    },
    [Ev.Birds](sim, e) {
      // Flocks announced without a number were startled by something else and need bodies.
      if (sim.bus.a(e) === 0) strangers(sim, poolOf(sim), sim.bus.x(e), sim.bus.y(e));
    },
  },
  deeds: [pet],
};
