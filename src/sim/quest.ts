import { DAY } from '../data/game.ts';
import { QUEST_IDS, QUESTS, STEP, type QuestId } from '../data/quests.ts';
import { Ev } from './bus.ts';
import { traces } from './quest/chain.ts';
import { chooseEnding, lastDawn, tellLoss } from './quest/endings.ts';
import { teach } from './quest/lessons.ts';
import { noteDeed } from './quest/notes.ts';
import { plantDeed } from './quest/plant.ts';
import { listen, radioDeed } from './quest/radio.ts';
import { LOW, sleeperNear, STEPS, WANT, WON } from './quest/steps.ts';
import { labDeed, mindSamples, openLab, sampleDeed, towerDeed } from './quest/tower.ts';
import {
  currentQuest,
  DID,
  hasDone,
  isOpen,
  lessonNow,
  NIGHT,
  otherGoals,
  STORY,
  tipKey,
  WAITED,
} from './quest/view.ts';
import { say } from './say.ts';
import type { Sim, System } from './sim.ts';
import type { GameState } from './state.ts';
import { DT, isFinal, isNight, Part, partOf } from './time.ts';

const LAST = QUEST_IDS.indexOf('last');
const HOME = QUEST_IDS.indexOf('home');
/** Flag: the player has put the present goal in front himself. */
const CHOSEN = 'q.chosen';

/** Another goal comes to the front. What was learnt without a hint needs none later. */
function turnTo(s: GameState, quest: number): void {
  const { story } = s;
  story.quest = quest;
  delete story.flags[WAITED];
  delete story.flags[CHOSEN];
}

function cross(s: GameState, quest: number): void {
  s.story.flags[DID] = (s.story.flags[DID] ?? 0) | (1 << quest);
}

/** Lessons of the first day make no sense later, and on the last day there is only one goal. */
function isPast(s: GameState): boolean {
  const { quest } = s.story;
  if (isFinal(s)) return true;
  // Whoever is late learns one thing tonight: to hold the door.
  if (quest < NIGHT && isNight(s)) return true;
  // The night itself still counts on the morning after it.
  return s.day >= 2 && (quest < NIGHT || !s.story.flags[WON]);
}

/**
 * The first day goes step by step. One finished step per look, so that each of them gets its moment. Returns false
 * when it is over.
 */
function firstDay(sim: Sim): boolean {
  const { s } = sim;
  // By day somebody may have gone after something else. The evening calls him back.
  if (s.day === 1 && s.story.quest > NIGHT && partOf(s.t) >= Part.Dusk) turnTo(s, NIGHT);
  while (s.story.quest <= NIGHT) {
    const { player: p, story } = s;
    const step = STEPS[currentQuest(s)];
    const past = isPast(s);
    const did = step.done(sim);
    if (did) cross(s, story.quest);
    if (did && !past) {
      sim.bus.emit(Ev.Quest, p.x, p.y, story.quest);
      turnTo(s, story.quest + 1);
      return true;
    }
    if (!past && !step.skip?.(sim)) return true;
    turnTo(s, story.quest + 1);
  }
  return false;
}

/**
 * The goal for the screen: the present one as long as it can be done, then the next that can. A house full of people is
 * the work of many days, so it only comes to the front when nothing else is left, or when the player wants it there.
 */
function front(sim: Sim): number {
  const { s } = sim;
  const { quest, flags } = s.story;
  if (isFinal(s)) return LAST;
  const fits = (id: QuestId): boolean => !hasDone(s, id) && isOpen(sim, id);
  if (quest < LAST && (quest !== HOME || flags[CHOSEN]) && fits(QUEST_IDS[quest])) return quest;
  const from = quest < HOME ? STORY.indexOf(QUEST_IDS[quest]) + 1 : 0;
  const next = [...STORY.slice(from, -1), ...STORY.slice(0, from), STORY[STORY.length - 1]].find(fits);
  return next ? QUEST_IDS.indexOf(next) : s.mode === 'endless' ? LAST + 1 : LAST;
}

