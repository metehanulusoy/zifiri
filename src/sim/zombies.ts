import { angleDiff } from '../core/dmath.ts';
import { NOISE } from '../data/player.ts';
import { BUILD, STRUCTURES } from '../data/structures.ts';
import { GAIT, LIGHT_RULE, SENSES, SPECIAL, ZOMBIE_KINDS } from '../data/zombies.ts';
import { MAP, TILE } from '../world/grid.ts';
import { Ev, HitKind } from './bus.ts';
import { weather } from './fitness.ts';
import { tileStructure } from './gridmap.ts';
import { blast } from './hurt.ts';
import { From, makeNoise } from './noise.ts';
import { openLine } from './reach.ts';
import { LANDED } from './shots.ts';
import type { Sim, System } from './sim.ts';
import { OFFSCREEN } from './spawn.ts';
import { MAX_ZOMBIES, ZFlag, ZState } from './state.ts';
import { DT } from './time.ts';
import { crowd } from './zombie/crowd.ts';
import { defOf, engage, preyOf, swingArm } from './zombie/fight.ts';
import { gather, hunt, pickUpTrail } from './zombie/horde.ts';
import { honk, strikeSource } from './zombie/racket.ts';
import { exposure, feelLight, search, sleeper, watch } from './zombie/senses.ts';
import { breakRoar, trick } from './zombie/special.ts';
import { countClaims, follow, roam, stride, walker } from './zombie/steer.ts';

/** They look, feel the light and choose their way ten times a second, each at its own tick. */
const BEAT = 6;
const BEAT_T = BEAT * DT;
const SHADE = ZOMBIE_KINDS.indexOf('shade');
const SHEPHERD = ZOMBIE_KINDS.indexOf('shepherd');
const BOOMER = ZOMBIE_KINDS.indexOf('boomer');
/** Whoever has so short a way left, in tenths of a tile, stands at the bed. */
const AT_BED = 15;

const pace = new Float32Array(MAX_ZOMBIES);

function speedOf(sim: Sim, i: number, air: number): number {
  const { zombies: z, custom } = sim.s;
  const f = z.flags[i];
  const kind = z.kind[i];
  let v = defOf(sim, i).speed * custom.speed * air;
  v *= 1 - GAIT.variance + (z.look[i] / 255) * 2 * GAIT.variance;
  if ((f & ZFlag.Day) !== 0) v *= LIGHT_RULE.daySpeed;
  else if ((f & ZFlag.Bright) !== 0)
    v *=
      kind === SHADE
        ? LIGHT_RULE.shadeBrightSpeed
        : kind === SHEPHERD
          ? LIGHT_RULE.shepherdBrightSpeed
          : LIGHT_RULE.brightSpeed;
  else if ((f & ZFlag.Dark) !== 0) v *= LIGHT_RULE.darkSpeed;
  if ((f & ZFlag.Shepherded) !== 0) v *= SPECIAL.auraSpeed;
  if ((f & ZFlag.Climbing) !== 0) v *= GAIT.climb;
  const tile = Math.floor(z.y[i] / TILE) * MAP + Math.floor(z.x[i] / TILE);
  if (sim.grid.tile[tile] !== 0 && tileStructure(sim, tile)?.kind === 'barbed') v *= BUILD.barbedSlow;
  if (z.state[i] === ZState.Chase) return v;
  if ((f & (ZFlag.Wave | ZFlag.Migrating)) !== 0) return v * 0.92;
  return v * (z.state[i] === ZState.Investigate ? GAIT.search : GAIT.wander);
}

function chase(sim: Sim, i: number): void {
  const { zombies: z, player: p } = sim.s;
  if (z.lost[i] > SENSES.loseAfter) {
    search(sim, i, z.tx[i], z.ty[i]);
    return;
  }
  const q = preyOf(sim, i);
  const x = q ? q.x : p.x;
  const y = q ? q.y : p.y;
  if (z.lost[i] < 0.5 && openLine(sim, z.x[i], z.y[i], x, y, walker(z.kind[i]))) {
    z.goal[i] = 0;
    z.flags[i] &= ~ZFlag.Climbing;
    z.gx[i] = x;
    z.gy[i] = y;
    return;
  }
  if (!follow(sim, i, q ? sim.flow.base : sim.flow.player)) roam(sim, i, x, y);
}

function investigate(sim: Sim, i: number): void {
  const { zombies: z } = sim.s;
  const { ai } = sim.rng;
  z.t[i] += BEAT_T;
  const x = z.tx[i];
  const y = z.ty[i];
  const d2 = (z.x[i] - x) ** 2 + (z.y[i] - y) ** 2;
  if ((d2 < 60 * 60 || z.t[i] >= GAIT.giveUp) && strikeSource(sim, i)) return;
  if (d2 < 20 * 20 && z.t[i] < GAIT.giveUp) z.t[i] = GAIT.giveUp;
  if (z.t[i] >= GAIT.giveUp) {
    // Here it was. It sniffs about and loses interest.
    if (z.t[i] > GAIT.giveUp + GAIT.searchTime) {
      z.state[i] = ZState.Wander;
      z.flags[i] &= ~ZFlag.Lured;
      z.cool[i] = 1;
    } else if (ai.chance(0.12)) roam(sim, i, z.x[i] + ai.range(-30, 30), z.y[i] + ai.range(-30, 30));
    return;
  }
  const { player, lure, trail } = sim.flow;
  if (player.leadsTo(x, y, 72) && follow(sim, i, player)) return;
  if (lure.leadsTo(x, y, 90) && follow(sim, i, lure)) return;
  if (trail.leadsTo(x, y, 90) && follow(sim, i, trail)) return;
  roam(sim, i, x, y);
}

