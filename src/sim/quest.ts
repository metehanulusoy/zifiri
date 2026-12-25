import { DAY } from '../data/game.ts';
import { GLARE } from '../data/player.ts';
import { QUEST_IDS, QUESTS, STEP } from '../data/quests.ts';
import { Ev } from './bus.ts';
import { traces } from './quest/chain.ts';
import { chooseEnding, lastDawn } from './quest/endings.ts';
import { noteDeed } from './quest/notes.ts';
import { plantDeed } from './quest/plant.ts';
import { listen, radioDeed } from './quest/radio.ts';
import { LOW, sleeperNear, STEPS, WON } from './quest/steps.ts';
import { labDeed, mindSamples, openLab, sampleDeed, towerDeed } from './quest/tower.ts';
import { currentQuest, DID, LAMPS_TIP, teachesLamps, tipKey, WAITED } from './quest/view.ts';
import type { Sim, System } from './sim.ts';
import type { GameState } from './state.ts';
import { DT, isFinal, isNight, Part } from './time.ts';

const LAST = QUEST_IDS.indexOf('last');
const NIGHT = QUEST_IDS.indexOf('night');
/** Flag: the player has been told to put the lamps out. */
const TOLD = 'q.lamps';

/** On to the next step. What was learnt without a hint needs none later. */
function next(s: GameState): void {
  const { story } = s;
  story.quest = Math.min(story.quest + 1, QUEST_IDS.length - 1);
  delete story.flags[WAITED];
}

/** Lessons of the first day make no sense later, and on the last day there is only one goal. */
function isPast(s: GameState): boolean {
  const { quest } = s.story;
  if (isFinal(s) && quest < LAST) return true;
  // Whoever is late learns one thing tonight: to hold the door.
  if (quest < NIGHT && isNight(s)) return true;
  if (s.day < 2 || quest > NIGHT) return false;
  // The night itself still counts on the morning after it.
  return quest < NIGHT || !s.story.flags[WON];
}

/** Looks at the current step. One finished step per look, so that each of them gets its moment. */
function advance(sim: Sim): void {
  const { s } = sim;
  for (let k = 0; k < QUEST_IDS.length; k++) {
    const { player: p, story } = s;
    const step = STEPS[currentQuest(s)];
    const past = isPast(s);
    const did = step.done(sim);
    if (did) story.flags[DID] = (story.flags[DID] ?? 0) | (1 << story.quest);
    if (did && !past) {
      sim.bus.emit(Ev.Quest, p.x, p.y, story.quest);
      next(s);
      return;
    }
    if (!past && !step.skip?.(sim)) return;
    if (s.story.quest === QUEST_IDS.length - 1) return;
    next(s);
  }
}

/** Counts how long the player has been left to himself, and puts the hint away after it was read. */
function wait(sim: Sim): void {
  const { s } = sim;
  const { story } = s;
  const id = currentQuest(s);
  const key = tipKey(id);
  if (story.seen.includes(key)) return;
  const { wait: patience, part } = QUESTS[id];
  const t = story.flags[WAITED] ?? 0;
  // The story can wait for the morning, a wave cannot.
  const busy = STEPS[id].when?.(sim) === false || (part !== 'first' && isNight(s));
  // Once shown it stays for its time, even when the moment has passed.
  if (t < patience && busy) return;
  story.flags[WAITED] = t + STEP.every * DT;
  if (t + STEP.every * DT >= patience + STEP.shows) story.seen.push(key);
}

/** Whoever has put the lamps out once knows it from then on. */
function mindLamps(s: GameState): void {
  const { story, base } = s;
  if (teachesLamps(s)) story.flags[TOLD] = 1;
  else if (story.flags[TOLD] && base.glow <= GLARE.free) {
    delete story.flags[TOLD];
    story.seen.push(LAMPS_TIP);
  }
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
    if (s.player.crouch && s.story.quest <= NIGHT && sleeperNear(s))
      s.story.flags[LOW] = (s.story.flags[LOW] ?? 0) + STEP.every * DT;
    advance(sim);
    wait(sim);
    mindLamps(s);
  },
  on: {
    ...traces,
    [Ev.Phase](sim, e) {
      if (sim.bus.a(e) === Part.Dawn) dawn(sim);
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
    radio: listen,
  },
  deeds: [noteDeed, radioDeed, towerDeed, sampleDeed, labDeed, plantDeed],
};
