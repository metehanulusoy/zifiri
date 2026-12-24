import { angleDiff, datan2, dcos, dsin, PI, turnTo } from '../../core/dmath.ts';
import { ANIMALS, CAT, HERDS, type AnimalDef } from '../../data/nature.ts';
import { contact, settle } from '../collide.ts';
import { openLine } from '../reach.ts';
import type { Sim } from '../sim.ts';
import { DT } from '../time.ts';
import { between, passes, roll, type Animal, type Pool } from './pool.ts';

/** Turns to try when something is in the way, the best first. */
const TURNS = [0, 0.45, -0.45, 0.95, -0.95, 1.6, -1.6, 2.4, -2.4];

/** Runs from a point: sets the direction of flight around walls and trees. */
export function flee(sim: Sim, pool: Pool, a: Animal, x: number, y: number): void {
  const def = ANIMALS[a.kind];
  if (a.fear <= 0) a.fear = between(pool, a, def.flee);
  // Rabbits double back, the others run straight.
  const jitter = (roll(pool, a) - 0.5) * (a.kind === 'rabbit' ? 1.6 : 0.5);
  const away = datan2(a.y - y, a.x - x) + jitter;
  const turn = TURNS.find(t => isOpen(sim, a, def, away + t));
  const to = turn === undefined ? a.angle + PI : away + turn;
  a.toX = a.x + dcos(to) * 60;
  a.toY = a.y + dsin(to) * 60;
}

function isOpen(sim: Sim, a: Animal, def: AnimalDef, angle: number): boolean {
  const far = 38;
  const x = a.x + dcos(angle) * far;
  const y = a.y + dsin(angle) * far;
  return openLine(sim, a.x, a.y, x, y, passes(a.kind), def.radius);
}

/** Finds the next place to potter to: near home, and for a cat now and then a friendly pair of boots. */
function chooseGoal(sim: Sim, pool: Pool, a: Animal, def: AnimalDef): boolean {
  const { player: p } = sim.s;
  if (a.kind === 'cat' && p.mode !== 'dead' && p.vehicle < 0 && roll(pool, a) < CAT.trust) {
    const dx = a.x - p.x;
    const dy = a.y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > CAT.close + 6 && d < CAT.curious && p.vx * p.vx + p.vy * p.vy < 100) {
      a.toX = p.x + (dx / d) * CAT.close;
      a.toY = p.y + (dy / d) * CAT.close;
      if (openLine(sim, a.x, a.y, a.toX, a.toY, passes(a.kind), def.radius)) return true;
    }
  }
  const hx = a.homeX - a.x;
  const hy = a.homeY - a.y;
  const lost = Math.sqrt(hx * hx + hy * hy) > def.roam;
  for (let k = 0; k < 4; k++) {
    const side = roll(pool, a) * 2 - 1;
    const angle = lost ? datan2(hy, hx) + side * 0.9 : side * PI;
    const far = def.roam * (0.2 + 0.5 * roll(pool, a));
    a.toX = a.x + dcos(angle) * far;
    a.toY = a.y + dsin(angle) * far;
    if (openLine(sim, a.x, a.y, a.toX, a.toY, passes(a.kind), def.radius)) return true;
  }
  return false;
}

function settleDown(pool: Pool, a: Animal, def: AnimalDef): void {
  a.rest = between(pool, a, def.rest);
  a.z = 0;
  const r = roll(pool, a);
  if (a.kind === 'cat') a.stance = r < 0.5 ? 'sit' : r < 0.75 ? 'lie' : 'stand';
  else a.stance = r < 0.65 ? 'feed' : 'stand';
}

/** One step along its nose. Returns how much of it came off: 1 in the open, 0 head-on against a wall. */
function advance(sim: Sim, a: Animal, def: AnimalDef, speed: number): number {
  const step = speed * DT;
  const x = a.x + dcos(a.angle) * step;
  const y = a.y + dsin(a.angle) * step;
  settle(sim, x, y, def.radius, passes(a.kind));
  const dx = contact.x - a.x;
  const dy = contact.y - a.y;
  a.x = contact.x;
  a.y = contact.y;
  const made = Math.sqrt(dx * dx + dy * dy);
  a.phase += made / def.stride;
  return made / step;
}

/** Four pictures make a leap. */
const leap = (a: Animal, height: number): number => height * dsin((a.phase / 4 - Math.floor(a.phase / 4)) * PI);

/** One tick of an animal on its feet. */
export function stepGround(sim: Sim, pool: Pool, a: Animal): void {
  const def = ANIMALS[a.kind];
  if (a.rest > 0 && a.fear <= 0) {
    a.rest -= DT;
    if (a.rest <= 0 && !chooseGoal(sim, pool, a, def)) settleDown(pool, a, def);
    return;
  }
  const runs = a.fear > 0;
  if (runs) {
    a.fear -= DT;
    if (a.fear <= 0) {
      // Safe for now: stop, look back, and go home later.
      a.fear = 0;
      a.z = 0;
      a.rest = 1 + roll(pool, a);
      a.stance = 'stand';
      return;
    }
  }
  const dx = a.toX - a.x;
  const dy = a.toY - a.y;
  const near = dx * dx + dy * dy < 16;
  if (near && !runs) {
    settleDown(pool, a, def);
    return;
  }
  const want = datan2(dy, dx);
  if (!near) a.angle = turnTo(a.angle, want, HERDS.turn * DT);
  const hurt = a.hp < def.hp ? HERDS.limp : 1;
  // Nobody runs at full speed through a sharp turn.
  const off = Math.abs(angleDiff(a.angle, want));
  const sharp = off > 1 ? 0.45 : 1;
  const made = advance(sim, a, def, (runs ? def.run : def.walk) * hurt * sharp);
  a.stance = runs ? 'run' : 'walk';
  a.z = leap(a, def.leap[runs ? 1 : 0]);
  if (contact.edge < 0 && !contact.solid) return;
  // Grazing something, or still turning away from it, is no reason to end a walk.
  if (!runs && off < 0.01 && made < 0.5) settleDown(pool, a, def);
  if (runs && !isOpen(sim, a, def, a.angle)) flee(sim, pool, a, a.x + dcos(a.angle) * 20, a.y + dsin(a.angle) * 20);
}
