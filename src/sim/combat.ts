import { angleDiff, dcos, dsin } from '../core/dmath.ts';
import { ITEMS } from '../data/items.ts';
import { NEEDS, NOISE } from '../data/player.ts';
import { SKILLS } from '../data/skills.ts';
import { AIM, FISTS, LEAN, SHOVE, WEAPON_IDS, WEAPONS, type MeleeDef, type WeaponId } from '../data/weapons.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../data/zombies.ts';
import { castRay, rayHit } from '../world/cast.ts';
import { EDGE_BLOCKS, EDGE_HP, EDGE_IS_GLASS } from '../world/grid.ts';
import { heldWeapon, wear } from './arms.ts';
import { hasSkill } from './bag.ts';
import { Ev, HitKind } from './bus.ts';
import { condition, fitBonus } from './fitness.ts';
import { edgeKind, Who } from './gridmap.ts';
import { fire, reloading, startReload } from './guns.ts';
import { By, hurtEdge, hurtZombie } from './hurt.ts';
import { Btn } from './input.ts';
import { From, makeNoise } from './noise.ts';
import { spend } from './player.ts';
import { keptIn, noWall, overWall, strikes } from './reach.ts';
import { sayRarely } from './say.ts';
import type { Sim, System } from './sim.ts';
import { ZState, type Stack } from './state.ts';
import { throwItem } from './throw.ts';
import { DT } from './time.ts';

/** Share of a swing after which the blow lands. */
const LANDS = 0.3;

const found: number[] = [];

/** Zombies in front of the player within reach, the nearest first; with `all` also those behind a wall. */
function inFront(sim: Sim, reach: number, arc: number, all = false): readonly number[] {
  const { player: p, zombies: z } = sim.s;
  const fx = dcos(p.angle);
  const fy = dsin(p.angle);
  found.length = 0;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    const dx = z.x[i] - p.x;
    const dy = z.y[i] - p.y;
    const r = reach + ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].radius;
    const d2 = dx * dx + dy * dy;
    if (d2 > (r + LEAN) ** 2) continue;
    const d = Math.sqrt(d2);
    if (d > 9 && dx * fx + dy * fy < arc * d) continue;
    if (d > r && !overWall(sim, p.x, p.y, z.x[i], z.y[i])) continue;
    if (all || strikes(sim, p.x, p.y, z.x[i], z.y[i])) found.push(i);
  }
  const far = (i: number): number => (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
  return found.sort((a, b) => far(a) - far(b));
}

/** Nearly an arm's length more: whoever stands there behind the wall looks as if he should have been hit. */
const SHORT = 16;

/** Does somebody stand just out of reach behind a wall that a blow would pass over? */
const fallsShort = (sim: Sim, def: MeleeDef): boolean => {
  const { player: p, zombies: z } = sim.s;
  return inFront(sim, def.reach + SHORT, def.arc).some(
    i => z.state[i] !== ZState.Sleep && !noWall(sim, p.x, p.y, z.x[i], z.y[i], Who.Zombie),
  );
};

function meleeOf(stack: Stack | null): MeleeDef | null {
  if (!stack) return FISTS;
  const def = WEAPONS[stack.id as WeaponId];
  return def.type === 'melee' ? def : null;
}

/** So many of those in front take one blow. */
const mostOf = (sim: Sim, def: MeleeDef): number =>
  def.targets === 1 ? 1 : hasSkill(sim.s, 'wideSwing') ? SKILLS.wideSwing.value : def.targets;

/** Whom a blow with what is in the hand would strike at this moment. Only for the picture. */
export function inReach(sim: Sim): readonly number[] {
  const { player: p } = sim.s;
  const stack = heldWeapon(p);
  const def = p.mode !== 'free' || (p.slots[p.hot] && !stack) ? null : meleeOf(stack);
  return def ? inFront(sim, def.reach, def.arc).slice(0, mostOf(sim, def)) : [];
}

function land(sim: Sim, def: MeleeDef, stack: Stack | null): void {
  const { s } = sim;
  const { player: p } = s;
  const tired = p.stamina <= 0 ? 0.6 : 1;
  const damage = def.damage * fitBonus(s) * condition(stack) * tired;
  const push = def.push * (hasSkill(s, 'shove') ? SKILLS.shove.value : 1);
  const list = inFront(sim, def.reach, def.arc);
  const n = Math.min(list.length, mostOf(sim, def));
  for (let k = 0; k < n; k++) {
    const i = list[k];
    const a = p.angle + sim.rng.ai.range(-0.15, 0.15);
    hurtZombie(sim, i, damage, HitKind.Blow, a, push, By.Player);
  }
  if (n > 0) {
    if (stack) wear(sim, stack, def.wear);
    makeNoise(sim, p.x, p.y, def.noise, From.Weapon);
    return;
  }
  // Nobody there: doors, windows and fences take the blow.
  const fx = dcos(p.angle);
  const fy = dsin(p.angle);
  const d = castRay(sim.world, p.x, p.y, fx, fy, def.reach, EDGE_BLOCKS);
  const key = rayHit.edge;
  // Boards take no blow of their builder. A pane behind them does, for it stands between him and the horde.
  if (key < 0 || (sim.grid.edge[key] !== 0 && EDGE_IS_GLASS[edgeKind(sim.world, key)] === 0)) {
    if (fallsShort(sim, def)) sayRarely(sim, 'say.short');
    else if (keptIn(sim, key) && inFront(sim, def.reach + SHORT, def.arc, true).length > 0)
      sayRarely(sim, 'say.shut');
    makeNoise(sim, p.x, p.y, NOISE.miss, From.Step);
    return;
  }
  makeNoise(sim, p.x, p.y, def.noise, From.Weapon);
  if (stack) wear(sim, stack, def.wear);
  if (EDGE_HP[edgeKind(sim.world, key)] > 0) hurtEdge(sim, key, damage);
  else sim.bus.emit(Ev.HitWall, p.x + fx * d, p.y + fy * d, p.angle, 0);
}

