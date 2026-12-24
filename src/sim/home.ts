import { TICKS } from '../data/game.ts';
import { HOME } from '../data/loot.ts';
import { PEOPLE } from '../data/people.ts';
import { BUILD } from '../data/structures.ts';
import { inBase } from './bag.ts';
import { Cause, CAUSE_KIND, Ev } from './bus.ts';
import { cutLine, nearest, offer } from './economy/devices.ts';
import { furnish } from './economy/furnish.ts';
import { burnDown, hearthDeeds } from './economy/hearth.ts';
import { nextBaseLevel, watchLevel } from './economy/level.ts';
import { atHome, distance2, isHome, midX, midY, structure } from './economy/places.ts';
import { receive } from './economy/slots.ts';
import { canSleep, dream, lieDown, wakeUp } from './economy/sleep.ts';
import { isWetOut } from './fitness.ts';
import { isIndoors } from './light.ts';
import { say } from './say.ts';
import type { Deed, Sim, System } from './sim.ts';
import type { GameState, Structure } from './state.ts';
import { DT, Part, partOf } from './time.ts';

export { canSleep, nextBaseLevel };

/** What a garden or a rain catcher can hold before the rest spoils or runs over. */
function most(st: Structure): number {
  const perDay = st.kind === 'garden' ? BUILD.gardenPerDay * PEOPLE.farmerYield : BUILD.rainPerDay;
  return perDay * HOME.piles;
}

const add = (st: Structure, n: number): void => {
  st.uses = Math.min(most(st), st.uses + n);
};

/** Every morning something is ripe and the butts are full of dew and rain. */
function ripen(s: GameState): void {
  const crop = BUILD.gardenPerDay * (atHome(s, 'farmer') ? PEOPLE.farmerYield : 1);
  for (const st of s.structures)
    if (st?.kind === 'garden') add(st, isHome(s, st) ? crop : BUILD.gardenPerDay);
    else if (st?.kind === 'rainCatcher') add(st, BUILD.rainPerDay);
}

/** Real rain fills a little more. */
function drip(s: GameState): void {
  if (s.tick % TICKS !== 0 || !isWetOut(s)) return;
  for (const st of s.structures) {
    if (st?.kind !== 'rainCatcher') continue;
    st.t++;
    if (st.t < HOME.rainBottle) continue;
    st.t = 0;
    add(st, 1);
  }
}

/** Under one's own roof clothes dry quickly. */
function warm(sim: Sim): void {
  const { s } = sim;
  const { player: p } = s;
  if (p.wet > 0 && p.mode !== 'dead' && inBase(s) && isIndoors(sim, p.x, p.y))
    p.wet = Math.max(0, p.wet - HOME.dry * DT);
}

/** Once a night, when the last wave is beaten: there is time for some sleep. */
function goodNight(sim: Sim): void {
  const { s } = sim;
  const { stats } = s.player;
  if (!s.night.calm || stats['calm'] === s.day || !inBase(s)) return;
  stats['calm'] = s.day;
  say(sim, s.player.sleep < HOME.rested ? 'say.calmSleep' : 'say.calm');
}

/** Why this bed cannot become the new home now, as a text key; empty when it can. */
export function canMakeBase(s: GameState, bed: Structure): string {
  if (bed.id === s.base.bed) return 'why.isHome';
  if (partOf(s.t) !== Part.Day) return 'why.moveDay';
  return s.base.moved === s.day ? 'why.movedToday' : '';
}

/** Everything that looks at the base, the horde included, looks here from now on. */
function moveIn(sim: Sim, bed: Structure): void {
  const { base } = sim.s;
  base.x = midX(bed);
  base.y = midY(bed);
  base.bed = bed.id;
  sim.grid.version++;
}

function makeBase(sim: Sim, bed: Structure): void {
  const { s } = sim;
  const why = canMakeBase(s, bed);
  if (why) {
    say(sim, why);
    return;
  }
  cutLine(s);
  moveIn(sim, bed);
  s.base.moved = s.day;
  s.base.level = 1;
  s.base.fuse = false;
  say(sim, 'say.newHome');
}

/** The bed at hand: in the own one the player sleeps, any other can become his home by day. */
const bed: Deed = {
  kind: 'bed',
  find(sim, _x, _y, reach) {
    const { s } = sim;
    const st = nearest(sim, 'bed', reach);
    if (!st) return null;
    if (canMakeBase(s, st) === '') return offer('bed', st, 'do.makeBase', 1.2, 3);
    return offer('bed', st, 'do.sleep', 0.5, 3);
  },
  done(sim, id) {
    const st = structure(sim.s, id);
    if (!st) return;
    if (canMakeBase(sim.s, st) === '') makeBase(sim, st);
    else lieDown(sim, st);
  },
};

