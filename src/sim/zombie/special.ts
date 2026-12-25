import { datan2, dcos, dsin } from '../../core/dmath.ts';
import { NOISE } from '../../data/player.ts';
import { SPECIAL, ZOMBIES, ZOMBIE_KINDS, type ZombieKind } from '../../data/zombies.ts';
import { Ev } from '../bus.ts';
import { contact } from '../collide.ts';
import { edgeStructure, Who } from '../gridmap.ts';
import { hurtEdge, hurtPerson, hurtStructure, zombieStrikes } from '../hurt.ts';
import { From, makeNoise } from '../noise.ts';
import { openLine, strikes } from '../reach.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import { ZFlag, ZState } from '../state.ts';
import { DT } from '../time.ts';
import { GRAVITY } from '../throw.ts';
import { preyOf } from './fight.ts';
import { face } from './steer.ts';

/**
 * Tricks of the special kinds. Each function runs once per tick while its owner hunts and returns true
 * when it stands still this tick because of the trick. `special` counts the pause before the next one down,
 * `t` counts the preparation up.
 */
type Trick = (sim: Sim, i: number, d: number) => boolean;

function prepare(sim: Sim, i: number, seconds: number, x: number, y: number): boolean {
  const { zombies: z } = sim.s;
  if ((z.flags[i] & ZFlag.Preparing) === 0) {
    z.flags[i] |= ZFlag.Preparing;
    z.t[i] = 0;
    sim.bus.emit(Ev.Windup, z.x[i], z.y[i], i, z.kind[i]);
  }
  face(sim, i, x, y);
  z.t[i] += DT;
  if (z.t[i] < seconds) return false;
  z.flags[i] &= ~ZFlag.Preparing;
  z.t[i] = 0;
  return true;
}

const SPITTER = ZOMBIE_KINDS.indexOf('spitter');

const targetX = (sim: Sim, i: number): number => preyOf(sim, i)?.x ?? sim.s.player.x;
const targetY = (sim: Sim, i: number): number => preyOf(sim, i)?.y ?? sim.s.player.y;

const screamer: Trick = (sim, i, d) => {
  const { zombies: z } = sim.s;
  const busy = (z.flags[i] & ZFlag.Preparing) !== 0;
  if (!busy && (z.special[i] > 0 || z.lost[i] > 0.3)) {
    // Between two screams it keeps its distance.
    if (d < 90) backOff(sim, i);
    return false;
  }
  if (prepare(sim, i, SPECIAL.screamWindup, sim.s.player.x, sim.s.player.y)) {
    z.special[i] = SPECIAL.screamRest;
    sim.bus.emit(Ev.Scream, z.x[i], z.y[i], SPECIAL.screamRadius);
    makeNoise(sim, z.x[i], z.y[i], NOISE.scream, From.Scream);
  }
  return true;
};

function backOff(sim: Sim, i: number): void {
  const { zombies: z, player: p } = sim.s;
  const a = datan2(z.y[i] - p.y, z.x[i] - p.x) + ((z.look[i] & 1) === 0 ? 0.5 : -0.5);
  const x = z.x[i] + dcos(a) * 30;
  const y = z.y[i] + dsin(a) * 30;
  if (!openLine(sim, z.x[i], z.y[i], x, y, Who.Zombie)) return;
  z.gx[i] = x;
  z.gy[i] = y;
}

/** Acid on its way, counting those who are just about to spit. */
function gobs(sim: Sim): number {
  const { zombies: z, shots } = sim.s;
  let n = 0;
  for (const q of shots) if (q.kind === 'acid') n++;
  for (let k = 0; k < z.n; k++)
    if (z.alive[k] === 1 && z.kind[k] === SPITTER && (z.flags[k] & ZFlag.Preparing) !== 0) n++;
  return n;
}

const spitter: Trick = (sim, i, d) => {
  const { s } = sim;
  const { zombies: z, player: p } = s;
  const busy = (z.flags[i] & ZFlag.Preparing) !== 0;
  if (!busy && (d > SPECIAL.spitRange || z.lost[i] > 0.3)) return false;
  if (!busy && z.special[i] > 0) {
    if (d < 45) backOff(sim, i);
    return d >= 45;
  }
  if (!busy && gobs(sim) >= SPECIAL.spitsAtOnce) return d >= 45;
  const x = targetX(sim, i);
  const y = targetY(sim, i);
  if (!prepare(sim, i, 0.55, x, y)) return true;
  z.special[i] = ZOMBIES.spitter.every - 0.55;
  // Aims a little ahead of someone who runs; a turn or a roll still dodges it.
  const time = Math.max(SPECIAL.spitFlight, d / SPECIAL.spitSpeed);
  const lead = z.prey[i] === 0 ? time * 0.45 : 0;
  const tx = x + p.vx * lead;
  const ty = y + p.vy * lead;
  s.shots.push({
    kind: 'acid',
    x: z.x[i],
    y: z.y[i],
    z: 16,
    px: z.x[i],
    py: z.y[i],
    vx: (tx - z.x[i]) / time,
    vy: (ty - z.y[i]) / time,
    vz: GRAVITY * time * 0.5 - 16 / time,
    t: 5,
    damage: ZOMBIES.spitter.damage,
    from: z.kind[i] + 1,
  });
  sim.bus.emit(Ev.Spit, z.x[i], z.y[i], i);
  return true;
};

