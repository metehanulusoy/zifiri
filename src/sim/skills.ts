import { CARDS } from '../data/who.ts';
import { TICKS } from '../data/game.ts';
import { XP } from '../data/player.ts';
import { QUEST_IDS, QUESTS } from '../data/quests.ts';
import { SKILL_IDS, SKILLS, SPARE_GIFTS, xpForLevel, type SkillId } from '../data/skills.ts';
import { ZOMBIES, ZOMBIE_KINDS } from '../data/zombies.ts';
import { fitBag, hasSkill } from './bag.ts';
import { Ev } from './bus.ts';
import { maxHealth } from './fitness.ts';
import { Btn } from './input.ts';
import { isCalm } from './people/calm.ts';
import { say, tally } from './say.ts';
import type { Sim, System } from './sim.ts';
import type { GameState } from './state.ts';
import { isNight } from './time.ts';

const isSkill = (id: string): id is SkillId => id in SKILLS;
const giftIndex = (id: string): number => (SPARE_GIFTS as readonly string[]).indexOf(id);

/** The number behind a skill for whoever owns it, `fallback` for everybody else. */
export function skillValue(s: GameState, id: SkillId, fallback: number): number {
  return hasSkill(s, id) ? SKILLS[id].value : fallback;
}

/** How far the current level has come, 0..1. */
export function levelShare(s: GameState): number {
  return Math.min(1, s.player.xp / xpForLevel(s.player.level + 1));
}

/** p.xp only holds the points inside the current level; the sum of all is the counter `xp`. */
export function addXp(sim: Sim, points: number): void {
  const { player: p } = sim.s;
  if (!(points > 0)) return;
  p.xp += points;
  tally(sim, 'xp', points);
  while (p.xp >= xpForLevel(p.level + 1)) {
    p.level++;
    p.xp -= xpForLevel(p.level);
    if (p.level % XP.pickEvery === 0) p.picks++;
    sim.bus.emit(Ev.LevelUp, p.x, p.y, p.level);
  }
}

/** Three skills the player lacks, or what is left of them. Whoever knows everything chooses small gifts. */
function deal(sim: Sim): string[] {
  const { s, rng } = sim;
  const lacks = rng.story.shuffle(SKILL_IDS.filter(id => !hasSkill(s, id)));
  if (lacks.length > 0) {
    // As long as nobody lives in the house one card about people is a promise. Two of them would be no choice.
    const alone = !s.people.some(q => q.state === 'base');
    const first = lacks.find(id => SKILLS[id].tree === 'lead');
    const fit = alone ? lacks.filter(id => SKILLS[id].tree !== 'lead' || id === first) : lacks;
    return (fit.length < CARDS.offer ? lacks : fit).slice(0, CARDS.offer);
  }
  return SPARE_GIFTS.filter((_, k) => (s.player.gifts[k] ?? 0) < CARDS.gifts);
}

function learn(sim: Sim, id: string): void {
  const { s } = sim;
  const { player: p } = s;
  const k = giftIndex(id);
  if (isSkill(id)) {
    p.skills.push(id);
    if (id === 'packMule') fitBag(s);
    tally(sim, 'skills');
  } else {
    p.gifts[k] = (p.gifts[k] ?? 0) + 1;
    if (id === 'tough') p.hp = Math.min(maxHealth(s), p.hp + CARDS.toughHealth);
  }
  p.picks--;
  p.offer = [];
  say(sim, 'people.learned', { name: `@skill.${id}` });
}

/** Steps of the story that have been rewarded, one bit each: they may come in any order, but count once. */
const STEPS = 'xpSteps';
const HOME = 'xpHome';
/** The last tick on which there was no time for cards. */
const BUSY = 'xpBusy';

/** Is somebody after the player, or a wave on its feet? */
const isPressed = (sim: Sim): boolean => {
  const { left, queue } = sim.s.night;
  return !isCalm(sim) || (isNight(sim.s) && left + queue.length > 0);
};

/** Points, levels and the choice of skills. */
export const skills: System = {
  name: 'skills',
  init(sim, fresh) {
    if (fresh) sim.s.story.flags[HOME] = sim.s.base.level;
  },
  step(sim) {
    const { s } = sim;
    const { flags } = s.story;
    if (s.base.level > (flags[HOME] ?? 1)) {
      addXp(sim, XP.base * (s.base.level - (flags[HOME] ?? 1)));
      flags[HOME] = s.base.level;
    }
    const { player: p } = s;
    if ((sim.input.buttons & (Btn.Fire | Btn.Alt)) !== 0 || (s.tick % 15 === 0 && isPressed(sim)))
      flags[BUSY] = s.tick;
    if (p.picks <= 0 || p.offer.length > 0 || s.tick % 15 !== 0) return;
    if (s.tick - (flags[BUSY] ?? -Infinity) < CARDS.quiet * TICKS) return;
    p.offer = deal(sim);
    if (p.offer.length === 0) p.picks = 0;
  },
  on: {
    // Acid, fire or a wound: nobody chooses a card while his health runs down.
    [Ev.Hurt]({ s }) {
      s.story.flags[BUSY] = s.tick;
    },
    [Ev.Killed](sim, e) {
      addXp(sim, ZOMBIES[ZOMBIE_KINDS[sim.bus.b(e)]].cost * XP.perCost);
    },
    [Ev.SearchDone](sim) {
      addXp(sim, XP.search);
    },
    [Ev.NightWon](sim) {
      addXp(sim, XP.night);
    },
    [Ev.Joined](sim) {
      addXp(sim, XP.rescue);
    },
    [Ev.Quest](sim, e) {
      const { flags } = sim.s.story;
      const bit = 1 << sim.bus.a(e);
      if (((flags[STEPS] ?? 0) & bit) !== 0) return;
      flags[STEPS] = (flags[STEPS] ?? 0) | bit;
      addXp(sim, QUESTS[QUEST_IDS[sim.bus.a(e)]].part === 'first' ? XP.lesson : XP.step);
    },
  },
  commands: {
    skill(sim, { pick }) {
      const { player: p } = sim.s;
      const id = p.offer[pick];
      if (p.picks > 0 && id !== undefined && (giftIndex(id) >= 0 || (isSkill(id) && !hasSkill(sim.s, id))))
        learn(sim, id);
    },
    debug(sim, { what, n }) {
      if (what === 'xp') addXp(sim, n ?? 100);
      if (what === 'picks') sim.s.player.picks += n ?? 1;
    },
  },
};
