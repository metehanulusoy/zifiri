import { dcos, dsin } from '../core/dmath.ts';
import { NEEDS } from '../data/player.ts';
import { SKILLS } from '../data/skills.ts';
import { AIM, FIRE, WEAPON_IDS, WEAPONS, type GunDef, type WeaponId } from '../data/weapons.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../data/zombies.ts';
import { castRay, rayHit } from '../world/cast.ts';
import { EDGE_BULLET, EDGE_IS_GLASS, SUB, SUBS } from '../world/grid.ts';
import { wear } from './arms.ts';
import { countIn, hasSkill, takeFrom } from './bag.ts';
import { Ev, HitKind } from './bus.ts';
import { condition } from './fitness.ts';
import { By, hurtEdge, hurtZombie } from './hurt.ts';
import { From, makeNoise } from './noise.ts';
import { keptIn } from './reach.ts';
import { say, sayRarely } from './say.ts';
import type { Sim } from './sim.ts';
import type { Stack } from './state.ts';
import { DT } from './time.ts';

const gunOf = (stack: Stack | null): GunDef | null => {
  const def = stack ? WEAPONS[stack.id as WeaponId] : null;
  return def?.type === 'gun' ? def : null;
};

export function magSize(stack: Stack): number {
  const def = gunOf(stack);
  if (!def) return 0;
  return stack.mods?.includes('bigmag') ? Math.floor(def.mag * AIM.bigMag) : def.mag;
}

export function startReload(sim: Sim, stack: Stack | null): void {
  const { s } = sim;
  const { player: p } = s;
  const def = gunOf(stack);
  if (!def || p.reload > 0 || (stack!.mag ?? 0) >= magSize(stack!)) return;
  if (countIn(p.slots, def.ammo) === 0) {
    if ((stack!.mag ?? 0) <= 0) say(sim, 'say.noAmmo');
    return;
  }
  p.reload = def.reload * (hasSkill(s, 'fastMag') ? SKILLS.fastMag.value : 1);
  sim.bus.emit(Ev.ReloadStart, p.x, p.y, WEAPON_IDS.indexOf(stack!.id as WeaponId), p.reload);
}

/** Counts the reload down. Shells and arrows go in one by one, magazines at once. */
export function reloading(sim: Sim, stack: Stack | null): void {
  const { s } = sim;
  const { player: p } = s;
  if (p.reload <= 0) return;
  const def = gunOf(stack);
  if (!def) {
    p.reload = 0;
    return;
  }
  p.reload -= DT;
  if (p.reload > 0) return;
  p.reload = 0;
  const room = magSize(stack!) - (stack!.mag ?? 0);
  // One can of fuel fills the flamethrower, every other gun takes one item per round.
  const want = def.ammo === 'fuel' || def.single ? 1 : room;
  const got = takeFrom(p.slots, def.ammo, want);
  if (got > 0) stack!.mag = def.ammo === 'fuel' ? magSize(stack!) : (stack!.mag ?? 0) + got;
  sim.bus.emit(Ev.ReloadDone, p.x, p.y, WEAPON_IDS.indexOf(stack!.id as WeaponId));
  if (def.single && stack!.mag! < magSize(stack!)) startReload(sim, stack);
}

/** Trees, trucks and tall furniture stop bullets. The first steps are free, so nobody shoots his own table. */
function solidAhead(sim: Sim, x: number, y: number, ux: number, uy: number, max: number): number {
  const { solid } = sim.world;
  for (let d = 14; d < max; d += SUB / 2) {
    const i = Math.floor((y + uy * d) / SUB) * SUBS + Math.floor((x + ux * d) / SUB);
    if (solid[i] === 2) return d;
  }
  return max;
}

/** One bullet from (x, y). Goes through glass, hits the nearest body and, with enough force, those behind it. */
export function bullet(
  sim: Sim,
  x: number,
  y: number,
  angle: number,
  range: number,
  damage: number,
  push: number,
  pierce: number,
  hit: number,
  by: number,
  weapon: number,
): void {
  const { zombies: z } = sim.s;
  const ux = dcos(angle);
  const uy = dsin(angle);
  const wall = castRay(sim.world, x, y, ux, uy, range, EDGE_BULLET);
  let end = solidAhead(sim, x, y, ux, uy, wall);
  const blocked = end < range;
  let power = damage;
  let from = 0;
  for (let left = pierce; left >= 0; left--) {
    let best = -1;
    let at = end;
    for (let i = 0; i < z.n; i++) {
      if (z.alive[i] === 0) continue;
      const dx = z.x[i] - x;
      const dy = z.y[i] - y;
      const t = dx * ux + dy * uy;
      if (t <= from || t >= at) continue;
      const r = ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].radius + 1.5;
      const off = dx * uy - dy * ux;
      if (off * off > r * r) continue;
      at = t;
      best = i;
    }
    if (best < 0) break;
    from = at + 0.01;
    if (left === 0) end = at;
    hurtZombie(sim, best, power, hit, angle, push, by);
    power *= AIM.pierceLoss;
  }
  castRay(sim.world, x, y, ux, uy, end, EDGE_IS_GLASS);
  if (rayHit.edge >= 0) hurtEdge(sim, rayHit.edge, 99);
  const ex = x + ux * end;
  const ey = y + uy * end;
  sim.bus.emit(Ev.Tracer, x, y, ex, ey, weapon);
  if (blocked && from < end) sim.bus.emit(Ev.HitWall, ex, ey, angle, end < wall ? 1 : 0);
}