const giant: Trick = (sim, i, d) => {
  const { zombies: z } = sim.s;
  if ((z.flags[i] & ZFlag.Charging) !== 0) return charge(sim, i);
  const busy = (z.flags[i] & ZFlag.Preparing) !== 0;
  const x = targetX(sim, i);
  const y = targetY(sim, i);
  if (!busy) {
    if (z.special[i] > 0 || d > SPECIAL.chargeRange || d < 40 || z.lost[i] > 0.3) return false;
    if (!openLine(sim, z.x[i], z.y[i], x, y, Who.Zombie, 6)) return false;
  }
  if (!prepare(sim, i, 0.85, x, y)) return true;
  z.flags[i] |= ZFlag.Charging;
  sim.bus.emit(Ev.Charge, z.x[i], z.y[i], i);
  return true;
};

/** Straight ahead until something stops it: a wall, the player or one of his people. */
function charge(sim: Sim, i: number): boolean {
  const { zombies: z, player: p, people } = sim.s;
  z.t[i] += DT;
  z.vx[i] = dcos(z.angle[i]) * SPECIAL.chargeSpeed;
  z.vy[i] = dsin(z.angle[i]) * SPECIAL.chargeSpeed;
  const meets = (q: { x: number; y: number }): boolean =>
    (q.x - z.x[i]) ** 2 + (q.y - z.y[i]) ** 2 < 15 * 15 && strikes(sim, z.x[i], z.y[i], q.x, q.y);
  const friend = people.find(q => (q.state === 'base' || q.state === 'follow') && meets(q));
  if (p.mode !== 'dead' && p.vehicle < 0 && p.safe <= 0 && meets(p)) {
    zombieStrikes(sim, i, ZOMBIES.giant.damage);
    p.vx += dcos(z.angle[i]) * 240;
    p.vy += dsin(z.angle[i]) * 240;
    endCharge(sim, i, 0.4);
  } else if (friend) {
    hurtPerson(sim, friend, ZOMBIES.giant.damage);
    sim.bus.emit(Ev.HitWall, friend.x, friend.y, z.angle[i], 1);
    endCharge(sim, i, 0.4);
  } else if (z.t[i] > SPECIAL.chargeTime) endCharge(sim, i, 0.3);
  return true;
}

function endCharge(sim: Sim, i: number, stun: number): void {
  const { zombies: z } = sim.s;
  z.flags[i] &= ~ZFlag.Charging;
  z.special[i] = SPECIAL.chargeRest;
  z.state[i] = ZState.Stun;
  z.cool[i] = stun;
  z.t[i] = 0;
}

/** Called after the move: a charge that met a wall breaks what can break and leaves the giant dazed. */
export function crash(sim: Sim, i: number): void {
  const { zombies: z } = sim.s;
  if ((z.flags[i] & ZFlag.Charging) === 0 || (contact.edge < 0 && !contact.solid)) return;
  if (contact.edge >= 0) {
    const st = edgeStructure(sim, contact.edge);
    if (st) hurtStructure(sim, st, ZOMBIES.giant.breaks * 3);
    else hurtEdge(sim, contact.edge, ZOMBIES.giant.breaks * 3);
  }
  sim.bus.emit(Ev.Stunned, z.x[i], z.y[i], i);
  makeNoise(sim, z.x[i], z.y[i], NOISE.doorBreak, From.Zombie);
  z.vx[i] = 0;
  z.vy[i] = 0;
  endCharge(sim, i, SPECIAL.chargeStun);
}

const shepherd: Trick = (sim, i) => {
  const { s } = sim;
  const { zombies: z } = s;
  const step = Math.min(SPECIAL.roarAt.length, s.story.flags.roars ?? 0);
  const busy = (z.flags[i] & ZFlag.Preparing) !== 0;
  const due = step < SPECIAL.roarAt.length && z.hp[i] < ZOMBIES.shepherd.hp * SPECIAL.roarAt[step];
  if (!busy && !due) return false;
  if (prepare(sim, i, SPECIAL.roarWindup, s.player.x, s.player.y)) {
    s.story.flags.roars = step + 1;
    if (!s.base.fuse) say(sim, 'say.fuseBlown');
    s.base.fuse = true;
    sim.bus.emit(Ev.Scream, z.x[i], z.y[i], 900);
  }
  return true;
};

const TRICKS: Partial<Record<ZombieKind, Trick>> = { screamer, spitter, giant, shepherd };
const BY_KIND = ZOMBIE_KINDS.map(k => TRICKS[k]);

/** Lets a special kind try its trick. True when it stands still for it. */
export function trick(sim: Sim, i: number): boolean {
  const { zombies: z } = sim.s;
  const act = BY_KIND[z.kind[i]];
  if (!act) return false;
  if (z.special[i] > 0) z.special[i] -= DT;
  const dx = targetX(sim, i) - z.x[i];
  const dy = targetY(sim, i) - z.y[i];
  return act(sim, i, Math.sqrt(dx * dx + dy * dy));
}

/** A bang or a flare at the shepherd's feet breaks his roar. */
export function breakRoar(sim: Sim, x: number, y: number): void {
  const { s } = sim;
  const { zombies: z } = s;
  const boss = ZOMBIE_KINDS.indexOf('shepherd');
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.kind[i] !== boss || (z.flags[i] & ZFlag.Preparing) === 0) continue;
    if ((z.x[i] - x) ** 2 + (z.y[i] - y) ** 2 > SPECIAL.roarBreak ** 2) continue;
    z.flags[i] &= ~ZFlag.Preparing;
    s.story.flags.roars = (s.story.flags.roars ?? 0) + 1;
    z.state[i] = ZState.Stun;
    z.cool[i] = 1.5;
    z.t[i] = 0;
    sim.bus.emit(Ev.Stunned, z.x[i], z.y[i], i);
  }
}
