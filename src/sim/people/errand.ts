import { datan2, dcos, dsin } from '../../core/dmath.ts';
import { PEOPLE, type Job } from '../../data/people.ts';
import { POPULATION, REGION_KEYS, REGIONS } from '../../data/regions.ts';
import { BITE, LABOUR, LINES, PACE } from '../../data/who.ts';
import { MAP, SIZE, TILE } from '../../world/grid.ts';
import { isFree } from '../collide.ts';
import { haul } from '../economy/haul.ts';
import { Who } from '../gridmap.ts';
import { say, tally } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Person } from '../state.ts';
import { DT, isNight, Part, partOf } from '../time.ts';
import { infect, tellBite } from './bite.ts';
import { scare } from './hearts.ts';
import { spotAt } from './home.ts';
import type { Hearth, Mind } from './mind.ts';
import { Bite, fact, isAtHome, isFit, isOut, isResident, LEAVING, moveOut, nameKey, note } from './roster.ts';
import { putAway } from './stores.ts';
import { paceOf, putAt, walkTo } from './walk.ts';

/** Can somebody be sent to this region today? Numbers as in World.region. */
export function isOpenRegion(sim: Sim, region: number): boolean {
  const key = REGION_KEYS[region - 1];
  if (!key || REGIONS[key].danger === 0) return false;
  if (key === 'lab' && sim.s.day < POPULATION.labOpens) return false;
  return sim.world.areas.some(a => a.key === key);
}

/** Why somebody cannot take a job, as a text key; empty when he can. */
export function whyNot(sim: Sim, p: Person, job: Job, region = 0): string {
  if (p.bite === Bite.Shut) return 'people.why.backRoom';
  if (job === 'rest') return '';
  if (p.hurt) return 'people.why.hurt';
  if (job !== 'scavenge') return '';
  if (region <= 0) return 'people.why.place';
  return isOpenRegion(sim, region) ? '' : 'people.why.region';
}

/** A word about when the job begins, as a text key; empty when it has begun. */
export function jobNote(sim: Sim, p: Person): string {
  const { s } = sim;
  if (p.state === 'away') return 'people.why.away';
  const out = fact(s, p, 'out') === s.day;
  return p.job === 'scavenge' && !out && s.t > LABOUR.leaveBefore ? 'people.why.late' : '';
}

/** Middle of a region in pixels, or the bed when the town has no such place. */
function middleOf(sim: Sim, region: number): { x: number; y: number } {
  const a = sim.world.areas.find(q => q.key === REGION_KEYS[region - 1]);
  return a ? { x: (a.x + a.w / 2) * TILE, y: (a.y + a.l / 2) * TILE } : sim.s.base;
}

/** Open ground out of the player's sight, as far as possible in the direction of a point. */
export function outside(sim: Sim, x: number, y: number): { x: number; y: number } | null {
  const { base, player } = sim.s;
  const ahead = datan2(y - base.y, x - base.x);
  for (const r of [300, 360, 420])
    for (let k = 0; k < 14; k++) {
      const a = ahead + Math.ceil(k / 2) * (k & 1 ? 0.45 : -0.45);
      const px = base.x + dcos(a) * r;
      const py = base.y + dsin(a) * r;
      if (px < 24 || py < 24 || px > SIZE - 24 || py > SIZE - 24) continue;
      if ((px - player.x) ** 2 + (py - player.y) ** 2 < PACE.leave ** 2) continue;
      if (sim.world.building[Math.floor(py / TILE) * MAP + Math.floor(px / TILE)] !== 0) continue;
      if (isFree(sim, px, py, PACE.radius, Who.Friend)) return { x: px, y: py };
    }
  return null;
}

const awayFrom = (s: GameState, p: Person): number => Math.sqrt((s.player.x - p.x) ** 2 + (s.player.y - p.y) ** 2);

/** Walks off until nobody can see him any more. Returns true when that is the case. */
function vanishes(sim: Sim, h: Hearth, p: Person, m: Mind): boolean {
  const { s } = sim;
  if (!m.errand) {
    m.errand = true;
    m.timer = LABOUR.patience;
    const goal =
      p.region > 0 ? middleOf(sim, p.region) : { x: s.base.x * 2 - s.player.x, y: s.base.y * 2 - s.player.y };
    const at = outside(sim, goal.x, goal.y);
    p.tx = at ? at.x : p.x;
    p.ty = at ? at.y : p.y;
    if (!at) m.timer = 3;
  }
  m.doing = 'stand';
  m.timer -= DT;
  const there = walkTo(sim, h, p, m, p.tx, p.ty, paceOf(p, false), 8);
  return there || m.timer <= 0 || awayFrom(s, p) > PACE.leave;
}

/** Somebody who has had enough, or was sent away, walks out of the house and of the story. */
export function leave(sim: Sim, h: Hearth, p: Person, m: Mind): void {
  if (!vanishes(sim, h, p, m)) return;
  p.region = 0;
  m.errand = false;
  moveOut(sim, p);
}

