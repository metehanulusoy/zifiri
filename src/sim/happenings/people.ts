import { hash2f } from '../../core/rng.ts';
import { CALL, STRANGER } from '../../data/happenings.ts';
import { NAMED, WHO } from '../../data/who.ts';
import { DAY } from '../../data/game.ts';
import { TILE, type Building } from '../../world/grid.ts';
import { makeStack } from '../bag.ts';
import { Ev } from '../bus.ts';
import { isFree } from '../collide.ts';
import { layDown } from '../economy/drops.ts';
import { Who } from '../gridmap.ts';
import { createPerson } from '../people/roster.ts';
import { say } from '../say.ts';
import type { Sim } from '../sim.ts';
import type { GameState, Person } from '../state.ts';
import { DT } from '../time.ts';
import type { Kind } from './kinds.ts';
import { dice, Stage, ticks, type Entry } from './plan.ts';
import { dangerOf, isLinked, near, openPlace, regionName, regionOf, sendGroup, tileOf } from './place.ts';

/** People waiting for help stop waiting when it grows dark. */
const EVENING = DAY.dawn + DAY.day + ticks(20);

/** A traveller nobody has met yet; the seed decides who it is, not the player. */
function face(s: GameState, salt: number): number {
  let best = -1;
  let score = Infinity;
  for (let who = NAMED; who < WHO.length; who++) {
    if (s.people.some(p => p.who === who)) continue;
    const v = hash2f(salt, who, s.seed);
    if (v >= score) continue;
    score = v;
    best = who;
  }
  return best;
}

/** Lays somebody down who waits to be carried or led home. From here on the people system looks after him. */
function layPerson(sim: Sim, x: number, y: number, hurt: boolean, bite: boolean): Person | null {
  const who = face(sim.s, sim.s.day);
  const p = who < 0 ? null : createPerson(sim, who, x, y);
  if (!p) return null;
  p.hurt = hurt;
  if (hurt) p.hp = Math.round(p.hp * 0.4);
  if (bite) {
    p.bite = 1;
    p.biteDay = sim.s.day;
  }
  return p;
}

const waiting = (sim: Sim, id: number): Person | null => {
  const p = sim.s.people[id];
  return p?.state === 'waiting' ? p : null;
};

/** n of both kinds holds the person's id + 1 in its lower part, and some marks above it. */
const SEEN = 1024;
const TRAP = 2048;
const personIn = (e: Entry): number => (e.n % SEEN) - 1;

function leave(sim: Sim, e: Entry, key: string): void {
  const p = waiting(sim, personIn(e));
  e.state = Stage.Over;
  if (!p) return;
  p.state = 'gone';
  say(sim, key);
}

export const stranger: Kind = {
  place(sim, e) {
    const { s, world } = sim;
    const { base } = s;
    const safe = (x: number, y: number): boolean => dangerOf(world, x, y) <= 2;
    // Preferably with his back against a wall.
    const wall = (x: number, y: number): boolean =>
      [1, -1].some(
        d => world.building[tileOf(x + d * TILE, y)] !== 0 || world.building[tileOf(x, y + d * TILE)] !== 0,
      );
    const salt = s.day * 8 + 3;
    const at =
      openPlace(sim, base.x, base.y, 480, 1100, salt, (x, y) => safe(x, y) && wall(x, y)) ??
      openPlace(sim, base.x, base.y, 480, 1300, salt, safe);
    if (!at) return false;
    e.x = at.x;
    e.y = at.y;
    return true;
  },
  warn(sim, e) {
    say(sim, 'event.stranger.warn', { region: regionName(sim, e.x, e.y) });
    return true;
  },
  begin(sim, e) {
    const p = layPerson(sim, e.x, e.y, true, dice(sim.s, 'stranger', 1) < STRANGER.bite);
    if (p) e.n = p.id + 1;
    else e.state = Stage.Over;
  },
  step(sim, e) {
    const { s } = sim;
    if (e.state !== Stage.Acting || s.tick % 15 !== 0) return;
    const p = waiting(sim, personIn(e));
    if (!p) e.state = Stage.Over;
    else if (s.t > EVENING) leave(sim, e, 'event.stranger.gone');
    else if (e.n < SEEN && near(p, s.player.x, s.player.y, 80)) {
      // Whoever looks closely can tell. The notebook only says where to look, or it would give the bite away.
      e.n += SEEN;
      say(sim, p.bite === 1 ? 'event.stranger.sick' : 'event.stranger.well');
    }
  },
  end(sim, e) {
    leave(sim, e, 'event.stranger.gone');
  },
};