/** With nobody in sight, those inside the base take it out on the furniture. `d` is their way to the bed. */
function ravage(sim: Sim, i: number, d: number): void {
  const { zombies: z, structures } = sim.s;
  let best = 0;
  let score = 90 * 90;
  for (const st of structures) {
    if (!st || STRUCTURES[st.kind].place === 'edge' || !STRUCTURES[st.kind].solid) continue;
    const d2 = (st.x * TILE + 8 - z.x[i]) ** 2 + (st.y * TILE + 8 - z.y[i]) ** 2;
    if (d2 >= score || !openLine(sim, z.x[i], z.y[i], st.x * TILE + 8, st.y * TILE + 8, walker(z.kind[i]), 1)) {
      // The thing itself ends the line, so the last tile may be closed; near ones count anyway.
      if (d2 > 26 * 26) continue;
    }
    score = d2;
    best = st.id + 1;
  }
  if (best === 0) {
    if (d > AT_BED && follow(sim, i, sim.flow.base)) return;
    if (!pickUpTrail(sim, i)) stroll(sim, i);
    return;
  }
  const st = structures[best - 1]!;
  z.goal[i] = -best;
  z.gx[i] = st.x * TILE + 8;
  z.gy[i] = st.y * TILE + 8;
}

function stroll(sim: Sim, i: number): void {
  const { zombies: z } = sim.s;
  const { ai } = sim.rng;
  if (z.cool[i] > 0) return;
  const d2 = (z.tx[i] - z.x[i]) ** 2 + (z.ty[i] - z.y[i]) ** 2;
  z.t[i] += BEAT_T;
  if (d2 > 10 * 10 && z.t[i] < 9) {
    roam(sim, i, z.tx[i], z.ty[i]);
    return;
  }
  z.t[i] = 0;
  z.cool[i] = ai.range(1.5, 7);
  z.tx[i] = z.x[i] + ai.range(-70, 70);
  z.ty[i] = z.y[i] + ai.range(-70, 70);
}