export function sendOff(p: Person, m: Mind): void {
  p.region = LEAVING;
  m.errand = false;
}

function canSetOut(sim: Sim, p: Person): boolean {
  const { s } = sim;
  return (
    partOf(s.t) === Part.Day &&
    s.t <= LABOUR.leaveBefore &&
    isFit(p) &&
    fact(s, p, 'out') !== s.day &&
    whyNot(sim, p, 'scavenge', p.region) === ''
  );
}

/** Going alone is what some fear most. Company to the same place helps. */
function goodbye(sim: Sim, p: Person): void {
  const { s } = sim;
  say(sim, 'people.setOut', { name: nameKey(p), region: `@region.${REGION_KEYS[p.region - 1]}` });
  if (!s.people.some(q => q !== p && isResident(q) && q.job === 'scavenge' && q.region === p.region && isFit(q)))
    scare(sim, p, 'alone');
}

/** Off to a region in the morning, home again at dusk. Returns true while that keeps somebody busy. */
export function errand(sim: Sim, h: Hearth, p: Person, m: Mind): boolean {
  const { s } = sim;
  if (isOut(s, p)) {
    comeHome(sim, h, p, m);
    return true;
  }
  if (p.job !== 'scavenge' || !canSetOut(sim, p)) {
    m.errand = false;
    return false;
  }
  if (!m.errand) goodbye(sim, p);
  if (!vanishes(sim, h, p, m)) return true;
  const at = middleOf(sim, p.region);
  p.state = 'away';
  note(s, p, 'out', s.day);
  putAt(p, m, at.x, at.y);
  m.errand = false;
  return true;
}

/** Out there until dusk. What happened on the way shows when he comes back. */
export function stayAway(sim: Sim, h: Hearth, p: Person, m: Mind): void {
  const { s, rng } = sim;
  if (fact(s, p, 'out') === s.day && partOf(s.t) < Part.Dusk) return;
  const danger = REGIONS[REGION_KEYS[p.region - 1]]?.danger ?? 0;
  if (danger > 0 && rng.story.chance(PEOPLE.hurt[danger])) {
    p.hp = Math.max(LABOUR.least, p.hp - LABOUR.wound);
    p.hurt = true;
    if (rng.story.chance(BITE.scavenger)) infect(sim, p);
  }
  m.hp = p.hp;
  p.state = 'base';
  m.errand = false;
  const near = (s.player.x - s.base.x) ** 2 + (s.player.y - s.base.y) ** 2 < (PACE.leave * 2) ** 2;
  const at = near && !isNight(s) ? outside(sim, p.x, p.y) : null;
  if (at) putAt(p, m, at.x, at.y);
  else arrive(sim, h, p, m);
}

/** The last steps home, with a full bag. */
function comeHome(sim: Sim, h: Hearth, p: Person, m: Mind): void {
  const { s } = sim;
  if (!m.errand) {
    m.errand = true;
    m.timer = LABOUR.patience;
    const spot = spotAt(h, p.id * 7) ?? s.base;
    p.tx = spot.x;
    p.ty = spot.y;
  }
  m.doing = 'stand';
  m.timer -= DT;
  walkTo(sim, h, p, m, p.tx, p.ty, paceOf(p, true), 8);
  if (isAtHome(sim, p.x, p.y)) unload(sim, p, m);
  else if (m.timer <= 0 || isNight(s)) arrive(sim, h, p, m);
}

/** In the house at once, for when nobody is there to see it. */
function arrive(sim: Sim, h: Hearth, p: Person, m: Mind): void {
  const spot = spotAt(h, p.id * 7) ?? sim.s.base;
  putAt(p, m, spot.x, spot.y);
  unload(sim, p, m);
}

/** Danger plus two things from the region go into the chests, one more with good scouts. */
function unload(sim: Sim, p: Person, m: Mind): void {
  const { s } = sim;
  const key = REGION_KEYS[p.region - 1];
  let n = 0;
  if (key)
    for (const stack of haul(sim, key, REGIONS[key].danger + PEOPLE.scavengeBase)) {
      n += stack.n;
      putAway(sim, stack, p.x, p.y);
    }
  note(s, p, 'back', s.day);
  const next = fact(s, p, 'next');
  p.region = p.job === 'scavenge' ? next || p.region : 0;
  note(s, p, 'next', 0);
  m.errand = false;
  m.moving = false;
  m.timer = 0;
  tally(sim, 'hauls');
  say(sim, p.hurt ? 'people.backHurt' : 'people.back', { name: nameKey(p), n });
  if (p.biteDay === s.day) tellBite(sim, p);
}

/** Sent away by the player: a last word, and he goes. */
export function dismiss(sim: Sim, p: Person, m: Mind): void {
  if (!isResident(p) || p.region === LEAVING) return;
  say(sim, 'people.leaves', { name: nameKey(p), line: `@people.sent.${p.who % LINES.sent}` });
  // Whoever is out there hears about it on the way and does not come back.
  if (p.state === 'away') moveOut(sim, p);
  else sendOff(p, m);
}
