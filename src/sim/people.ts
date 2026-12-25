import { MORALE, type Role } from '../data/people.ts';
import { TICKS } from '../data/game.ts';
import { HEART, NAMED, PACE, TABLE, WHO } from '../data/who.ts';
import { Ev } from './bus.ts';
import { raiseBites } from './people/ask.ts';
import { feelWounds, fever } from './people/bite.ts';
import { countRaid, hitOut, threat } from './people/danger.ts';
import { peopleDeeds, reply, sendAway } from './people/deeds.ts';
import { sendOff, stayAway, whyNot } from './people/errand.ts';
import { beCarried, follow, markTrail, ride, wait } from './people/follow.ts';
import { scare } from './people/hearts.ts';
import { shareBeds, survey } from './people/home.ts';
import { handsFor } from './people/labour.ts';
import { live } from './people/live.ts';
import { hearthOf, mindOf, type Hearth, type Mind } from './people/mind.ts';
import { keepWatch, lightsOut, lookIntoChest, morning, supper } from './people/needs.ts';
import {
  bury,
  chalk,
  cheer,
  createPerson,
  fact,
  freshFace,
  house,
  isOut,
  isResident,
  LEAVING,
  nameKey,
  note,
  personById,
  RIDING,
} from './people/roster.ts';
import { listen } from './people/radio.ts';
import { remark } from './people/talk.ts';
import { makeRoom, passThrough } from './people/walk.ts';
import { say } from './say.ts';
import type { Sim, System } from './sim.ts';
import type { Person } from './state.ts';
import { isNight, Part, partOf, partProgress } from './time.ts';

export { isOpenRegion, jobNote, whyNot } from './people/errand.ts';
export { showPerson, type PersonView } from './people/view.ts';

/** Somebody lies on the road and cannot walk on. Returns his number, or -1 when everybody has been here already. */
export function addStranger(sim: Sim, x: number, y: number, bite: 0 | 1): number {
  const who = freshFace(sim);
  const p = who < 0 ? null : createPerson(sim, who, x, y);
  if (!p) return -1;
  p.hurt = true;
  p.bite = bite;
  p.biteDay = sim.s.day;
  return p.id;
}

/** The six who can be found in the town, each at the place that belongs to the trade. */
function settleTown(sim: Sim): void {
  for (let who = 0; who < NAMED; who++) {
    const role: Role = WHO[who].role;
    const spot = sim.world.spots.find(q => q.kind === `person:${role}`);
    if (spot) createPerson(sim, who, spot.x, spot.y, spot.angle);
  }
}

function act(sim: Sim, h: Hearth, p: Person, m: Mind, danger: boolean): void {
  switch (p.state) {
    case 'waiting':
      wait(sim, p, m);
      break;
    case 'follow':
      hitOut(sim, p, m);
      if (!passThrough(sim, h, p, m)) follow(sim, h, p, m, danger);
      break;
    case 'carried':
      if (p.region === RIDING) ride(sim, p, m);
      else beCarried(sim, p, m);
      break;
    case 'base':
      live(sim, h, p, m);
      break;
    case 'away':
      stayAway(sim, h, p, m);
      break;
    default:
      break;
  }
}

/** Supper, the look at the lamps, and what else the house does by the clock. */
function keepHouse(sim: Sim, h: Hearth): void {
  const { s } = sim;
  const second = s.tick % TICKS;
  if (second === 0) {
    shareBeds(sim, h);
    listen(sim);
    if (isNight(s)) keepWatch(sim);
  } else if (second === 20) remark(sim);
  else if (second === 40) raiseBites(sim);
  if (partOf(s.t) !== Part.Dusk) return;
  if (house(s, 'warned') !== s.day) lookIntoChest(sim);
  if (house(s, 'supper') !== s.day && partProgress(s) >= TABLE.supper) supper(sim);
}

