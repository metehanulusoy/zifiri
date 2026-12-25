import { hash2f } from '../core/rng.ts';
import { DAY, TICKS } from '../data/game.ts';
import { DAY_SKY } from '../data/nature.ts';
import { NOISE } from '../data/player.ts';
import { SKY, WEATHERS, type WeatherKind } from '../data/weather.ts';
import { Ev } from './bus.ts';
import { weather } from './fitness.ts';
import type { Sim, System } from './sim.ts';
import type { GameState } from './state.ts';
import { DT, isRed } from './time.ts';

const DUSK = DAY.dawn + DAY.day;

/** How far zombies and the player see, 1 on a clear day. Blends while the weather turns. */
export function weatherSight(s: GameState): number {
  return weather(s, 'sight');
}

/** Pace of the zombies in this weather. */
export function weatherZombies(s: GameState): number {
  return weather(s, 'zombies');
}

/** Share of one kind of weather in the sky right now, 0..1. */
export function skyShare(s: GameState, kind: WeatherKind): number {
  const { now, next, blend } = s.sky;
  return (now === kind ? 1 - blend : 0) + (next === kind ? blend : 0);
}

/** Falling rain for picture and sound: 0 dry, 1 a downpour. */
export function rainAmount(s: GameState): number {
  const { now, next, blend } = s.sky;
  return DAY_SKY.rain[now] * (1 - blend) + DAY_SKY.rain[next] * blend;
}

export function snowAmount(s: GameState): number {
  return skyShare(s, 'snow');
}

export function fogAmount(s: GameState): number {
  return skyShare(s, 'fog');
}

/**
 * Changes the weather until the next dawn, over the usual twenty seconds. A change that is already
 * under way is finished first, so the picture never jumps.
 */
export function setWeather(sim: Sim, kind: WeatherKind): void {
  sim.s.sky.plan = [{ at: 0, kind }];
}

/**
 * A number between two bounds for one detail of the weather of a day. It comes from the seed and the day alone and
 * never from what the player did: in the daily game everybody has the same sky.
 */
function lot(s: GameState, day: number, detail: number, [lo, hi]: readonly [number, number] = [0, 1]): number {
  return lo + (hi - lo) * hash2f(day, 611 + detail, s.seed);
}

function draw(s: GameState, day: number, detail: number): WeatherKind {
  const odds = day >= SKY.snowFrom ? SKY.lateOdds : SKY.odds;
  // Nobody would see the red sky through fog.
  const list = WEATHERS.filter(k => !(k === 'fog' && isRed(day)));
  let left = lot(s, day, detail) * list.reduce((sum, k) => sum + odds[k], 0);
  return list.find(k => (left -= odds[k]) < 0) ?? 'clear';
}

/** The first snow comes down to the town on its day. Only the endless mode promises nothing. */
const isFirstSnow = (s: GameState, day: number): boolean => day === SKY.snowFrom && s.mode !== 'endless';

/** The weather most of a day and all of its night have. */
export function weatherOf(s: GameState, day: number): WeatherKind {
  return isFirstSnow(s, day) ? 'snow' : draw(s, day, 0);
}

/** Today becomes what the radio promised, and the radio learns about tomorrow. The nights always keep the promise. */
function planDay(s: GameState): void {
  const { day, sky } = s;
  const main = sky.tomorrow;
  sky.tomorrow = weatherOf(s, day + 1);
  s.story.flags.skyDay = day;
  if (day === 1) {
    sky.plan = [{ at: DUSK + DAY_SKY.firstRain * TICKS, kind: 'rain' }];
    return;
  }
  sky.plan = [{ at: Math.floor(lot(s, day, 1) * DAY_SKY.morning * TICKS), kind: main }];
  if (isFirstSnow(s, day) || lot(s, day, 2) >= DAY_SKY.spell) return;
  // Bad weather clears up for a while; a clear day may bring a shower or a bank of fog.
  const other = main === 'clear' ? draw(s, day, 3) : 'clear';
  if (other === main) return;
  const from = lot(s, day, 4, DAY_SKY.spellFrom);
  const to = from + lot(s, day, 5, DAY_SKY.spellFor);
  sky.plan.push(
    { at: Math.round(DAY.dawn + DAY.day * from), kind: other },
    { at: Math.round(DAY.dawn + DAY.day * to), kind: main },
  );
}

