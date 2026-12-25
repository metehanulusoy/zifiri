import { angleDiff, dcos, dsin, PI } from '../core/dmath.ts';
import { DIFFICULTY, TICKS } from '../data/game.ts';
import { NEEDS, NOISE } from '../data/player.ts';
import { STRUCTURES, type StructureKind } from '../data/structures.ts';
import { AIM } from '../data/weapons.ts';
import { LIGHT_RULE, SPECIAL, ZOMBIES, ZOMBIE_KINDS, type ZombieKind } from '../data/zombies.ts';
import { Edge, EDGE_AFTER, EDGE_HP, MAP, TILE } from '../world/grid.ts';
import { hasSkill } from './bag.ts';
import { Cause, CAUSE_KIND, Ev, HitKind } from './bus.ts';
import { edgeCentre, edgeKind, linkStructure, setEdgeKind, TILES } from './gridmap.ts';
import { From, makeNoise } from './noise.ts';
import type { Sim } from './sim.ts';
import { ZFlag, ZState, type Person, type Structure } from './state.ts';
import { search } from './zombie/senses.ts';

export const KIND_LIST = Object.keys(STRUCTURES) as StructureKind[];
export const kindIndex = (k: ZombieKind): number => ZOMBIE_KINDS.indexOf(k);
const ARMORED = kindIndex('armored');
const SHADE = kindIndex('shade');
const WALKER = kindIndex('walker');
const CRAWLER = kindIndex('crawler');
const SHEPHERD = kindIndex('shepherd');
const GIANT = kindIndex('giant');
const BITES = ZOMBIE_KINDS.map(k => (SPECIAL.biters as readonly string[]).includes(k));

/** Pain that comes from within, a little every second. It must not stop the hands from putting on a bandage. */
const WITHIN = new Set<number>([Cause.Hunger, Cause.Thirst, Cause.Infection, Cause.Bleeding, Cause.Cold]);
export const isInner = (why: number): boolean => WITHIN.has(why % CAUSE_KIND);

/** Who gets the credit, see Ev.Killed. */
export const By = { Player: 0, Guard: 1, Turret: 2, Trap: 3, Fire: 4, Blast: 5, Car: 6 } as const;

/**
 * Hurts a zombie. `angle` is the direction the blow travels, `push` how hard it shoves.
 * Light makes the skin weak, armour stops most of what comes from the front. Returns true when it dies.
 */
export function hurtZombie(
  sim: Sim,
  i: number,
  damage: number,
  hit: number,
  angle: number,
  push: number,
  by: number,
): boolean {
  const { zombies: z } = sim.s;
  if (z.alive[i] === 0) return false;
  const kind = z.kind[i];
  let d = damage;
  if ((z.flags[i] & ZFlag.Bright) !== 0)
    d *= kind === SHADE ? LIGHT_RULE.shadeBrightDamage : LIGHT_RULE.brightDamage;
  if (
    kind === ARMORED &&
    (hit === HitKind.Bullet || hit === HitKind.Nail || hit === HitKind.Arrow) &&
    Math.abs(angleDiff(z.angle[i], angle + PI)) < 1.05
  )
    d *= 1 - SPECIAL.armorBlock;
  z.hp[i] -= d;
  z.flash[i] = 0.1;
  const def = ZOMBIES[ZOMBIE_KINDS[kind]];
  if (push > 0) {
    const v = push / def.mass;
    z.vx[i] += dcos(angle) * v;
    z.vy[i] += dsin(angle) * v;
    if (kind !== GIANT && kind !== SHEPHERD) z.push[i] = Math.max(z.push[i], Math.min(0.45, v / 260));
  }
  sim.bus.emit(Ev.HitZombie, z.x[i], z.y[i], i, d, angle, hit);
  if (z.hp[i] <= 0) {
    // A walker that loses its legs goes on crawling.
    const leg =
      kind === WALKER &&
      (hit === HitKind.Bullet || hit === HitKind.Blast) &&
      sim.rng.ai.chance(SPECIAL.legShotCrawler);
    if (leg && z.hp[i] > -30) {
      z.kind[i] = CRAWLER;
      z.hp[i] = ZOMBIES.crawler.hp * 0.7;
      z.state[i] = ZState.Stun;
      z.t[i] = 0;
      z.cool[i] = 0.8;
      z.special[i] = 0;
      return false;
    }
    kill(sim, i, by, angle);
    return true;
  }
  if (z.state[i] === ZState.Sleep || z.state[i] === ZState.Wander || z.state[i] === ZState.Investigate) {
    // Whoever is hit knows where it came from, unless a trap or the fire did it.
    if (by === By.Player || by === By.Car) {
      z.state[i] = ZState.Chase;
      z.lost[i] = 0;
      z.prey[i] = 0;
      z.tx[i] = sim.s.player.x;
      z.ty[i] = sim.s.player.y;
    } else if (by === By.Guard && (z.flags[i] & ZFlag.Wave) === 0) {
      // A guard's shot gives away the guard, not the player. The horde is on its way to him anyway.
      search(sim, i, z.x[i] - dcos(angle) * 120, z.y[i] - dsin(angle) * 120);
    } else if (z.state[i] === ZState.Sleep) z.state[i] = ZState.Wander;
    z.flags[i] &= ~(ZFlag.Lying | ZFlag.Gathering);
  }
  return false;
}