/** A new day: the dead are carried out, everybody weighs the night and thinks about today's work anew. */
function dawn(sim: Sim): void {
  const { s } = sim;
  const h = hearthOf(sim);
  survey(sim, h);
  for (const p of s.people) {
    if (p.state === 'dead') bury(p);
    const m = h.minds[p.id];
    if (!m) continue;
    m.job = m.skip = -1;
    m.worked = m.fails = 0;
    m.moving = false;
  }
  morning(sim, h, p => sendOff(p, mindOf(h, p)));
}

/** Somebody died or left for good. */
function mourn(sim: Sim, e: number): void {
  const { s, bus } = sim;
  const p = personById(s, bus.a(e));
  if (!p) return;
  const died = bus.b(e) === 0;
  const lived = fact(s, p, 'home') > 0;
  if (s.player.carrying === p.id) s.player.carrying = -1;
  if (died) {
    // Those who turned or faded away have been mentioned already, and no body is left of them.
    const quiet = fact(s, p, 'lies') < 0;
    if (!quiet) {
      note(s, p, 'lies', s.day);
      say(sim, lived ? 'people.died' : 'people.diedOut', { name: nameKey(p) });
    }
    if (lived) {
      s.base.wall.push({ who: p.who, role: p.role, day: s.day });
      chalk(s, 'died', s.day);
    }
  }
  if (!lived) return;
  for (const q of s.people) {
    if (q === p || !isResident(q)) continue;
    cheer(s, q, died ? MORALE.death : HEART.farewell);
    scare(sim, q, 'losing');
    if (died) scare(sim, q, 'tooLate');
  }
}

/** Everybody the player can find, bring home and live with. */
export const people: System = {
  name: 'people',
  init(sim, fresh) {
    if (fresh) settleTown(sim);
  },
  step(sim) {
    const { s } = sim;
    if (s.people.length === 0) return;
    const h = hearthOf(sim);
    survey(sim, h);
    markTrail(sim, h);
    if (s.tick % 15 === 0) countRaid(sim, h);
    const danger = s.people.some(p => p.state === 'follow' && threat(sim, p, PACE.danger) >= 0);
    // Whoever dies or arrives while this runs does not disturb it: nobody is ever taken off the list.
    for (const p of s.people) {
      if (p.state === 'dead' || p.state === 'gone') continue;
      const m = mindOf(h, p);
      if (p.state === 'base' || p.state === 'follow') feelWounds(sim, p, m);
      else m.hp = p.hp;
      if (p.bite !== 0 && p.state !== 'away') fever(sim, p, m);
      act(sim, h, p, m, danger);
    }
    makeRoom(sim, h);
    keepHouse(sim, h);
  },
  on: {
    [Ev.Phase](sim, e) {
      const part = sim.bus.a(e);
      if (part === Part.Dawn) dawn(sim);
      else if (part === Part.Night) lightsOut(sim.s);
    },
    [Ev.Generator](sim, e) {
      if (sim.bus.a(e) === 0 && isNight(sim.s)) chalk(sim.s, 'dry', 1);
    },
    [Ev.Joined](sim, e) {
      const p = personById(sim.s, sim.bus.a(e));
      if (!p) return;
      note(sim.s, p, 'hands', handsFor(sim.s));
      shareBeds(sim, hearthOf(sim));
    },
    [Ev.Lost]: mourn,
  },
  commands: {
    job(sim, { person, job, region = 0 }) {
      const { s } = sim;
      const p = personById(s, person);
      if (!p || !isResident(p) || p.region === LEAVING) return;
      const why = whyNot(sim, p, job, region);
      if (why) {
        say(sim, why);
        return;
      }
      p.job = job;
      const m = mindOf(hearthOf(sim), p);
      m.job = m.skip = -1;
      m.fails = 0;
      m.moving = m.errand = false;
      // Whoever is out there finishes the day first; until then the region is where he is.
      if (isOut(s, p)) note(s, p, 'next', region);
      else p.region = job === 'scavenge' ? region : 0;
    },
    dismiss(sim, { person }) {
      const p = personById(sim.s, person);
      if (p) sendAway(sim, p);
    },
    answer(sim, { choice }) {
      reply(sim, choice);
    },
  },
  deeds: peopleDeeds,
};