/** A place to sit inside a house that can be reached, or null. */
function inside(sim: Sim, b: Building): { x: number; y: number } | null {
  for (let k = 0; k < 24; k++) {
    const x = (b.x + 1 + hash2f(b.id, k, sim.s.seed) * (b.w - 2)) * TILE;
    const y = (b.y + 1 + hash2f(b.id, k + 50, sim.s.seed) * (b.l - 2)) * TILE;
    if (sim.world.building[tileOf(x, y)] === b.id && isFree(sim, x, y, 6, Who.Friend) && isLinked(sim, x, y))
      return { x: Math.round(x), y: Math.round(y) };
  }
  return null;
}

/** Text and region of the call, for the message and for the radio. */
export function callText(sim: Sim, e: Entry): string {
  const kind = (e.n & TRAP) !== 0 ? 'trap' : 'true';
  return `event.call.${kind}.${dice(sim.s, 'call', 2) < 0.5 ? 0 : 1}`;
}

/** Somebody has to be able to hear it. */
export const hasRadio = (s: GameState): boolean => s.structures.some(st => st?.kind === 'radio' && st.powered);

export const call: Kind = {
  place(sim, e) {
    const { s, world } = sim;
    const { base } = s;
    const houses = world.buildings
      .filter(b => {
        const x = (b.x + b.w / 2) * TILE;
        const y = (b.y + b.l / 2) * TILE;
        const region = regionOf(world, x, y);
        return (region === 'houses' || region === 'market') && !near(base, x, y, 500) && near(base, x, y, 2000);
      })
      .sort((a, b) => hash2f(a.id, s.day, s.seed) - hash2f(b.id, s.day, s.seed));
    for (const b of houses.slice(0, 12)) {
      const at = inside(sim, b);
      if (!at) continue;
      e.x = at.x;
      e.y = at.y;
      e.n = dice(s, 'call', 1) < CALL.true ? 0 : TRAP;
      return true;
    }
    return false;
  },
  warn(sim, e) {
    const region = regionName(sim, e.x, e.y);
    say(sim, hasRadio(sim.s) ? callText(sim, e) : 'event.call.light', { region });
    if (hasRadio(sim.s)) sim.bus.emit(Ev.Radio, sim.s.base.x, sim.s.base.y);
    return true;
  },
  begin(sim, e) {
    if ((e.n & TRAP) !== 0) {
      for (const [id, n] of CALL.thanks) layDown(sim, e.x, e.y, makeStack(id, n));
      return;
    }
    const p = layPerson(sim, e.x, e.y, callText(sim, e).endsWith('1'), false);
    if (p) e.n += p.id + 1;
    else e.state = Stage.Over;
    const life = (EVENING - sim.s.t) * DT;
    if (life > 0) sim.s.patches.push({ kind: 'candle', x: e.x, y: e.y - 10, radius: 4, t: life, total: life });
  },
  step(sim, e) {
    const { s } = sim;
    const { player: p } = s;
    if (e.state !== Stage.Acting || s.tick % 10 !== 0) return;
    const trap = (e.n & TRAP) !== 0;
    if (s.t > EVENING) {
      if (trap) e.state = Stage.Over;
      else leave(sim, e, 'event.call.over');
      return;
    }
    if (!trap && !waiting(sim, personIn(e))) {
      e.state = Stage.Over;
      return;
    }
    if ((e.n & SEEN) !== 0 || !near(e, p.x, p.y, trap ? CALL.near : 90)) return;
    e.n += SEEN;
    if (!trap) {
      say(sim, 'event.call.someone');
      return;
    }
    // The crickets stop first. Whoever leaves at once meets nobody.
    sim.bus.emit(Ev.Hush, e.x, e.y);
    say(sim, 'event.call.nobody');
    sendGroup(sim, e, CALL.from, CALL.group);
    e.state = Stage.Over;
  },
  end(sim, e) {
    if ((e.n & TRAP) === 0) leave(sim, e, 'event.call.over');
  },
};
