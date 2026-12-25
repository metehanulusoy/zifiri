import { clamp } from '../core/dmath.ts';
import { DAY, TICKS } from '../data/game.ts';
import { DIMMED, LIGHTS, NEEDS, PLAYER } from '../data/player.ts';
import { SKILLS } from '../data/skills.ts';
import { TILE } from '../world/grid.ts';
import { hasSkill, inBase } from './bag.ts';
import { Cause, Ev } from './bus.ts';
import { isSnowing, isWetOut, maxHealth, weather } from './fitness.ts';
import { hurtPlayer } from './hurt.ts';
import { Btn } from './input.ts';
import { collectLamps, isIndoors, isWindowless, lightAt } from './light.ts';
import { say } from './say.ts';
import type { Sim, System } from './sim.ts';
import type { GameState } from './state.ts';
import { daylight, DT } from './time.ts';

/** Share of a day in one tick; needs are given per day in the tables. */
const PER_DAY = 1 / DAY.total;

/** Half a battery. */
const HALF = LIGHTS.flashlight.life / 2;

type Need = 'food' | 'water' | 'sleep';
const LOW: Record<Need, string> = { food: 'say.hungry', water: 'say.thirsty', sleep: 'say.sleepy' };

function fall(sim: Sim, need: Need, perDay: number): void {
  const { player: p } = sim.s;
  const before = p[need];
  p[need] = Math.max(0, before - perDay * PER_DAY);
  if (before >= NEEDS.warnAt && p[need] < NEEDS.warnAt) say(sim, LOW[need]);
}

function body(sim: Sim): void {
  const { s } = sim;
  const { player: p } = s;
  const hunger = hasSkill(s, 'smallStomach') ? SKILLS.smallStomach.value : 1;
  fall(sim, 'food', NEEDS.foodPerDay * hunger);
  fall(sim, 'water', NEEDS.waterPerDay * hunger);
  if (p.mode !== 'sleep') fall(sim, 'sleep', NEEDS.sleepPerDay);
  if (p.food <= 0 && s.tick % (NEEDS.starveEvery * TICKS) === 0) hurtPlayer(sim, 1, Cause.Hunger);
  if (p.water <= 0 && s.tick % (NEEDS.thirstEvery * TICKS) === 0) hurtPlayer(sim, 1, Cause.Thirst);
  if (p.bleed > 0) {
    p.bleed = Math.max(0, p.bleed - DT);
    if (s.tick % TICKS === 0) hurtPlayer(sim, PLAYER.bleedPerSecond, Cause.Bleeding);
  }
  p.hp = Math.min(p.hp, maxHealth(s));
}

function fever(sim: Sim): void {
  const { s } = sim;
  const { player: p } = s;
  if (p.infection <= 0) return;
  const before = p.infection;
  const blood = hasSkill(s, 'strongBlood') ? SKILLS.strongBlood.value : 1;
  const runs = before > NEEDS.infectionRunsAt;
  p.infection = clamp(before + (runs ? NEEDS.infectionUp * blood : -NEEDS.infectionDown) * DT, 0, 100);
  if (runs && !s.story.flags.fever) {
    s.story.flags.fever = 1;
    say(sim, 'say.infected');
  } else if (!runs) s.story.flags.fever = 0;
  if (p.infection >= 100) hurtPlayer(sim, 9999, Cause.Infection);
}

/** Is a fire burning close enough to dry clothes? */
function byFire(s: GameState): boolean {
  const { player: p } = s;
  return s.structures.some(st => {
    if (st?.kind !== 'campfire' || st.fuel <= 0) return false;
    const dx = st.x * TILE + 8 - p.x;
    const dy = st.y * TILE + 8 - p.y;
    return dx * dx + dy * dy < 56 * 56;
  });
}

/** Behind a windscreen nobody gets wet, and the light key belongs to the headlights. A bicycle has neither. */
const inCab = (s: GameState): boolean => s.vehicles[s.player.vehicle]?.kind === 'truck';

