import { LESSON_IDS, LESSONS, type LessonId } from '../../data/lessons.ts';
import { QUEST_IDS, QUESTS, STEP, type QuestDef, type QuestId } from '../../data/quests.ts';
import type { Sim } from '../sim.ts';
import type { GameState } from '../state.ts';
import { isNight, Part, partOf } from '../time.ts';
import { chores, isReady, type Chore } from './evening.ts';
import { STEPS } from './steps.ts';

/** Seconds the player has been looking at the current step without having done it. */
export const WAITED = 'q.wait';
/** One bit for every goal that was really reached. Others are passed over: the night falls, the last day begins. */
export const DID = 'q.did';

export const NIGHT = QUEST_IDS.indexOf('night');

/** The goals of the story lie between the first night and the last one. */
export const STORY: readonly QuestId[] = QUEST_IDS.slice(QUEST_IDS.indexOf('battery'), QUEST_IDS.indexOf('last'));

export const hasDone = (s: GameState, id: QuestId): boolean =>
  (((s.story.flags[DID] ?? 0) >> QUEST_IDS.indexOf(id)) & 1) === 1;

/** Can the player set about this goal of the story now? */
export function isOpen(sim: Sim, id: QuestId): boolean {
  const step = STEPS[id];
  return !step.skip?.(sim) && (!step.done(sim) || step.again?.(sim) === true);
}

export interface QuestView {
  id: QuestId;
  part: QuestDef['part'];
  /** Text key of the goal. */
  key: string;
  /** Text key of the hint while it is shown, otherwise empty. */
  tip: string;
  /** Action whose key belongs to the hint, empty without one. */
  action: string;
  /** The hint has nothing to do with the goal: something is being told for the first and only time. */
  aside: boolean;
  /** Where the goal lies in pixels, NaN when it has no place. */
  x: number;
  y: number;
  /** Progress, 0 of 0 when there is nothing to count. */
  have: number;
  need: number;
}

const view: QuestView = {
  id: 'move',
  part: 'first',
  key: '',
  tip: '',
  action: '',
  aside: false,
  x: NaN,
  y: NaN,
  have: 0,
  need: 0,
};

export const currentQuest = (s: GameState): QuestId => QUEST_IDS[Math.min(s.story.quest, QUEST_IDS.length - 1)];

export const tipKey = (id: QuestId): string => 'tip.' + id;

/** Flag: the number of the lesson that is being told, counted from 1; 0 for none. */
export const NOW = 'q.lesson';

export const lessonKey = (id: LessonId): string => 'tip.' + id;

/** The lesson on the screen, null without one. */
export const lessonNow = (s: GameState): LessonId | null => LESSON_IDS[(s.story.flags[NOW] ?? 0) - 1] ?? null;

/** Is the hint of the current step on the screen? */
export function showsTip(s: GameState, id: QuestId): boolean {
  const t = s.story.flags[WAITED] ?? 0;
  const { wait } = QUESTS[id];
  return t >= wait && t < wait + STEP.shows && !s.story.seen.includes(tipKey(id));
}

/** What is left to do before the first night falls, null at any other time. */
export const eveningOf = (sim: Sim): Chore[] | null =>
  currentQuest(sim.s) === 'night' && !isNight(sim.s) ? chores(sim) : null;

export const choreKey = (c: Chore): string => 'tip.' + c.id;

/** Flags: the job of the evening that was named last, counted from 1, and the seconds since then. */
export const JOB = 'q.job';
export const NAMED = 'q.named';

/** Everything the first evening may name. Saved games know them by their numbers: new ones go to the end. */
const JOBS = ['tip.wood', 'tip.fuel', 'tip.bandage', 'tip.shut', 'tip.spare', 'tip.ready', 'tip.cloth'] as const;

/** The job that comes next. With nothing left there is time for something else, and in the dusk for some rest. */
function jobOf(s: GameState, next: Chore | undefined): (typeof JOBS)[number] {
  if (next) return `tip.${next.id}`;
  return partOf(s.t) === Part.Dusk ? 'tip.ready' : 'tip.spare';
}

/** The number of the job that comes next, 0 at any other time than the first evening. */
export function jobNow(sim: Sim): number {
  const todo = eveningOf(sim);
  const next = todo?.find(c => !isReady(c));
  return todo ? JOBS.indexOf(jobOf(sim.s, next)) + 1 : 0;
}

/** The one goal of the moment. The object is reused: read it, do not keep it. */
export function questView(sim: Sim): QuestView {
  const { s } = sim;
  const id = currentQuest(s);
  const step = STEPS[id];
  const def = QUESTS[id];
  const at = step.target?.(sim) ?? null;
  const todo = eveningOf(sim);
  const next = todo?.find(c => !isReady(c));
  const count = todo ? [todo.filter(isReady).length, todo.length] : step.count?.(sim);
  view.id = id;
  view.part = def.part;
  // By day the first night is still something to get ready for.
  view.key = 'quest.' + id + (todo ? '.day' : '');
  const lesson = lessonNow(s);
  const job = todo && jobOf(s, next);
  const { flags } = s.story;
  // A job that has just come up is named at once. Later its words go to rest, or they would stand there for minutes.
  const named = job ? flags[JOB] !== JOBS.indexOf(job) + 1 || (flags[NAMED] ?? 0) < STEP.shows : showsTip(s, id);
  view.tip = lesson ? lessonKey(lesson) : named ? (job ?? tipKey(id)) : '';
  const key = next ? next.key : job ? (job === 'tip.spare' ? 'notebook' : '') : def.key;
  view.action = lesson ? LESSONS[lesson].key : key;
  view.aside = lesson !== null;
  view.x = at ? at.x : NaN;
  view.y = at ? at.y : NaN;
  view.have = count ? count[0] : 0;
  view.need = count ? count[1] : 0;
  return view;
}

/** What there is time for on the first day once its lessons are over, and the way back to the evening. */
const EARLY: readonly QuestId[] = ['night', 'people', 'battery', 'tyre'];

/** What else can be done now, beside the goal on the screen. In the first evening and on the last day there is only that. */
export function otherGoals(sim: Sim): QuestId[] {
  const { s } = sim;
  const now = currentQuest(s);
  const isFirst = s.day === 1;
  if (now === 'last' || (isFirst && (s.story.quest < NIGHT || partOf(s.t) >= Part.Dusk))) return [];
  return (isFirst ? EARLY : STORY).filter(id => id !== now && isOpen(sim, id));
}

/** Where a goal lies, null when it has no place. */
export const placeOf = (sim: Sim, id: QuestId): { x: number; y: number } | null => STEPS[id].target?.(sim) ?? null;

export interface Goal {
  id: QuestId;
  part: QuestDef['part'];
  key: string;
  /** 0 still to come, 1 now, 2 done, 3 passed over without having been done. */
  state: 0 | 1 | 2 | 3;
}

/** All goals for the notebook, in their order. The endless mode has no last night, the story nothing after it. */
export function goalList(s: GameState): Goal[] {
  const left = s.mode === 'endless' ? 'last' : 'onward';
  const now = currentQuest(s);
  return QUEST_IDS.filter(id => id !== left).map(id => {
    const later = QUEST_IDS.indexOf(id) > s.story.quest;
    const state = id === now ? 1 : hasDone(s, id) ? 2 : later ? 0 : 3;
    return { id, part: QUESTS[id].part, key: 'quest.' + id, state };
  });
}