/** The way home of the horde ends here: whoever is not being watched lies down or nods off on his feet. */
function nod(sim: Sim, i: number): void {
  const { zombies: z, player: p } = sim.s;
  z.t[i] = 0;
  z.flags[i] &= ~ZFlag.Migrating;
  if ((z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 < OFFSCREEN * OFFSCREEN) return;
  z.state[i] = ZState.Sleep;
  z.special[i] = 0;
  if (sim.rng.ai.chance(0.4)) z.flags[i] |= ZFlag.Lying;
}

function wander(sim: Sim, i: number): void {
  const { zombies: z, base } = sim.s;
  const f = z.flags[i];
  if ((f & ZFlag.Gathering) !== 0) gather(sim, i);
  else if ((f & ZFlag.Hunter) !== 0) {
    if (hunt(sim, i)) stroll(sim, i);
  } else if ((f & ZFlag.Wave) !== 0) {
    // Without a bed this is nobody's home any more, and not worth the way.
    if (base.bed < 0 && pickUpTrail(sim, i)) return;
    const d = sim.flow.base.at(Math.floor(z.x[i] / TILE), Math.floor(z.y[i] / TILE));
    if (d < 40) ravage(sim, i, d);
    else if (!follow(sim, i, sim.flow.base)) roam(sim, i, base.x, base.y);
  } else if ((f & ZFlag.Migrating) !== 0) {
    const there = (z.tx[i] - z.x[i]) ** 2 + (z.ty[i] - z.y[i]) ** 2 < 60 * 60;
    // Below zero it counts the seconds of the way home, see waves.ts; all others walk until they are there.
    const home = z.t[i] < 0;
    if (home) z.t[i] = Math.min(0, z.t[i] + BEAT_T);
    if (home && (there || z.t[i] === 0)) nod(sim, i);
    else if (there) z.flags[i] &= ~ZFlag.Migrating;
    else roam(sim, i, z.tx[i], z.ty[i]);
  } else stroll(sim, i);
}

function decide(sim: Sim, i: number, range: number): void {
  const { zombies: z } = sim.s;
  feelLight(sim, i);
  if (z.state[i] === ZState.Sleep) {
    sleeper(sim, i, BEAT_T);
    return;
  }
  watch(sim, i, range, BEAT_T);
  if (sim.rng.ai.chance(0.012)) sim.bus.emit(Ev.Groan, z.x[i], z.y[i], i, z.kind[i]);
  if (z.state[i] === ZState.Attack || z.state[i] === ZState.Stun) return;
  if ((z.flags[i] & (ZFlag.Preparing | ZFlag.Charging)) !== 0) return;
  if (z.stuck[i] >= 100) {
    // Taking a step aside.
    z.stuck[i] = z.stuck[i] < 112 ? 0 : z.stuck[i] - 12;
    return;
  }
  if (z.stuck[i] > 45) {
    z.stuck[i] = 160;
    z.goal[i] = 0;
    roam(sim, i, z.x[i] + sim.rng.ai.range(-40, 40), z.y[i] + sim.rng.ai.range(-40, 40));
    return;
  }
  if (z.state[i] === ZState.Chase) chase(sim, i);
  else if (z.state[i] === ZState.Investigate) investigate(sim, i);
  else wander(sim, i);
}

/** Who is near the shepherd walks faster. */
function aura(sim: Sim): void {
  const { zombies: z, story } = sim.s;
  if (sim.s.tick % 12 !== 0) return;
  let boss = -1;
  for (let i = 0; i < z.n; i++) {
    z.flags[i] &= ~ZFlag.Shepherded;
    if (z.alive[i] === 1 && z.kind[i] === SHEPHERD) boss = i;
  }
  if (boss < 0 || story.flags.antidote) return;
  for (let i = 0; i < z.n; i++) {
    const d2 = (z.x[i] - z.x[boss]) ** 2 + (z.y[i] - z.y[boss]) ** 2;
    if (i !== boss && d2 < SPECIAL.auraRadius * SPECIAL.auraRadius) z.flags[i] |= ZFlag.Shepherded;
  }
}

function afterBlow(sim: Sim, i: number): void {
  const { zombies: z } = sim.s;
  z.t[i] = 0;
  // Whoever was called to a place goes on when the door on the way is down.
  const called = (z.flags[i] & ZFlag.Lured) !== 0;
  // Before the next blow he listens whether the thing is still at it.
  if (called && z.goal[i] < 0) z.goal[i] = 0;
  z.state[i] = z.lost[i] < SENSES.loseAfter ? ZState.Chase : called ? ZState.Investigate : ZState.Wander;
}

export const zombies: System = {
  name: 'zombies',
  step(sim) {
    const { s } = sim;
    const { zombies: z } = s;
    while (z.n > 0 && z.alive[z.n - 1] === 0) z.n--;
    if (z.n === 0) return;
    countClaims(sim);
    aura(sim);
    const range = exposure(sim);
    const air = weather(s, 'zombies');
    for (let i = 0; i < z.n; i++) {
      pace[i] = 0;
      if (z.alive[i] === 0) continue;
      if (z.flash[i] > 0) z.flash[i] -= DT;
      if (z.push[i] > 0) z.push[i] -= DT;
      if (z.cool[i] > 0) z.cool[i] -= DT;
      if ((s.tick + i) % BEAT === 0) decide(sim, i, range);
      const state = z.state[i];
      if (state === ZState.Sleep) {
        z.gx[i] = z.x[i];
        z.gy[i] = z.y[i];
      } else if (state === ZState.Stun) {
        if (z.cool[i] <= 0) afterBlow(sim, i);
      } else if (state === ZState.Attack) {
        if (swingArm(sim, i)) afterBlow(sim, i);
      } else if ((state === ZState.Chase || z.kind[i] === SHEPHERD) && trick(sim, i)) {
        // The Shepherd roars wherever he is hurt, at the wall as well and with nobody in sight.
        if ((z.flags[i] & ZFlag.Charging) !== 0) continue;
      } else if (!engage(sim, i)) pace[i] = speedOf(sim, i, air);
      // On the way towards a wall that is already being worked on there is nothing left to walk.
      if (pace[i] > 0 && (z.gx[i] - z.x[i]) ** 2 + (z.gy[i] - z.y[i]) ** 2 < 2) pace[i] = 0;
      stride(sim, i, pace[i]);
    }
    crowd(sim, pace);
  },
  on: {
    [Ev.Killed](sim, e) {
      const { bus } = sim;
      if (bus.b(e) !== BOOMER) return;
      const x = bus.x(e);
      const y = bus.y(e);
      sim.bus.emit(Ev.Explosion, x, y, SPECIAL.boomRadius, 1);
      blast(sim, x, y, SPECIAL.boomRadius, 60, SPECIAL.boomZombie, 150, HitKind.Blast);
      makeNoise(sim, x, y, NOISE.boom, From.World);
    },
    [Ev.Explosion](sim, e) {
      const { bus } = sim;
      if (bus.b(e) !== 1) breakRoar(sim, bus.x(e), bus.y(e));
    },
    [Ev.Landed](sim, e) {
      if (sim.bus.a(e) === LANDED.flare) breakRoar(sim, sim.bus.x(e), sim.bus.y(e));
    },
    [Ev.Horn](sim, e) {
      honk(sim, sim.bus.x(e), sim.bus.y(e));
    },
  },
};

/** For the picture: is it looking towards this point? Eyes only shine when they face the watcher. */
export function looksAt(angle: number, dx: number): boolean {
  return Math.abs(angleDiff(angle, dx)) < 1.6;
}