function clothes(sim: Sim): void {
  const { s } = sim;
  const { player: p } = s;
  if (s.tick % 30 !== 0) return;
  const out = !inCab(s) && !isIndoors(sim, p.x, p.y);
  const before = p.wet;
  let v = -NEEDS.dryPerSecond;
  if (byFire(s)) v = -NEEDS.dryAtFire;
  else if (out && isWetOut(s)) v = NEEDS.wetPerSecond * (p.gear === 'coat' ? 0.5 : 1);
  else if (out && isSnowing(s)) v = p.gear === 'coat' ? 0 : NEEDS.wetPerSecond * 0.4;
  p.wet = clamp(p.wet + v * 0.5, 0, 100);
  if (before <= NEEDS.coldAt && p.wet > NEEDS.coldAt) say(sim, 'say.cold');
}

/** A burning lamp at home keeps the fear away, even when the player stands in a dark corner. */
function lightAtHome(sim: Sim): boolean {
  const { s } = sim;
  if (!inBase(s)) return false;
  const { list, n } = collectLamps(sim);
  for (let k = 0; k < n; k++) if (list[k].id >= 0 && inBase(s, list[k].x, list[k].y)) return true;
  return false;
}

function fear(sim: Sim): void {
  const { s } = sim;
  const { player: p } = s;
  if (s.tick % 12 !== 0) return;
  const own = p.torch > 0 || (p.light.on && p.light.charge > 0) || inCab(s) || p.mode === 'sleep';
  // By day only a room without a window is dark enough, as in the picture.
  const day = daylight(s) > 0 && !isWindowless(sim.world, p.x, p.y);
  const dark = !own && !day && lightAt(sim, p.x, p.y) < NEEDS.darkBelow && !lightAtHome(sim);
  const before = p.dark;
  p.dark = dark ? Math.min(60, p.dark + 0.2) : Math.max(0, p.dark - 1.2);
  if (before <= NEEDS.fearAfter && p.dark > NEEDS.fearAfter) say(sim, 'say.afraid');
}

function hands(sim: Sim): void {
  const { s } = sim;
  const { player: p } = s;
  const { light } = p;
  const free = p.mode !== 'dead' && p.mode !== 'sleep' && !inCab(s);
  const click = (): void => sim.bus.emit(Ev.LightSwitch, p.x, p.y, light.on ? 1 : 0);
  if ((sim.pressed & Btn.Light) !== 0 && light.owned && free) {
    if (light.charge <= 0) say(sim, 'say.battery');
    else if (light.on) light.press = DT;
    else {
      light.on = true;
      light.dim = false;
      light.press = -DT;
    }
    if (light.press <= 0) click();
  } else if (light.press !== 0) {
    // A short press puts it out, a long one turns it down or up again.
    if (!free || !light.on) light.press = 0;
    else if ((sim.input.buttons & Btn.Light) === 0) {
      light.on = light.press < 0;
      light.press = 0;
      if (!light.on) click();
    } else {
      light.press += light.press > 0 ? DT : -DT;
      if (Math.abs(light.press) >= DIMMED.hold) {
        light.dim = !light.dim;
        light.press = 0;
        click();
      }
    }
  }
  if (light.on && !inCab(s)) {
    const before = light.charge;
    light.charge -= DT * (light.dim ? DIMMED.drain : 1);
    // By day nobody sees that it burns, and at dusk it is empty.
    if (before > HALF && light.charge <= HALF && daylight(s) > 0.5) say(sim, 'say.batteryHalf');
    if (light.charge <= 0) {
      light.charge = 0;
      light.on = false;
      sim.bus.emit(Ev.LightSwitch, p.x, p.y, 0);
      say(sim, 'say.battery');
    }
  }
  if (p.torch > 0) p.torch = Math.max(0, p.torch - DT * (isIndoors(sim, p.x, p.y) ? 1 : weather(s, 'fire')));
}

export const needs: System = {
  name: 'needs',
  step(sim) {
    if (sim.s.player.mode === 'dead') return;
    body(sim);
    fever(sim);
    clothes(sim);
    fear(sim);
    hands(sim);
  },
};
