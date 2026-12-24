import { ACHIEVEMENT_IDS, ACHIEVEMENTS, COUNTING, type AchievementId } from '../data/achievements.ts';
import { DAY, TICKS } from '../data/game.ts';
import { GLARE } from '../data/player.ts';
import { REGION_KEYS } from '../data/regions.ts';
import { WEAPON_IDS, WEAPONS } from '../data/weapons.ts';
import { MAP, TILE } from '../world/grid.ts';
import { Ev, HitKind } from './bus.ts';
import { household } from './economy/places.ts';
import { By, isInner, kindIndex } from './hurt.ts';
import { collectLamps } from './light.ts';
import { say, tally } from './say.ts';
import type { Sim, System } from './sim.ts';
import { ZFlag } from './state.ts';
import { isNight, isRed } from './time.ts';

const SHEPHERD = kindIndex('shepherd');
const BOOMER = kindIndex('boomer');

/** Those that only need a counter to get high enough. */
const COUNTED = ACHIEVEMENT_IDS.filter(id => ACHIEVEMENTS[id].stat !== undefined);

/** Marks other parts of the story leave behind. */
const MARKED: readonly (readonly [string, AchievementId])[] = [
  ['safe', 'safe'],
  ['dog', 'dog'],
  ['hordePassed', 'hush'],
  ['tower', 'tower'],
  ['antidote', 'cure'],
];

/** Flags of the story: the last night with a wound, the last one with a light at the base, and the regions seen. */
const HURT = 'a.hurt';
const LIT = 'a.lit';
const REGIONS = 'a.regions';
/** How many have been announced, and when the last one was. */
const TOLD = 'a.told';
const WHEN = 'a.when';

/** The last blow and the running explosion. Both live for a tick or two, so nobody saves them. */
const blow = { zombie: -1, kind: -1 };
const boom = { tick: 0, n: 0, mine: false };

export function earn(sim: Sim, id: AchievementId): void {
  const { s } = sim;
  if (s.achievements.includes(id)) return;
  s.achievements.push(id);
  sim.bus.emit(Ev.Achievement, s.player.x, s.player.y, ACHIEVEMENT_IDS.indexOf(id));
}

/** Something goes off. A chain counts for the player when he set off any part of it. */
function goesOff(sim: Sim, mine: boolean): void {
  const { tick } = sim.s;
  if (Math.abs(tick - boom.tick) > COUNTING.blast) {
    boom.n = 0;
    boom.mine = false;
  }
  boom.tick = tick;
  boom.mine ||= mine;
}

/** A night can bring three at once: they are announced one after the other, so that each can be read. */
function announce(sim: Sim): void {
  const { s } = sim;
  const { flags } = s.story;
  const n = flags[TOLD] ?? 0;
  if (n >= s.achievements.length || (n > 0 && s.tick - flags[WHEN] < COUNTING.pause * TICKS)) return;
  flags[TOLD] = n + 1;
  flags[WHEN] = s.tick;
  say(sim, 'ach.got', { name: '@ach.' + s.achievements[n] });
}

/** Is a light burning at the base? What the player holds in his hand does not count, a candle on the floor does. */
function shines(sim: Sim): boolean {
  const { base } = sim.s;
  const { list, n } = collectLamps(sim);
  for (let k = 0; k < n; k++) {
    const l = list[k];
    if (l.id < 0 && l.kind !== 'candle') continue;
    if ((l.x - base.x) * (l.x - base.x) + (l.y - base.y) * (l.y - base.y) < GLARE.radius * GLARE.radius)
      return true;
  }
  return false;
}

/** Remembers the part of the town under the player's feet. */
function explore(sim: Sim): void {
  const { story, player: p } = sim.s;
  const id = sim.world.region[Math.floor(p.y / TILE) * MAP + Math.floor(p.x / TILE)];
  if (!id || id > REGION_KEYS.length) return;
  const seen = story.flags[REGIONS] ?? 0;
  const bit = 1 << id;
  if ((seen & bit) !== 0) return;
  story.flags[REGIONS] = seen | bit;
  tally(sim, 'regions');
}