/** The story has no order of its own: whatever has been done counts at once, whichever goal is on the screen. */
function follow(sim: Sim): void {
  const { s } = sim;
  const done = STORY.find(id => !hasDone(s, id) && STEPS[id].done(sim));
  if (done) {
    const quest = QUEST_IDS.indexOf(done);
    cross(s, quest);
    // On the last day nobody is praised any more: there is only one thing left to do.
    if (!isFinal(s)) {
      sim.bus.emit(Ev.Quest, s.player.x, s.player.y, quest);
      if (quest !== s.story.quest) say(sim, 'event.goal.done', { goal: `@quest.${done}` });
    }
  }
  const to = front(sim);
  if (to !== s.story.quest) turnTo(s, to);
}

/** The player wants the star to stand over another goal. */
function choose(sim: Sim, quest: number): void {
  const { s } = sim;
  const id = QUEST_IDS[quest];
  if (!otherGoals(sim).includes(id)) return;
  turnTo(s, quest);
  s.story.flags[CHOSEN] = 1;
  // Whoever looks for somebody a second time wants one more.
  if (id === 'people') s.story.flags[WANT] = (s.player.stats.joined ?? 0) + 1;
  s.story.flags[DID] = (s.story.flags[DID] ?? 0) & ~(1 << quest);
}

/** Counts how long the player has been left to himself, and puts the hint away after it was read. */
function wait(sim: Sim): void {
  const { s } = sim;
  const { story } = s;
  const id = currentQuest(s);
  const key = tipKey(id);
  if (story.seen.includes(key) || lessonNow(s)) return;
  const { wait: patience, part } = QUESTS[id];
  const t = story.flags[WAITED] ?? 0;
  // The story can wait for the morning, a wave cannot.
  const early = s.day > 1 && s.t * DT < STEP.morning;
  const busy = STEPS[id].when?.(sim) === false || (part !== 'first' && (early || isNight(s)));
  // Once shown it stays for its time, even when the moment has passed.
  if (t < patience && busy) return;
  story.flags[WAITED] = t + STEP.every * DT;
  if (t + STEP.every * DT >= patience + STEP.shows) story.seen.push(key);
}

function dawn(sim: Sim): void {
  openLab(sim);
  mindSamples(sim);
}

/** Leads through the first day and the story, and knows how it ends. */
export const quest: System = {
  name: 'quest',
  init(sim, fresh) {
    if (fresh) openLab(sim);
  },
  step(sim) {
    const { s } = sim;
    if (s.tick % STEP.every !== 0 || s.player.mode === 'dead') return;
    const low = s.story.flags[LOW] ?? 0;
    if (s.player.crouch && low < STEP.low && sleeperNear(s)) s.story.flags[LOW] = low + STEP.every * DT;
    if (!firstDay(sim)) follow(sim);
    wait(sim);
    teach(sim);
  },
  on: {
    ...traces,
    [Ev.Phase](sim, e) {
      if (sim.bus.a(e) === Part.Dawn) dawn(sim);
    },
    [Ev.Lost](sim, e) {
      tellLoss(sim, sim.bus.a(e));
    },
    [Ev.NightWon](sim, e) {
      const night = sim.bus.a(e);
      sim.s.story.flags[WON] = night;
      if (night >= DAY.storyDays) lastDawn(sim, night);
    },
  },
  commands: {
    answer(sim, { choice }) {
      const { dialog } = sim.s;
      if (dialog?.kind === 'note' || dialog?.kind === 'radio') sim.s.dialog = null;
      else if (dialog?.kind === 'ending') chooseEnding(sim, choice);
    },
    goal: (sim, { quest }) => choose(sim, quest),
    radio: listen,
  },
  deeds: [noteDeed, radioDeed, towerDeed, sampleDeed, labDeed, plantDeed],
};