const BODIES = 90;

export function kill(sim: Sim, i: number, by: number, angle: number): void {
  const { zombies: z, bodies } = sim.s;
  z.alive[i] = 0;
  bodies.push({ x: z.x[i], y: z.y[i], kind: z.kind[i], look: z.look[i], angle: z.angle[i], t: 0, searched: false });
  if (bodies.length > BODIES) bodies.shift();
  sim.bus.emit(Ev.Killed, z.x[i], z.y[i], i, z.kind[i], by, angle);
}

/** Hurts the player; armour, difficulty, the help he asked for and the last-breath skill are counted here. */
export function hurtPlayer(sim: Sim, damage: number, cause: number, angle = 0, zombieKind = -1): void {
  const { s } = sim;
  const { player: p } = s;
  if (p.mode === 'dead' || sim.debug.god) return;
  if (p.safe > 0 && (cause === Cause.Zombie || cause === Cause.Acid)) return;
  let d = damage * s.harm;
  if (cause === Cause.Zombie || cause === Cause.Blast || cause === Cause.Acid) d *= DIFFICULTY[s.difficulty].harm;
  if (cause === Cause.Zombie || cause === Cause.Blast)
    d *= 1 - (p.gear === 'vest' ? AIM.vest : p.gear === 'coat' ? AIM.coat : 0);
  // The day is asked as well because the tools begin on any night, with the clock of the game at zero.
  const isNew = s.day === 1 && s.tick < SPECIAL.mercyTime * TICKS;
  if (isNew && (cause === Cause.Zombie || cause === Cause.Bleeding))
    d = Math.max(0, Math.min(d, p.hp - SPECIAL.mercyHealth));
  p.hp -= d;
  s.night.hurt += d;
  const why = zombieKind >= 0 ? cause + CAUSE_KIND * (zombieKind + 1) : cause;
  sim.bus.emit(Ev.Hurt, p.x, p.y, d, angle, why);
  if (p.hp > 0) return;
  if (hasSkill(s, 'lastBreath') && p.lastBreath !== s.day && cause !== Cause.Infection) {
    p.lastBreath = s.day;
    p.hp = 1;
    p.safe = 1;
    return;
  }
  p.hp = 0;
  p.mode = 'dead';
  sim.bus.emit(Ev.Died, p.x, p.y, why);
}

/** A blow by a zombie: a quarter of them are bites, and bites may bleed. */
export function zombieStrikes(sim: Sim, i: number, damage: number): void {
  const { s, rng } = sim;
  const { player: p, zombies: z } = s;
  if (p.safe > 0 || p.mode === 'dead') return;
  const dx = p.x - z.x[i];
  const dy = p.y - z.y[i];
  const l = Math.sqrt(dx * dx + dy * dy) || 1;
  p.vx += (dx / l) * 60;
  p.vy += (dy / l) * 60;
  const before = p.hp;
  hurtPlayer(sim, damage, Cause.Zombie, z.angle[i], z.kind[i]);
  // A blow that took nothing was no bite.
  if (p.hp === before || !BITES[z.kind[i]] || !rng.ai.chance(SPECIAL.biteChance)) return;
  const blood = hasSkill(s, 'strongBlood') ? 0.6 : 1;
  p.infection = Math.min(100, p.infection + NEEDS.biteInfection * blood);
  sim.bus.emit(Ev.Bitten, p.x, p.y, i);
  if (rng.ai.chance(SPECIAL.bleedChance)) p.bleed = Math.max(p.bleed, 30);
}

export function hurtStructure(sim: Sim, st: Structure, damage: number, byZombie = true): void {
  if (st.hp <= 0) return;
  const lost = damage * (byZombie ? DIFFICULTY[sim.s.difficulty].harm : 1);
  st.hp -= lost;
  const x = st.x * 16 + (st.rot & 1 ? 0 : 8);
  const y = st.y * 16 + (st.rot & 1 ? 8 : 0);
  sim.bus.emit(Ev.StructureHit, x, y, st.id, lost);
  if (st.hp <= 0) removeStructure(sim, st, true);
  else if (damage >= 40) sim.grid.version++;
}