/** Everything that can be read from the state at any time, so that a loaded game catches up by itself. */
function look(sim: Sim): void {
  const { s } = sim;
  explore(sim);
  for (const id of COUNTED) {
    const { stat, goal } = ACHIEVEMENTS[id];
    if ((s.player.stats[stat!] ?? 0) >= goal) earn(sim, id);
  }
  for (const [flag, id] of MARKED) if (s.story.flags[flag]) earn(sim, id);
  if (s.base.level >= ACHIEVEMENTS.fortress.goal) earn(sim, 'fortress');
  if (household(s) >= ACHIEVEMENTS.full.goal) earn(sim, 'full');
}

function ride(sim: Sim): void {
  const { player: p, vehicles } = sim.s;
  if (p.vehicle < 0 || p.mode !== 'drive' || vehicles[p.vehicle]?.kind !== 'bike') return;
  const dx = p.x - p.px;
  const dy = p.y - p.py;
  tally(sim, 'bikeMetres', Math.sqrt(dx * dx + dy * dy) / COUNTING.metre);
}

/** Twenty-four things worth telling. Runs last, so that it sees what everybody else has done. */
export const achievements: System = {
  name: 'achievements',
  init() {
    blow.zombie = -1;
    boom.n = 0;
    boom.mine = false;
  },
  step(sim) {
    const { s } = sim;
    ride(sim);
    if (s.tick % (TICKS / 2) === 0) look(sim);
    if (s.tick % 6 === 0) announce(sim);
    if (s.tick % TICKS === 0 && isNight(s) && s.story.flags[LIT] !== s.day && shines(sim))
      s.story.flags[LIT] = s.day;
  },
  on: {
    [Ev.HitZombie](sim, e) {
      blow.zombie = sim.bus.a(e);
      blow.kind = sim.bus.d(e);
    },
    [Ev.Killed](sim, e) {
      const { bus, s } = sim;
      const i = bus.a(e);
      const by = bus.c(e);
      if (bus.b(e) === SHEPHERD) earn(sim, 'shepherd');
      // A boomer that reaches its prey blows itself up, and a guard shoots on his own account.
      if (bus.b(e) === BOOMER) goesOff(sim, by !== By.Blast && by !== By.Guard);
      if (by === By.Player) {
        if ((s.zombies.flags[i] & ZFlag.Bright) !== 0) tally(sim, 'litKills');
        if (blow.zombie === i && (blow.kind === HitKind.Blow || blow.kind === HitKind.Arrow))
          tally(sim, 'quietKills');
      } else if (by === By.Car) {
        if (s.vehicles[s.player.vehicle]?.kind === 'truck') tally(sim, 'roadkill');
      } else if (by === By.Blast) {
        goesOff(sim, false);
        if (boom.mine && ++boom.n >= ACHIEVEMENTS.bigBang.goal) earn(sim, 'bigBang');
      }
    },
    [Ev.Explosion](sim, e) {
      // Nobody but the player throws bombs. A boomer was already heard above.
      if (sim.bus.b(e) === 0) goesOff(sim, true);
    },
    [Ev.Shot](sim, e) {
      const { bus, s } = sim;
      // The last number marks the gun of a guard.
      if (s.sky.cover <= 0 || bus.c(e) !== 0 || bus.d(e) !== 0) return;
      if (WEAPONS[WEAPON_IDS[bus.a(e)]].noise >= COUNTING.loud) tally(sim, 'thunderShots');
    },
    [Ev.Hurt](sim, e) {
      const { s } = sim;
      if (isNight(s) && !isInner(sim.bus.c(e))) s.story.flags[HURT] = s.day;
    },
    [Ev.NightWon](sim, e) {
      const { s } = sim;
      const night = sim.bus.a(e);
      const { flags } = s.story;
      earn(sim, 'firstNight');
      if (isRed(night)) earn(sim, 'redNight');
      if (night >= DAY.storyDays) earn(sim, 'tenth');
      if (night >= DAY.storyDays && s.oneLife) earn(sim, 'oneLife');
      if (flags[HURT] !== night) earn(sim, 'untouched');
      if (flags[LIT] !== night) earn(sim, 'darkNight');
      // The story may end with this very tick.
      look(sim);
    },
  },
};