function swing(sim: Sim): void {
  const { player: p } = sim.s;
  if (p.swing >= 1) return;
  const stack = heldWeapon(p);
  const def = meleeOf(stack);
  if (!def) {
    p.swing = 1;
    return;
  }
  const before = p.swing;
  p.swing = Math.min(1, p.swing + paceOf(sim, def.rate) * DT);
  if (before < LANDS && p.swing >= LANDS) land(sim, def, stack);
}

function paceOf(sim: Sim, rate: number): number {
  const { s } = sim;
  return rate * fitBonus(s) * (hasSkill(s, 'quickHands') ? SKILLS.quickHands.value : 1);
}

function strike(sim: Sim, def: MeleeDef, stack: Stack | null): void {
  const { player: p } = sim.s;
  const strong = spend(sim, def.stamina);
  p.swing = 0;
  p.cool = (1 / paceOf(sim, def.rate)) * (strong ? 1 : 1.35);
  // A short step into the blow.
  p.vx += dcos(p.angle) * 34;
  p.vy += dsin(p.angle) * 34;
  sim.bus.emit(Ev.Swing, p.x, p.y, stack ? WEAPON_IDS.indexOf(stack.id as WeaponId) : -1);
}

/** Shoves everybody in front away. Hardly hurts, but buys the second that saves a life. */
function shove(sim: Sim): void {
  const { s } = sim;
  const { player: p, zombies: z } = s;
  spend(sim, SHOVE.stamina);
  p.cool = 1 / SHOVE.rate;
  p.reload = 0;
  const power = SHOVE.push * (hasSkill(s, 'shove') ? SKILLS.shove.value : 1);
  const list = inFront(sim, SHOVE.reach, SHOVE.arc);
  for (let k = 0; k < Math.min(list.length, SHOVE.targets); k++) {
    const i = list[k];
    if (hurtZombie(sim, i, 2, HitKind.Blow, p.angle, power, By.Player)) continue;
    if (ZOMBIES[ZOMBIE_KINDS[z.kind[i]]].mass > 3) continue;
    z.state[i] = ZState.Stun;
    z.cool[i] = SHOVE.stun;
    z.t[i] = 0;
  }
  sim.bus.emit(Ev.Swing, p.x, p.y, -1, 1);
  makeNoise(sim, p.x, p.y, NOISE.walk, From.Step);
}

/** The aim grows steady while it rests on one point and the feet do not run. */
function steady(sim: Sim): void {
  const { player: p } = sim.s;
  const v2 = p.vx * p.vx + p.vy * p.vy;
  if (Math.abs(angleDiff(p.aimed, p.angle)) > AIM.drift || v2 > 72 * 72 || p.mode !== 'free') {
    p.aimed = p.angle;
    p.steady = 0;
  } else p.steady++;
}

export function isSteady(sim: Sim): boolean {
  const { s } = sim;
  const need = hasSkill(s, 'coldEye') ? SKILLS.coldEye.value : AIM.steady;
  return s.player.steady * DT >= need && s.player.sleep > NEEDS.badAt / 2;
}

function attack(sim: Sim, pressed: boolean): void {
  const { player: p } = sim.s;
  const item = p.slots[p.hot];
  const stack = heldWeapon(p);
  if (item && !stack) {
    if (!pressed) return;
    if (ITEMS[item.id].group === 'thrown') throwItem(sim, p.hot);
    else {
      sim.later.push({ type: 'use', i: p.hot });
      p.want = 0;
    }
    return;
  }
  const def = meleeOf(stack);
  if (def) strike(sim, def, stack);
  else fire(sim, stack!, isSteady(sim), pressed);
}

/** Sixty times a sixtieth is a hair more than one: a pause of whole ticks must not take one more. */
const HAIR = 1e-6;

export const combat: System = {
  name: 'combat',
  step(sim) {
    const { s, input } = sim;
    const { player: p } = s;
    if (p.cool > 0) p.cool -= DT;
    if (p.want > 0) p.want -= DT;
    steady(sim);
    if (p.mode !== 'free' || p.action) {
      p.want = 0;
      return;
    }
    swing(sim);
    reloading(sim, heldWeapon(p));
    if ((sim.pressed & Btn.Fire) !== 0) p.want = 0.22;
    if ((sim.pressed & Btn.Reload) !== 0) startReload(sim, heldWeapon(p));
    if (p.cool > HAIR) return;
    if ((sim.pressed & Btn.Alt) !== 0) {
      const item = p.slots[p.hot];
      if (item && ITEMS[item.id].group === 'thrown') throwItem(sim, p.hot);
      else shove(sim);
      return;
    }
    const held = (input.buttons & Btn.Fire) !== 0;
    if (p.want > 0) {
      p.want = 0;
      attack(sim, true);
    } else if (held) attack(sim, false);
  },
  commands: {
    slot(sim, { i }) {
      const { player: p } = sim.s;
      if (i !== p.hot) p.reload = 0;
    },
    cycle(sim) {
      sim.s.player.reload = 0;
    },
  },
};
