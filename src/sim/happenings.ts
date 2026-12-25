import { DAY, TICKS } from '../data/game.ts';
import { HAPPENING, type Happening } from '../data/happenings.ts';
import type { SkillId } from '../data/skills.ts';
import { hasSkill } from './bag.ts';
import { Ev } from './bus.ts';
import { birds, dog, dogDeed } from './happenings/beasts.ts';
import { closeJobs, jobDeed, postJobs } from './happenings/board.ts';
import { horde } from './happenings/horde.ts';
import type { Kind } from './happenings/kinds.ts';
import { fire, fog, fuse } from './happenings/night.ts';
import { omen } from './happenings/omen.ts';
import { call, stranger } from './happenings/people.ts';
import { calendarOf, ensureCalendar, entry, hourOf, Stage, ticks, type Entry } from './happenings/plan.ts';
import { answerSafe, safe, safeDeed } from './happenings/safe.ts';
import { aid, aidDeed, helicopter } from './happenings/sky.ts';
import { trade, tradeDeed, trader } from './happenings/trader.ts';
import { say } from './say.ts';
import type { Sim, System } from './sim.ts';
import { isFinal, Part } from './time.ts';

/** Brings the pedlar to the door every noon. */
const DAILY: SkillId = 'merchantFriend';

/** The morning before a flight the old radio of the fire station picks up its plan. */
const EVE = 'eve';
const eve: Kind = {
  warn(sim) {
    say(sim, 'event.helicopter.eve');
    return true;
  },
  begin(_sim, e) {
    e.state = Stage.Over;
  },
};

const KINDS: Record<Happening | typeof EVE, Kind> = {
  helicopter,
  aid,
  trader,
  stranger,
  fuse,
  fog,
  horde,
  call,
  safe,
  fire,
  dog,
  birds,
  eve,
};

const kindOf = (e: Entry): Kind | undefined => (KINDS as Record<string, Kind | undefined>)[e.kind];

/** Ticks of warning. */
const leadOf = (e: Entry): number => ticks(e.kind === EVE ? 0 : HAPPENING[e.kind as Happening].lead);

function plan(sim: Sim, kind: Happening | typeof EVE, at: number): void {
  const { events } = sim.s.story;
  if (entry(sim.s, kind)) return;
  const e: Entry = { kind, at, state: Stage.Planned, x: 0, y: 0, n: 0 };
  if (KINDS[kind].place?.(sim, e) !== false) events.push(e);
}

/** Whoever knows the pedlar well gets his visit at the next noon already, be it on the day the skill is learnt. */
function mindFriend(sim: Sim): void {
  const { s } = sim;
  if (s.story.flags.planned !== s.day || !hasSkill(s, DAILY)) return;
  const at = hourOf(s, 'trader');
  if (s.t < at - ticks(HAPPENING.trader.lead)) plan(sim, 'trader', at);
}

/** Closes the old day and lays out the new one. */
function planDay(sim: Sim): void {
  const { s } = sim;
  const { story, day } = s;
  // The story is over on the morning after its last night.
  if (story.flags.planned === day || (day > DAY.storyDays && s.mode !== 'endless')) return;
  story.flags.planned = day;
  story.events = story.events.filter(e => {
    const kind = kindOf(e);
    if (kind?.stays?.(e)) return true;
    if (e.state === Stage.Told || e.state === Stage.Acting) kind?.end?.(sim, e);
    return false;
  });

  ensureCalendar(sim, day);
  for (const kind of calendarOf(s, day)) plan(sim, kind, hourOf(s, kind));
  mindFriend(sim);
  if (!isFinal(s)) {
    ensureCalendar(sim, day + 1);
    if (calendarOf(s, day + 1).includes('helicopter')) plan(sim, EVE, ticks(45));
  }
  postJobs(sim);
}

/** Warn, act, go on, end: the same for all of them. */
function turn(sim: Sim, e: Entry): void {
  const kind = kindOf(e);
  const { s } = sim;
  if (!kind || e.state === Stage.Over) return;
  if (e.state === Stage.Planned) {
    const lead = leadOf(e);
    if (s.t < e.at - lead) return;
    const told = kind.warn(sim, e);
    if (told === 'wait') return;
    if (!told) {
      e.state = Stage.Over;
      return;
    }
    // Whoever heard of it late, because he slept or lay unconscious, still gets the full time.
    e.at = Math.max(e.at, s.t + lead);
    e.state = Stage.Told;
    if (s.player.mode === 'sleep') sim.later.push({ type: 'wake' });
  } else if (e.state === Stage.Told && s.t >= e.at) {
    e.state = Stage.Acting;
    kind.begin(sim, e);
  }
  kind.step?.(sim, e);
}

/** The tick of the day at the last look, to notice when time has jumped ahead. */
const clock = { sim: null as Sim | null, t: 0 };

/** After waking up from a death hours have passed: what was announced before that is announced time again. */
function mindJumps(sim: Sim): void {
  const { s } = sim;
  if (clock.sim === sim && s.t > clock.t + 1)
    for (const e of s.story.events) if (kindOf(e) && e.state === Stage.Told) e.at = Math.max(e.at, s.t + leadOf(e));
  clock.sim = sim;
  clock.t = s.t;
}

/** What the day brings besides the ordinary: twelve kinds of happenings and the jobs on the board. */
export const happenings: System = {
  name: 'happenings',
  init(sim) {
    clock.sim = null;
    // Besides a new game this is for a story that goes on: nobody has laid out the morning after its last night.
    planDay(sim);
  },
  step(sim) {
    // Nothing begins while the screen is black.
    if (sim.s.player.mode === 'dead') return;
    mindJumps(sim);
    if (sim.s.tick % TICKS === 0) mindFriend(sim);
    const { events } = sim.s.story;
    for (let i = 0; i < events.length; i++) turn(sim, events[i]);
    omen(sim);
  },
  on: {
    [Ev.Phase](sim, e) {
      const part = sim.bus.a(e);
      if (part === Part.Dawn) planDay(sim);
      else if (part === Part.Dusk) closeJobs(sim);
    },
  },
  commands: {
    answer(sim, { choice }) {
      if (sim.s.dialog?.kind === 'safe') answerSafe(sim, choice);
    },
    trade(sim, { give, take }) {
      trade(sim, give, take);
    },
  },
  deeds: [jobDeed, aidDeed, tradeDeed, dogDeed, safeDeed],
};