/** Takes a structure out of the world; what a chest held stays on its tile, so that nothing lands behind a wall. */
export function removeStructure(sim: Sim, st: Structure, broken: boolean): void {
  const { s } = sim;
  const x = st.x * 16 + 8;
  const y = st.y * 16 + 8;
  linkStructure(sim, st, false);
  s.structures[st.id] = null;
  st.store?.forEach((stack, k) => {
    if (stack) s.drops.push({ x: x + ((k % 5) - 2) * 3, y: y + ((Math.floor(k / 5) % 5) - 2) * 3, stack, t: 0 });
  });
  sim.bus.emit(broken ? Ev.StructureBroken : Ev.Removed, x, y, st.id, KIND_LIST.indexOf(st.kind));
}

/** Damage on doors, windows and fences of the town. Returns true when the way is open. */
export function hurtEdge(sim: Sim, key: number, damage: number): boolean {
  const kind = edgeKind(sim.world, key);
  const full = EDGE_HP[kind];
  if (full === 0) return false;
  const left = (sim.s.edgeHp.get(key) ?? full) - damage;
  const [x, y] = edgeCentre(key);
  if (left > 0) {
    sim.s.edgeHp.set(key, left);
    sim.bus.emit(
      Ev.HitWall,
      x,
      y,
      0,
      kind === Edge.Window || kind === Edge.Shop ? 3 : kind === Edge.Chain || kind === Edge.Garage ? 2 : 1,
    );
    return false;
  }
  setEdgeKind(sim, key, EDGE_AFTER[kind]);
  const glass = kind === Edge.Window || kind === Edge.Shop;
  sim.bus.emit(glass ? Ev.Glass : Ev.Door, x, y, 2);
  makeNoise(sim, x, y, glass ? NOISE.glass : NOISE.doorBreak, From.World);
  return true;
}

export function hurtPerson(sim: Sim, p: Person, damage: number): void {
  if (p.state === 'dead' || p.state === 'gone' || p.state === 'away') return;
  p.hp -= damage;
  if (p.hp > 0) {
    if (p.hp < 40) p.hurt = true;
    return;
  }
  p.hp = 0;
  p.state = 'dead';
  sim.bus.emit(Ev.Lost, p.x, p.y, p.id, 0);
}

/** Doors, panes and fences of the town in a circle. A barricade in front of one takes the blow for it. */
function blastEdges(sim: Sim, x: number, y: number, radius: number, damage: number): void {
  const tile = (v: number): number => Math.max(0, Math.min(MAP - 1, Math.floor(v / TILE)));
  for (let ty = tile(y - radius); ty <= tile(y + radius); ty++)
    for (let tx = tile(x - radius); tx <= tile(x + radius); tx++)
      for (const key of [ty * MAP + tx, TILES + ty * MAP + tx]) {
        const [ex, ey] = edgeCentre(key);
        if (sim.grid.edge[key] === 0 && (ex - x) ** 2 + (ey - y) ** 2 < radius * radius) hurtEdge(sim, key, damage);
      }
}

/** Everything in a circle: zombies, player, people, structures and glass. */
export function blast(
  sim: Sim,
  x: number,
  y: number,
  radius: number,
  damage: number,
  toZombies: number,
  toWalls: number,
  hit: number,
): void {
  const { s } = sim;
  const { zombies: z, player: p } = s;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    const dx = z.x[i] - x;
    const dy = z.y[i] - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < radius)
      hurtZombie(
        sim,
        i,
        toZombies * (1 - (0.5 * d) / radius),
        hit,
        angleTo(dx, dy),
        220 * (1 - d / radius),
        By.Blast,
      );
  }
  const d = Math.sqrt((p.x - x) ** 2 + (p.y - y) ** 2);
  if (d < radius) hurtPlayer(sim, damage * (1 - (0.6 * d) / radius), Cause.Blast, angleTo(p.x - x, p.y - y));
  for (const q of s.people) if ((q.x - x) ** 2 + (q.y - y) ** 2 < radius * radius) hurtPerson(sim, q, damage * 0.5);
  blastEdges(sim, x, y, radius, toWalls);
  for (const st of s.structures)
    if (st && (st.x * 16 + 8 - x) ** 2 + (st.y * 16 + 8 - y) ** 2 < (radius + 8) ** 2)
      hurtStructure(sim, st, toWalls);
}

function angleTo(dx: number, dy: number): number {
  // Only used for pushes; a rough octant would do, but this keeps bodies flying the right way.
  const l = Math.sqrt(dx * dx + dy * dy) || 1;
  const a = dx / l;
  const b = dy / l;
  const t = b >= 0 ? 1 - a : 3 + a;
  return (t * PI) / 2;
}
