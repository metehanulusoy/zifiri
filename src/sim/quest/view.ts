import { LESSON_IDS, LESSONS, type LessonId } from '../../data/lessons.ts';
import { QUEST_IDS, QUESTS, STEP, type QuestDef, type QuestId } from '../../data/quests.ts';
import type { Sim } from '../sim.ts';
import type { GameState } from '../state.ts';
import { isNight } from '../time.ts';
import { STEPS } from './steps.ts';

/** Seconds the player has been looking at the current step without having done it. */
export const WAITED = 'q.wait';
/** One bit for every goal that was really reached. Others are passed over: the night falls, the last day begins. */
export const DID = 'q.did';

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

/** The one goal of the moment. The object is reused: read it, do not keep it. */
export function questView(sim: Sim): QuestView {
  const { s } = sim;
  const id = currentQuest(s);
  const step = STEPS[id];
  const def = QUESTS[id];
  const at = step.target?.(sim) ?? null;
  const count = step.count?.(sim);
  view.id = id;
  view.part = def.part;
  // By day the first night is still something to get ready for.
  view.key = 'quest.' + id + (id === 'night' && !isNight(s) ? '.day' : '');
  const lesson = lessonNow(s);
  view.tip = lesson ? lessonKey(lesson) : showsTip(s, id) ? tipKey(id) : '';
  view.action = lesson ? LESSONS[lesson].key : def.key;
  view.aside = lesson !== null;
  view.x = at ? at.x : NaN;
  view.y = at ? at.y : NaN;
  view.have = count ? count[0] : 0;
  view.need = count ? count[1] : 0;
  return view;
}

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
  const did = s.story.flags[DID] ?? 0;
  return QUEST_IDS.filter(id => id !== left).map(id => {
    const i = QUEST_IDS.indexOf(id);
    const state = i > s.story.quest ? 0 : i === s.story.quest ? 1 : (did >> i) & 1 ? 2 : 3;
    return { id, part: QUESTS[id].part, key: 'quest.' + id, state };
  });
}
