import { LESSON, LESSON_IDS, LESSONS, type LessonId } from '../../data/lessons.ts';
import { HEAT, NEEDS, PLAYER } from '../../data/player.ts';
import { QUEST_IDS, STEP } from '../../data/quests.ts';
import { SHOVE } from '../../data/weapons.ts';
import { MAP, TILE } from '../../world/grid.ts';
import { inBase } from '../bag.ts';
import { hasPower } from '../economy/places.ts';
import { isWasted, yardIsEmpty } from '../glare.ts';
import { Who } from '../gridmap.ts';
import { Btn } from '../input.ts';
import { noWall } from '../reach.ts';
import type { Sim } from '../sim.ts';
import { ZState, type GameState } from '../state.ts';
import { DT, isNight, Part, partOf } from '../time.ts';
import { LOW, sleeperInSight } from './steps.ts';
import { currentQuest, lessonKey, lessonNow, NOW, showsTip } from './view.ts';

/** Flag: seconds the lesson of the moment has been on the screen; below zero the silence after it. */
const SINCE = 'q.told';

/** How many of those who are after the player stand between two distances. */
export function hunters(s: GameState, from: number, to: number, sees = (_i: number): boolean => true): number {
  const { player: p, zombies: z } = s;
  let n = 0;
  for (let i = 0; i < z.n; i++) {
    if (z.alive[i] === 0 || z.prey[i] !== 0) continue;
    const state = z.state[i];
    if (state !== ZState.Chase && state !== ZState.Attack && state !== ZState.Investigate) continue;
    const d = (z.x[i] - p.x) ** 2 + (z.y[i] - p.y) ** 2;
    if (d >= from * from && d <= to * to && sees(i)) n++;
  }
  return n;
}

/** So many stand around him with nothing between. Whoever beats at the other side of a wall surrounds nobody. */
const closeBy = (sim: Sim, within: number): number => {
  const { player: p, zombies: z } = sim.s;
  return hunters(sim.s, 0, within, i => noWall(sim, p.x, p.y, z.x[i], z.y[i], Who.Zombie));
};

const isOutdoors = (sim: Sim): boolean => {
  const { x, y } = sim.s.player;
  return sim.world.building[Math.floor(y / TILE) * MAP + Math.floor(x / TILE)] === 0;
};

const heatHere = (s: GameState): number =>
  s.heat[Math.floor(s.player.y / HEAT.cell) * HEAT.cells + Math.floor(s.player.x / HEAT.cell)] ?? 0;

const isDay = (s: GameState): boolean => partOf(s.t) === Part.Day;

/** The horde is on its way, and the lamps the player has put out are still dark. */
const isDarkForThem = (s: GameState): boolean =>
  isNight(s) && s.base.resting.length > 0 && !s.base.fuse && hasPower(s) && inBase(s) && !yardIsEmpty(s);

const DOOR = QUEST_IDS.indexOf('door');

/** Somebody sleeps beside the way. The one in the garage is there for a lesson of another kind. */
const isPassing = (sim: Sim): boolean => {
  const { story, player } = sim.s;
  return story.quest > DOOR && !player.crouch && (story.flags[LOW] ?? 0) < STEP.low && sleeperInSight(sim);
};

/** The moment in which each of them helps. */
const WHEN: Record<LessonId, (sim: Sim) => boolean> = {
  roll: sim => sim.s.player.stamina >= PLAYER.rollCost && closeBy(sim, LESSON.around) >= 3,
  shove: sim => sim.s.player.stamina >= SHOVE.stamina && closeBy(sim, LESSON.arm) >= 2,
  run: sim => sim.s.player.stamina > 50 && isOutdoors(sim) && hunters(sim.s, 0, LESSON.hunted) >= 2,
  lampsOut: ({ s }) => s.night.warned > 0 && isNight(s) && isWasted(s),
  lampsOn: ({ s }) => isDarkForThem(s),
  bite: ({ s }) => s.player.infection >= NEEDS.biteInfection,
  eyes: ({ s }) => hunters(s, ...LESSON.rim) > 0,
  ear: ({ s }) => heatHere(s) >= HEAT.calls * 0.6,
  bench: ({ s }) => isDay(s) && inBase(s) && currentQuest(s) === 'night',
  engine: ({ s }) => isDay(s) && hasPower(s) && inBase(s) && (s.day > 1 || currentQuest(s) === 'night'),
  panel: ({ s }) => partOf(s.t) === Part.Dusk && hasPower(s) && inBase(s),
  map: ({ s }) => isDay(s) && (s.player.x - s.base.x) ** 2 + (s.player.y - s.base.y) ** 2 > LESSON.far ** 2,
  sneak: sim => isPassing(sim) && hunters(sim.s, 0, LESSON.rim[1]) === 0,
  // On a quiet way, so that he knows it by the time somebody beats at the back of the house.
  turn: sim =>
    sim.s.story.quest > DOOR && isDay(sim.s) && isOutdoors(sim) && hunters(sim.s, 0, LESSON.rim[1]) === 0,
};

/** Who does it without having been told needs no words later. */
const BUTTONS: Partial<Record<LessonId, number>> = { roll: Btn.Roll, shove: Btn.Alt, run: Btn.Run };
/** What nobody can do at the wheel, where the key of the roll is the brake. */
const FEET = new Set<LessonId>(['roll', 'shove', 'run', 'sneak']);

/** Looks which of them is due, and puts it away after it was read. */
export function teach(sim: Sim): void {
  const { s, input } = sim;
  const { story, player: p } = s;
  if (p.mode === 'dead' || p.mode === 'sleep') return;
  const walks = p.mode !== 'drive';
  for (const id of LESSON_IDS) {
    const button = BUTTONS[id];
    if (walks && button && (input.buttons & button) !== 0 && !story.seen.includes(lessonKey(id)))
      story.seen.push(lessonKey(id));
  }
  const now = lessonNow(s);
  const t = (story.flags[SINCE] ?? 0) + STEP.every * DT;
  if (now) {
    // The lamps are the one thing that stays until it is done.
    const lamps = now === 'lampsOut' || now === 'lampsOn';
    const past = (lamps || (BUTTONS[now] && t > LESSON.read)) && !WHEN[now](sim);
    const over = past || (!lamps && t >= LESSON.shows);
    story.flags[SINCE] = over ? -LESSON.pause : t;
    if (!over && !story.seen.includes(lessonKey(now))) return;
    story.flags[NOW] = 0;
    if (over && !story.seen.includes(lessonKey(now))) story.seen.push(lessonKey(now));
    return;
  }
  if (t < 0) story.flags[SINCE] = t;
  const silent = t < 0 || showsTip(s, currentQuest(s));
  const id = LESSON_IDS.find(
    q =>
      (LESSONS[q].urgent || !silent) &&
      (walks || !FEET.has(q)) &&
      !story.seen.includes(lessonKey(q)) &&
      WHEN[q](sim),
  );
  if (!id) return;
  story.flags[NOW] = LESSON_IDS.indexOf(id) + 1;
  story.flags[SINCE] = 0;
}
