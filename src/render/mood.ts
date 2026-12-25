import { AMBIENT } from '../data/palette.ts';
import { WEATHER, type WeatherKind } from '../data/weather.ts';
import { weatherSight } from '../sim/sky.ts';
import type { GameState } from '../sim/state.ts';
import { daylight, isFinal, isRed, Part, partOf, partProgress } from '../sim/time.ts';
import type { Mood } from './composite.ts';

type Rgb = readonly number[];

const mix = (a: Rgb, b: Rgb, t: number): number[] => a.map((v, i) => v + (b[i] - v) * t);
const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How much of the daylight each weather lets through, and how it tints it. */
const VEIL: Record<WeatherKind, Rgb> = {
  clear: [1, 1, 1],
  rain: [0.86, 0.9, 0.96],
  fog: [0.86, 0.89, 0.92],
  storm: [0.68, 0.74, 0.84],
  snow: [0.88, 0.92, 1],
};
const WHITE: Rgb = [255, 255, 255];
const MIST: Record<WeatherKind, number> = { clear: 0, rain: 20, fog: 190, storm: 34, snow: 26 };

/** As far as the player sees on a clear day: half a picture. */
const SIGHT = 240;

/** Colour of the night: blue, red on red nights, and almost colourless on the last one. */
function nightColor(s: GameState): Rgb {
  if (isRed(s.day)) return AMBIENT.redNight;
  if (isFinal(s)) return [0x4a, 0x4c, 0x74];
  return AMBIENT.night;
}

/** Light of the open sky, before the weather. */
export function skyColor(s: GameState): number[] {
  const p = partProgress(s);
  const { day, duskWarm, duskCool, dawn } = AMBIENT;
  const night = nightColor(s);
  switch (partOf(s.t)) {
    case Part.Dawn:
      return p < 0.45 ? mix(dawn, duskWarm, smooth(0, 0.45, p)) : mix(duskWarm, day, smooth(0.45, 1, p));
    case Part.Day:
      return isRed(s.day) && p > 0.72 ? mix(day, [255, 226, 214], smooth(0.72, 1, p)) : [...day];
    case Part.Dusk: {
      const cool = isRed(s.day) ? [0xb4, 0x60, 0x60] : duskCool;
      if (p < 0.4) return mix(day, duskWarm, smooth(0, 0.4, p));
      if (p < 0.75) return mix(duskWarm, cool, smooth(0.4, 0.75, p));
      return mix(cool, night, smooth(0.75, 1, p));
    }
    default:
      return p > 0.94 ? mix(night, dawn, smooth(0.94, 1, p)) : [...night];
  }
}

/** Slowly changing things the simulation does not need: how wet the streets are, how deep the snow lies. */
export class Sky {
  /** 0..6 */
  wet = 0;
  /** 0..255 */
  snow = 0;
  /** 0..1 how hard it rains or snows right now. */
  rain = 0;
  flakes = 0;
  readonly mood: Mood = {
    sky: [255, 255, 255],
    indoor: [90, 90, 100],
    haze: 0,
    fog: 0,
    fogColor: [150, 160, 180],
    reach: SIGHT,
    veil: 0,
    flash: 0,
    wet: 0,
    snow: 0,
  };

  /** After loading a game the streets are as wet as the weather says, not dry. */
  settle(s: GameState): void {
    const { now } = s.sky;
    this.wet = now === 'rain' || now === 'storm' ? 5 : 0;
    this.snow = now === 'snow' ? 170 : 0;
  }

  /** `floor` lifts the darkness of the night towards white, 0..1. It is for the eye only. */
  update(s: GameState, dt: number, fire: number, flashes: boolean, floor = 0): Mood {
    const { sky } = s;
    const between = (table: Record<WeatherKind, number>): number =>
      table[sky.now] + (table[sky.next] - table[sky.now]) * sky.blend;
    this.rain = between({ clear: 0, rain: 0.7, fog: 0, storm: 1, snow: 0 });
    this.flakes = between({ clear: 0, rain: 0, fog: 0, storm: 0, snow: 1 });
    this.wet = Math.min(6, Math.max(0, this.wet + (this.rain > 0.1 ? this.rain * 0.16 : -0.05) * dt));
    this.snow = Math.min(214, Math.max(0, this.snow + (this.flakes > 0.1 ? 2.4 : this.rain > 0 ? -6 : -1.1) * dt));

    const { mood } = this;
    const light = daylight(s);
    const veil = mix(VEIL[sky.now], VEIL[sky.next], sky.blend);
    let open = skyColor(s);
    if (light > 0) open = open.map((v, i) => v * (1 + (veil[i] - 1) * light));
    // Snow on the ground makes every night brighter.
    if (this.snow > 40) open = open.map(v => Math.min(255, v + (this.snow / 255) * 16));
    if (fire > 0) open = mix(open, [Math.max(open[0], 0xb0), Math.max(open[1], 0x58), open[2] * 0.7], fire * 0.6);
    const lift = floor * (1 - light);
    mood.sky = lift > 0 ? mix(open, WHITE, lift) : open;
    mood.indoor = mix(AMBIENT.indoorNight, AMBIENT.indoorDay, light);
    if (lift > 0) mood.indoor = mix(mood.indoor, WHITE, lift * 0.6);
    mood.wet = Math.floor(this.wet);
    mood.snow = Math.floor(this.snow);
    mood.flash = flashes ? sky.flash : 0;
    const part = partOf(s.t);
    const ground = part === Part.Dawn ? 60 * (1 - partProgress(s)) : isFinal(s) && part === Part.Night ? 70 : 0;
    mood.fog = Math.min(230, between(MIST) + ground);
    const sight = weatherSight(s);
    mood.reach = SIGHT * sight;
    mood.veil = Math.min(1, (1 - sight) / (1 - WEATHER.fog.sight));
    // At night it is darker than the sky and hardly bluer than grey, or the street would drown in blue paint.
    const dark = 1 - light;
    const tone = [open[0], open[1], Math.min(open[2], (open[0] + open[1]) * 0.76)];
    mood.fogColor = tone.map((v, i) => v * (0.78 - 0.1 * dark) + [6, 8, 16][i] * (1 - 0.4 * dark));
    mood.haze = 14 + (1 - light) * 26 + mood.fog * 0.22 + this.rain * 14;
    return mood;
  }
}
