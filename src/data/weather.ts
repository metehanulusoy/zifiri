export const WEATHERS = ['clear', 'rain', 'fog', 'storm', 'snow'] as const;
export type WeatherKind = (typeof WEATHERS)[number];

export interface WeatherDef {
  /** Multipliers for sight, noise and zombie speed. */
  sight: number;
  noise: number;
  zombies: number;
  /** Fires and torches burn this much faster. */
  fire: number;
  wet: boolean;
  cold: boolean;
}

export const WEATHER: Record<WeatherKind, WeatherDef> = {
  clear: { sight: 1, noise: 1, zombies: 1, fire: 1, wet: false, cold: false },
  rain: { sight: 1, noise: 0.7, zombies: 1, fire: 2, wet: true, cold: false },
  fog: { sight: 0.55, noise: 1, zombies: 1, fire: 1, wet: false, cold: false },
  storm: { sight: 0.9, noise: 0.7, zombies: 1, fire: 2, wet: true, cold: false },
  snow: { sight: 0.9, noise: 0.9, zombies: 0.9, fire: 1.2, wet: false, cold: true },
};

export const SKY = {
  change: 20,
  /** Chance of each kind per day; snow only after its first day. */
  odds: { clear: 40, rain: 26, fog: 16, storm: 12, snow: 0 },
  lateOdds: { clear: 26, rain: 16, fog: 14, storm: 10, snow: 34 },
  snowFrom: 8,
  /** Seconds between thunderclaps. */
  thunder: [14, 34],
} as const;