function spreadOf(sim: Sim, def: GunDef, stack: Stack, steady: boolean): number {
  const { player: p } = sim.s;
  const v = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
  let k = p.running ? AIM.runSpread : v > 12 && !p.crouch ? AIM.walkSpread : 1;
  if (steady) k *= AIM.steadySpread;
  const tired = p.sleep < NEEDS.badAt ? AIM.tiredSway * (1 - p.sleep / NEEDS.badAt) : 0;
  return def.spread * k * (2 - condition(stack)) + tired;
}

/** So far off a shut door explains itself, and so far behind it somebody has to stand. */
const DOOR_NEAR = 60;
const DOOR_BEHIND = 34;

/** Shots into a door that stands shut behind his own boards hit nobody: once in a while he hears why. */
function tellShut(sim: Sim, ux: number, uy: number): void {
  const { player: p, zombies: z } = sim.s;
  const d = castRay(sim.world, p.x, p.y, ux, uy, DOOR_NEAR, EDGE_BULLET);
  if (!keptIn(sim, rayHit.edge)) return;
  for (let i = 0; i < z.n; i++) {
    const [dx, dy] = [z.x[i] - p.x, z.y[i] - p.y];
    const t = dx * ux + dy * uy;
    if (z.alive[i] === 0 || t < d || t > d + DOOR_BEHIND || Math.abs(dx * uy - dy * ux) > DOOR_BEHIND / 2) continue;
    sayRarely(sim, 'say.shut');
    return;
  }
}

export function fire(sim: Sim, stack: Stack, steady: boolean, pressed: boolean): void {
  const { s, rng } = sim;
  const { player: p } = s;
  const def = gunOf(stack)!;
  const weapon = WEAPON_IDS.indexOf(stack.id as WeaponId);
  if ((stack.mag ?? 0) <= 0) {
    if (p.reload > 0) return;
    if (pressed) sim.bus.emit(Ev.DryFire, p.x, p.y);
    p.cool = 0.15;
    startReload(sim, stack);
    return;
  }
  p.reload = 0;
  // What the last pause ran over counts for this one: a fast weapon would lose a round every second otherwise.
  p.cool = Math.min(0, p.cool) + 1 / def.rate + (def.auto || pressed ? 0 : AIM.holdPause);
  const ux = dcos(p.angle);
  const uy = dsin(p.angle);
  // The barrel must not reach through the wall the player leans on.
  const out = Math.min(9, castRay(sim.world, p.x, p.y, ux, uy, 9, EDGE_BULLET) - 1);
  const x = p.x + ux * Math.max(0, out);
  const y = p.y + uy * Math.max(0, out);
  const damage = def.damage * condition(stack) * (steady ? AIM.crit : 1);
  const spread = spreadOf(sim, def, stack, steady);
  const muffled = (stack.mods?.includes('silencer') ?? false) && (stack.left ?? 0) > 0;
  sim.bus.emit(Ev.Shot, x, y, weapon, p.angle, muffled ? 1 : 0);
  tellShut(sim, ux, uy);
  if (stack.id === 'flamer') flame(sim, x, y, def);
  else if (def.flight > 0) {
    const a = p.angle + rng.ai.range(-spread, spread);
    s.shots.push({
      kind: 'arrow',
      x,
      y,
      z: 11,
      px: x,
      py: y,
      vx: dcos(a) * def.flight,
      vy: dsin(a) * def.flight,
      vz: 0,
      t: def.range / def.flight,
      damage,
      from: 0,
    });
  } else
    for (let k = 0; k < def.pellets; k++) {
      const a = p.angle + (rng.ai.range(-spread, spread) + rng.ai.range(-spread, spread)) / 2;
      bullet(sim, x, y, a, def.range, damage, def.push, def.pierce, hitOf(stack.id), By.Player, weapon);
    }
  stack.mag = Math.max(0, stack.mag! - (stack.id === 'flamer' ? 1 / def.rate : 1));
  if (stack.mag < 0.01) stack.mag = 0;
  p.steady = 0;
  p.vx -= ux * def.push * 0.22;
  p.vy -= uy * def.push * 0.22;
  makeNoise(sim, x, y, def.noise * (muffled ? AIM.silencer : 1), From.Weapon);
  wear(sim, stack, def.wear);
  if (muffled && --stack.left! <= 0) stack.mods = stack.mods!.filter(m => m !== 'silencer');
}

const hitOf = (id: string): number => (id === 'nailgun' ? HitKind.Nail : HitKind.Bullet);

/**
 * A tongue of fire: everybody in the cone burns, and wood catches fire where it licks. The fire on the body and the
 * tongue together make the damage of the table.
 */
function flame(sim: Sim, x: number, y: number, def: GunDef): void {
  const { s } = sim;
  const { zombies: z, player: p } = s;
  const reach = castRay(sim.world, x, y, dcos(p.angle), dsin(p.angle), def.range, EDGE_BULLET);
  const ux = dcos(p.angle);
  const uy = dsin(p.angle);
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    const dx = z.x[i] - x;
    const dy = z.y[i] - y;
    const t = dx * ux + dy * uy;
    if (t < -2 || t > reach) continue;
    if (Math.abs(dx * uy - dy * ux) > 5 + t * def.spread) continue;
    z.burn[i] = Math.max(z.burn[i], 3);
    hurtZombie(sim, i, (def.damage - FIRE.body) / def.rate, HitKind.Fire, p.angle, 0, By.Fire);
  }
  if (s.tick % 12 === 0 && s.patches.length < 60) {
    const d = reach * 0.85;
    s.patches.push({ kind: 'fire', x: x + ux * d, y: y + uy * d, radius: 11, t: 1.6, total: 1.6 });
  }
}
