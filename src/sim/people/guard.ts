import { datan2, dcos, dsin } from '../../core/dmath.ts';
import { PEOPLE } from '../../data/people.ts';
import { SKILLS } from '../../data/skills.ts';
import { TICKS } from '../../data/game.ts';
import { WEAPONS, WEAPON_IDS } from '../../data/weapons.ts';
import { WATCH } from '../../data/who.ts';
import { LIGHT_RULE } from '../../data/zombies.ts';
import { sees } from '../../world/cast.ts';
import { hasSkill } from '../bag.ts';
import { Ev, HitKind } from '../bus.ts';
import { By, hurtZombie } from '../hurt.ts';
import { lightAt } from '../light.ts';
import { From, makeNoise } from '../noise.ts';
import type { Sim } from '../sim.ts';
import { ZState, type GameState, type Person } from '../state.ts';
import { DT, isNight, Part, partOf } from '../time.ts';
import { flee, lineUp, stepOut } from './danger.ts';
import { idle } from './home.ts';
import type { Hearth, Mind } from './mind.ts';
import { choosePost } from './posts.ts';
import { face, faceTo, paceOf, walkTo } from './walk.ts';

const PISTOL = WEAPON_IDS.indexOf('pistol');
const SNIPER = WEAPON_IDS.indexOf('sniper');
/** Pixels between the body and the end of the barrel. */
const BARREL = 12;

/** Weapon a guard holds, as its place in the list of weapons. */
export const gunOf = (p: Person): number => (p.role === 'marksman' ? SNIPER : PISTOL);

/** How far a guard shoots at something that stands in the light. */
export function guardRange(s: GameState, p: Person): number {
  const range = p.role === 'marksman' ? PEOPLE.marksmanRange : PEOPLE.guardRange;
  return range + (hasSkill(s, 'watchtower') ? SKILLS.watchtower.value : 0);
}

/** Guards are at their posts from dusk to dawn. */
export const isWatch = (s: GameState): boolean => partOf(s.t) >= Part.Dusk;

/** The nearest zombie this guard can make out, or -1. Darkness hides whatever is not close. */
function pick(sim: Sim, p: Person): number {
  const { s, world } = sim;
  const { zombies: z } = s;
  const night = isNight(s);
  const range = night ? guardRange(s, p) : Math.min(WATCH.dayRange, guardRange(s, p));
  let best = -1;
  let score = range * range;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0) continue;
    const dx = z.x[i] - p.x;
    const dy = z.y[i] - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 >= score) continue;
    // By day nobody wastes a shot that would only call more of them.
    if (!night && z.state[i] !== ZState.Chase && z.state[i] !== ZState.Attack) continue;
    if (d2 > WATCH.darkRange * WATCH.darkRange && lightAt(sim, z.x[i], z.y[i]) < LIGHT_RULE.dark) continue;
    if (!sees(world, p.x, p.y, z.x[i], z.y[i])) continue;
    score = d2;
    best = i;
  }
  return best;
}

function fire(sim: Sim, h: Hearth, p: Person, m: Mind, i: number): void {
  const { s, bus } = sim;
  const { zombies: z } = s;
  const x = z.x[i];
  const y = z.y[i];
  const angle = datan2(y - p.y, x - p.x);
  const best = p.role === 'marksman';
  const rate = best ? WATCH.marksmanRate : PEOPLE.guardRate;
  const gun = gunOf(p);
  p.angle = angle;
  p.cool = 1 / rate;
  m.struck = s.tick;
  bus.emit(Ev.Shot, p.x, p.y, gun, angle, 0, 1);
  bus.emit(Ev.Tracer, p.x + dcos(angle) * BARREL, p.y + dsin(angle) * BARREL, x, y, gun);
  // However many shoot, the street hears one gun a second.
  if (s.tick - h.loud >= WATCH.noise * TICKS) {
    h.loud = s.tick;
    makeNoise(sim, p.x, p.y, WEAPONS.pistol.noise, From.Weapon);
  }
  const damage = (best ? PEOPLE.marksmanDamage : PEOPLE.guardDamage) / rate;
  hurtZombie(sim, i, damage, HitKind.Bullet, angle, WATCH.push, By.Guard);
}

/** Looks out and shoots. Returns true while there is somebody to shoot at. */
export function aimAndFire(sim: Sim, h: Hearth, p: Person, m: Mind): boolean {
  const { zombies: z } = sim.s;
  p.cool = Math.max(0, p.cool - DT);
  m.scan -= DT;
  if (m.scan <= 0 || (m.target >= 0 && z.alive[m.target] === 0)) {
    m.scan = WATCH.look;
    m.target = pick(sim, p);
  }
  if (m.target < 0) return false;
  faceTo(p, z.x[m.target], z.y[m.target]);
  if (p.cool <= 0) fire(sim, h, p, m, m.target);
  return true;
}

/** Is the target so close that the next thing to come through the window is an arm? */
function isClose(sim: Sim, p: Person, m: Mind): boolean {
  const { zombies: z } = sim.s;
  const i = m.target;
  return i >= 0 && (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2 < WATCH.close ** 2;
}

/** Night duty: at the window or before the door, eyes outside, and a few steps back when they come too close. */
export function guard(sim: Sim, h: Hearth, p: Person, m: Mind): void {
  const { s } = sim;
  const run = paceOf(p, true);
  const shoots = aimAndFire(sim, h, p, m);
  const chased = flee(sim, h, p, m, run, WATCH.keep, 0);
  if (chased || h.raid.length > 0) {
    // They are in: no window is worth a life now. He keeps out of reach and shoots, on the run if he must.
    if (!chased && !stepOut(sim, p, m) && !shoots) lineUp(sim, h, p, m, run, guardRange(s, p));
    m.doing = 'guard';
    m.posted = -999;
    m.post = -1;
    return;
  }
  if (stepOut(sim, p, m)) {
    // Whoever spits can see him: away from the window until it has had its try.
    m.back = s.tick + WATCH.wait * TICKS;
    return;
  }
  const post = choosePost(sim, h, p, m);
  if (!post) {
    // Every window is taken: a reserve stands ready inside.
    idle(sim, h, p, m, paceOf(p, false));
    m.doing = 'guard';
    return;
  }
  m.doing = 'guard';
  if (shoots && isClose(sim, p, m)) m.back = s.tick + WATCH.wait * TICKS;
  const back = s.tick < m.back;
  const x = back ? post.bx : post.x;
  const y = back ? post.by : post.y;
  if ((x - p.x) ** 2 + (y - p.y) ** 2 > 9) {
    // Changing windows waits until nobody is in sight; falling back does not.
    if (!shoots || back || m.moving) m.moving = !walkTo(sim, h, p, m, x, y, run);
    return;
  }
  m.moving = false;
  if (!shoots) face(p, datan2(post.ny, post.nx));
}
