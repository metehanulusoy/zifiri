import { datan2, dcos, dsin } from '../core/dmath.ts';
import { SKILLS } from '../data/skills.ts';
import { BUILD } from '../data/structures.ts';
import { LIGHT_RULE, ZOMBIES, ZOMBIE_KINDS } from '../data/zombies.ts';
import { castRay } from '../world/cast.ts';
import { EDGE_BULLET, MAP, TILE } from '../world/grid.ts';
import { hasSkill } from './bag.ts';
import { Ev, HitKind } from './bus.ts';
import { edgeCentre, structureKey } from './gridmap.ts';
import { By, hurtStructure, hurtZombie } from './hurt.ts';
import { lightAt } from './light.ts';
import type { Sim, System } from './sim.ts';
import { ZState, type Structure } from './state.ts';
import { DT } from './time.ts';

/** Traps bite four times a second. */
const BEAT = 15;
const PART = BEAT * DT;

const alive = (sim: Sim, visit: (i: number) => void): void => {
  const { zombies: z } = sim.s;
  for (let i = 0; i < z.n; i++) if (z.alive[i] === 1) visit(i);
};

const onTile = (sim: Sim, i: number, st: Structure): boolean => {
  const { zombies: z } = sim.s;
  return Math.floor(z.x[i] / TILE) === st.x && Math.floor(z.y[i] / TILE) === st.y;
};

function barbed(sim: Sim, st: Structure): void {
  alive(sim, i => {
    if (!onTile(sim, i, st)) return;
    hurtZombie(sim, i, BUILD.barbedDamage * PART, HitKind.Trap, 0, 0, By.Trap);
    // Crossing takes about a second, so this is the wear per zombie that gets through.
    hurtStructure(sim, st, BUILD.barbedWear * PART, false);
  });
}

/** A pit takes one victim after the other; its health is the number of falls it is good for. */
function spikes(sim: Sim, st: Structure): void {
  if (st.t > 0) {
    st.t = Math.max(0, st.t - PART);
    return;
  }
  let victim = -1;
  alive(sim, i => {
    if (victim < 0 && onTile(sim, i, st)) victim = i;
  });
  if (victim < 0) return;
  const { zombies: z } = sim.s;
  st.t = 0.75;
  z.state[victim] = ZState.Stun;
  z.cool[victim] = 0.7;
  z.t[victim] = 0;
  hurtZombie(sim, victim, BUILD.spikesDamage, HitKind.Trap, 0, 0, By.Trap);
  hurtStructure(sim, st, 1, false);
}

function fence(sim: Sim, st: Structure): void {
  if (!st.powered || !st.on) return;
  const [x, y] = edgeCentre(structureKey(st));
  const { zombies: z } = sim.s;
  alive(sim, i => {
    const r = ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].radius + 5;
    const dx = Math.abs(z.x[i] - x);
    const dy = Math.abs(z.y[i] - y);
    const [along, across] = st.rot & 1 ? [dy, dx] : [dx, dy];
    if (along < 9 && across < r) hurtZombie(sim, i, BUILD.fenceDamage * PART, HitKind.Trap, 0, 0, By.Trap);
  });
}

/** Nails for whoever stands in the light. A turret without light is blind. */
function turret(sim: Sim, st: Structure): void {
  const { s } = sim;
  if (!st.powered || !st.on || st.fuel <= 0) return;
  const { zombies: z } = s;
  const x = st.x * TILE + 8;
  const y = st.y * TILE + 8;
  let best = -1;
  let near: number = BUILD.turretRange * BUILD.turretRange;
  alive(sim, i => {
    if (z.state[i] === ZState.Sleep) return;
    const d2 = (z.x[i] - x) ** 2 + (z.y[i] - y) ** 2;
    if (d2 >= near || lightAt(sim, z.x[i], z.y[i]) < LIGHT_RULE.dark) return;
    const d = Math.sqrt(d2) || 1;
    if (castRay(sim.world, x, y, (z.x[i] - x) / d, (z.y[i] - y) / d, d, EDGE_BULLET) < d - 1) return;
    near = d2;
    best = i;
  });
  if (best < 0) return;
  st.angle = datan2(z.y[best] - y, z.x[best] - x);
  const nails =
    (BUILD.turretDamage / BUILD.turretNail) *
    PART *
    (hasSkill(s, 'thriftyTurret') ? SKILLS.thriftyTurret.value : 1);
  st.fuel = Math.max(0, st.fuel - nails);
  sim.bus.emit(Ev.Tracer, x + dcos(st.angle) * 8, y + dsin(st.angle) * 8, z.x[best], z.y[best], -2);
  hurtZombie(sim, best, BUILD.turretDamage * PART, HitKind.Nail, st.angle, 14, By.Turret);
}

export const traps: System = {
  name: 'traps',
  step(sim) {
    const { s } = sim;
    if (s.zombies.n === 0) return;
    for (const st of s.structures) {
      if (!st || (s.tick + st.id) % BEAT !== 0) continue;
      if (st.kind === 'barbed') barbed(sim, st);
      else if (st.kind === 'spikes') spikes(sim, st);
      else if (st.kind === 'electricFence') fence(sim, st);
      else if (st.kind === 'turret') turret(sim, st);
    }
  },
};

/** Tile index of a tile structure; handy for tools and tests. */
export const tileOf = (st: Structure): number => st.y * MAP + st.x;