const chest: Deed = {
  kind: 'chest',
  find(sim, _x, _y, reach) {
    const st = sim.s.player.box ? null : nearest(sim, 'chest', reach);
    return st && offer('chest', st, 'do.openChest', 0, 2);
  },
  done(sim, id) {
    if (structure(sim.s, id)?.store) sim.s.player.box = { kind: 'chest', id };
  },
};

const harvest: Deed = {
  kind: 'harvest',
  find(sim, _x, _y, reach) {
    const ripe = (st: Structure): boolean => st.uses >= 1;
    const st = nearest(sim, 'garden', reach, ripe) ?? nearest(sim, 'rainCatcher', reach, ripe);
    return (
      st && {
        ...offer('harvest', st, st.kind === 'garden' ? 'do.harvest' : 'do.water', HOME.pick, 2),
        arg: String(Math.floor(st.uses)),
      }
    );
  },
  done(sim, id) {
    const st = structure(sim.s, id);
    const n = st ? Math.floor(st.uses) : 0;
    if (!st || n < 1) return;
    const left = receive(sim, { id: st.kind === 'garden' ? 'food' : 'water', n });
    st.uses = left;
    if (left > 0) say(sim, 'say.bagFull');
  },
};

/** The bed nearest to the player within a few steps, the one of the base first. */
function bedNear(sim: Sim): Structure | null {
  const { s } = sim;
  const own = structure(s, s.base.bed);
  if (own && distance2(s, own) <= BUILD.reach ** 2) return own;
  return nearest(sim, 'bed', BUILD.reach);
}

/** Hunger alone does not wake anybody until it becomes dangerous. */
const CREEPING = new Set<number>([Cause.Hunger, Cause.Thirst, Cause.Infection, Cause.Cold]);

/** Bed, chests, gardens, fires and everything else that makes a house a home. */
export const home: System = {
  name: 'home',
  init(sim, fresh) {
    if (fresh) furnish(sim);
  },
  step(sim) {
    dream(sim);
    burnDown(sim);
    drip(sim.s);
    warm(sim);
    watchLevel(sim);
    if (sim.s.tick % 30 === 0) goodNight(sim);
  },
  on: {
    [Ev.Phase](sim, e) {
      const part = sim.bus.a(e);
      if (part === Part.Dawn) ripen(sim.s);
      if (part === Part.Dawn) wakeUp(sim, 'say.morning');
      else if (part === Part.Dusk) wakeUp(sim, 'say.evening');
    },
    [Ev.WaveWarn](sim) {
      wakeUp(sim, 'say.startled');
    },
    [Ev.WaveStart](sim) {
      wakeUp(sim, 'say.startled');
    },
    [Ev.StructureHit](sim, e) {
      const st = structure(sim.s, sim.bus.a(e));
      if (st && isHome(sim.s, st)) wakeUp(sim, 'say.startled');
    },
    [Ev.Hurt](sim, e) {
      if (CREEPING.has(sim.bus.c(e) % CAUSE_KIND) && sim.s.player.hp > 25) return;
      wakeUp(sim);
    },
    [Ev.StructureBroken]: bedGone,
    [Ev.Removed]: bedGone,
    [Ev.Built](sim, e) {
      const { s } = sim;
      const st = structure(s, sim.bus.a(e));
      // A new bed takes the place of the one that was lost.
      if (st?.kind !== 'bed' || s.base.bed >= 0 || !isHome(s, st)) return;
      moveIn(sim, st);
      say(sim, 'say.newBed');
    },
  },
  commands: {
    sleep(sim) {
      const st = bedNear(sim);
      if (st) lieDown(sim, st);
      else say(sim, 'why.bedFar');
    },
    wake(sim) {
      wakeUp(sim);
    },
    cancel(sim) {
      wakeUp(sim);
    },
    makeBase(sim, { id }) {
      const st = structure(sim.s, id);
      if (st?.kind !== 'bed') return;
      if (distance2(sim.s, st) > BUILD.reach ** 2) say(sim, 'why.bedFar');
      else makeBase(sim, st);
    },
  },
  deeds: [bed, chest, harvest, ...hearthDeeds],
};

/** Without a bed the base stays where it is, but nobody sleeps there until a new one stands. */
function bedGone(sim: Sim, e: number): void {
  const { base } = sim.s;
  if (sim.bus.a(e) !== base.bed) return;
  base.bed = -1;
  say(sim, 'say.bedLost');
}
