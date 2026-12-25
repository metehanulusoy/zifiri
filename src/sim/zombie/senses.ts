import { dcos, dsin } from '../../core/dmath.ts';
import { LIGHT_RULE, SENSES, SPECIAL } from '../../data/zombies.ts';
import { sees } from '../../world/cast.ts';
import { Ev } from '../bus.ts';
import { weather } from '../fitness.ts';
import { inDaylight, lightAt } from '../light.ts';
import type { Sim } from '../sim.ts';
import { ZFlag, ZState, type Person, type Player } from '../state.ts';

const LIGHT = ZFlag.Bright | ZFlag.Dark | ZFlag.Day;

/** A flame or a beam in his hand. The lamp that is turned down does not count. */
export const carriesLight = (p: Player): boolean =>
  p.torch > 0 || (p.light.on && !p.light.dim && p.light.charge > 0);

/** How far the player can be made out right now, before the watcher's own handicaps. */
export function exposure(sim: Sim): number {
  const { player: p } = sim.s;
  if (p.mode === 'dead') return 0;
  const air = weather(sim.s, 'sight');
  if (p.vehicle >= 0) return SENSES.car * air;
  if (inDaylight(sim, p.x, p.y)) return SENSES.sight * (p.crouch ? SENSES.crouch : 1) * air;
  const light = lightAt(sim, p.x, p.y);
  if (carriesLight(p) || light > LIGHT_RULE.bright) return SENSES.sightLit * air;
  if (p.crouch) return (light < LIGHT_RULE.dark ? SENSES.sightHidden : SENSES.sight * SENSES.crouch) * air;
  return SENSES.sight * air;
}

/** Light under the feet decides speed and how much a blow hurts. */
export function feelLight(sim: Sim, i: number): void {
  const { zombies: z } = sim.s;
  const x = z.x[i];
  const y = z.y[i];
  let f = z.flags[i] & ~LIGHT;
  if (inDaylight(sim, x, y)) f |= ZFlag.Day;
  else {
    const v = lightAt(sim, x, y);
    if (v > LIGHT_RULE.bright) f |= ZFlag.Bright;
    else if (v < LIGHT_RULE.dark) f |= ZFlag.Dark;
  }
  z.flags[i] = f;
}

/** A beam in the face: first a stir, then it gets up and comes looking. `dt` is the time since the last call. */
export function sleeper(sim: Sim, i: number, dt: number): void {
  const { zombies: z, player: p } = sim.s;
  if ((z.flags[i] & ZFlag.Bright) === 0) {
    z.special[i] = Math.max(0, z.special[i] - dt);
    return;
  }
  const before = z.special[i];
  z.special[i] += dt;
  if (before < SPECIAL.beamStir && z.special[i] >= SPECIAL.beamStir)
    sim.bus.emit(Ev.Noticed, z.x[i], z.y[i], i, z.kind[i], 0);
  if (z.special[i] < SPECIAL.beamWake) return;
  z.special[i] = 0;
  z.flags[i] &= ~ZFlag.Lying;
  search(sim, i, p.x, p.y);
}

/** Sends one to a point to have a look. */
export function search(sim: Sim, i: number, x: number, y: number): void {
  const { zombies: z } = sim.s;
  z.state[i] = ZState.Investigate;
  z.tx[i] = x;
  z.ty[i] = y;
  z.t[i] = 0;
  z.goal[i] = 0;
}

function spots(sim: Sim, i: number, x: number, y: number, range: number): boolean {
  const { zombies: z } = sim.s;
  const dx = x - z.x[i];
  const dy = y - z.y[i];
  const d2 = dx * dx + dy * dy;
  if (d2 > range * range) return false;
  if (d2 > SENSES.touch * SENSES.touch) {
    const a = z.angle[i];
    // Whoever already hunts turns his head; only the unsuspecting have a blind side.
    const cone = z.state[i] === ZState.Chase ? -0.2 : SENSES.fovCos;
    if (dx * dcos(a) + dy * dsin(a) < cone * Math.sqrt(d2)) return false;
  }
  return sees(sim.world, z.x[i], z.y[i], x, y);
}

function nearest(sim: Sim, i: number): Person | null {
  const { zombies: z, people } = sim.s;
  let best: Person | null = null;
  let score: number = SENSES.people * SENSES.people;
  for (const q of people) {
    if (q.state !== 'base' && q.state !== 'follow') continue;
    const d2 = (q.x - z.x[i]) * (q.x - z.x[i]) + (q.y - z.y[i]) * (q.y - z.y[i]);
    if (d2 >= score || !spots(sim, i, q.x, q.y, SENSES.people)) continue;
    score = d2;
    best = q;
  }
  return best;
}

/** One that has just seen the player makes the others around it look that way. */
function stir(sim: Sim, from: number): void {
  const { zombies: z, player: p } = sim.s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || i === from) continue;
    if (z.state[i] !== ZState.Wander && z.state[i] !== ZState.Investigate) continue;
    const dx = z.x[i] - z.x[from];
    const dy = z.y[i] - z.y[from];
    if (dx * dx + dy * dy < SENSES.stir * SENSES.stir) search(sim, i, p.x, p.y);
  }
}

/**
 * Looks for the player and his people. `range` comes from exposure(), `dt` is the time since the last look.
 * In the middle of a blow or dazed it only remembers whom it sees and goes for him afterwards.
 */
export function watch(sim: Sim, i: number, range: number, dt: number): void {
  const { zombies: z, player: p } = sim.s;
  const busy = z.state[i] === ZState.Attack || z.state[i] === ZState.Stun;
  const day = (z.flags[i] & ZFlag.Day) !== 0;
  const seen = range > 0 && spots(sim, i, p.x, p.y, range * (day ? LIGHT_RULE.daySight : 1));
  const other = nearest(sim, i);
  if (other) {
    const dp = (p.x - z.x[i]) * (p.x - z.x[i]) + (p.y - z.y[i]) * (p.y - z.y[i]);
    const dq = (other.x - z.x[i]) * (other.x - z.x[i]) + (other.y - z.y[i]) * (other.y - z.y[i]);
    if (!seen || dq < dp * 0.7) {
      z.prey[i] = other.id + 1;
      z.lost[i] = 0;
      if (!busy) z.state[i] = ZState.Chase;
      return;
    }
  }
  if (!seen) {
    z.lost[i] += dt;
    if (z.prey[i] > 0) z.prey[i] = 0;
    return;
  }
  const fresh = !busy && z.state[i] !== ZState.Chase;
  z.prey[i] = 0;
  z.lost[i] = 0;
  z.tx[i] = p.x;
  z.ty[i] = p.y;
  if (!fresh) return;
  z.state[i] = ZState.Chase;
  z.t[i] = 0;
  z.flags[i] &= ~(ZFlag.Lured | ZFlag.Gathering);
  sim.bus.emit(Ev.Noticed, z.x[i], z.y[i], i, z.kind[i], 1);
  stir(sim, i);
}