function turn(s: GameState): void {
  const { sky } = s;
  if (sky.blend < 1) {
    sky.blend = Math.min(1, sky.blend + DT / SKY.change);
    if (sky.blend < 1) return;
    sky.now = sky.next;
  }
  // Time may have jumped over several changes; only the last one still matters.
  while (sky.plan.length > 1 && s.t >= sky.plan[1].at) sky.plan.shift();
  if (sky.plan.length === 0 || s.t < sky.plan[0].at) return;
  const { kind } = sky.plan.shift()!;
  if (kind === sky.now) return;
  sky.next = kind;
  sky.blend = 0;
}

/** One flash, then the thunder that follows it. A clap that is on its way still arrives when the storm ends. */
function lightning(sim: Sim): void {
  const { day, t, sky } = sim.s;
  if (sky.cover > 0) sky.cover = Math.max(0, sky.cover - DT);
  const coming = sky.thunder > 0 && sky.thunder <= DAY_SKY.delay;
  if (skyShare(sim.s, 'storm') < 0.6 && !coming) {
    sky.thunder = 0;
    sky.flash = 0;
    return;
  }
  if (sky.thunder <= 0) sky.thunder = lot(sim.s, day, t + 6, SKY.thunder);
  sky.thunder -= DT;
  const since = DAY_SKY.delay - sky.thunder;
  if (since < 0) sky.flash = 0;
  else if (since < DAY_SKY.rise) sky.flash = since / DAY_SKY.rise;
  else sky.flash = Math.max(0, 1 - (since - DAY_SKY.rise) / DAY_SKY.fade);
  if (sky.thunder > 0) return;
  sky.thunder = 0;
  sky.cover = NOISE.thunderTime;
  const { player: p } = sim.s;
  sim.bus.emit(Ev.Thunder, p.x, p.y, lot(sim.s, day, t + 6, DAY_SKY.strength));
}

const FAR = Math.round(DAY.dawn + DAY.day * DAY_SKY.farThunder);

/** Three warnings of a red night: the red number at dawn, dry thunder in the afternoon, a red sky at dusk. */
function redSigns(sim: Sim): void {
  const { s } = sim;
  if (!isRed(s.day)) return;
  const { flags } = s.story;
  const { player: p } = s;
  const due = s.day * 10 + (s.t >= DUSK ? 3 : s.t >= FAR ? 2 : 1);
  for (let k = Math.max(s.day * 10, flags.redSign ?? 0); k < due; k++) {
    flags.redSign = k + 1;
    const sign = k + 1 - s.day * 10;
    sim.bus.emit(Ev.RedSign, p.x, p.y, sign);
    // Too far away to drown any noise, so it leaves sky.cover alone.
    if (sign === 2) sim.bus.emit(Ev.Thunder, p.x, p.y, DAY_SKY.farStrength);
  }
}

export const sky: System = {
  name: 'sky',
  init(sim, fresh) {
    const { s } = sim;
    if (!fresh) {
      // Older games may have been promised something else.
      if (isFirstSnow(s, s.day + 1)) s.sky.tomorrow = 'snow';
      return;
    }
    if (s.day > 1) {
      // Games that start later begin in the middle of that day's weather.
      s.sky.tomorrow = weatherOf(s, s.day);
      s.sky.now = s.sky.next = s.sky.tomorrow;
    }
    planDay(s);
  },
  step(sim) {
    const { s } = sim;
    if (s.story.flags.skyDay !== s.day) planDay(s);
    turn(s);
    lightning(sim);
    redSigns(sim);
  },
  commands: {
    debug(sim, { what }) {
      const kind = WEATHERS.find(k => what === `weather:${k}`);
      if (kind) setWeather(sim, kind);
    },
  },
};
