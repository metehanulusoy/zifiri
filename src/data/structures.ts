import type { Cost } from './items.ts';

export type StructureKind =
  | 'barricade'
  | 'reinforced'
  | 'steelWall'
  | 'gate'
  | 'electricFence'
  | 'barbed'
  | 'spikes'
  | 'projector'
  | 'generator'
  | 'turret'
  | 'rainCatcher'
  | 'garden'
  | 'workbench'
  | 'infirmary'
  | 'bed'
  | 'radio'
  | 'campfire'
  | 'chest'
  | 'torchStand';

export interface StructureDef {
  hp: number;
  cost: Cost;
  /** Edge structures stand on the line between two tiles, tile structures on the tile itself. */
  place: 'edge' | 'tile';
  /** Workbench level needed near the builder, 0 for bare hands. */
  bench: 0 | 1 | 2 | 3;
  /** Power drawn; the generator gives instead. */
  power: number;
  /** Stops walking: tile structures that people walk around. */
  solid: boolean;
  /** Seconds of hammering. */
  time: number;
  indoor: 'any' | 'only' | 'never';
  /** After one of them the hands are free again. Only what stands in rows is wanted once more. */
  single: boolean;
}

const s = (place: 'edge' | 'tile', hp: number, cost: Cost, more: Partial<StructureDef> = {}): StructureDef => ({
  hp,
  cost,
  place,
  bench: 0,
  power: 0,
  solid: place === 'tile',
  time: 1.2,
  indoor: 'any',
  single: place === 'tile',
  ...more,
});

export const STRUCTURES: Record<StructureKind, StructureDef> = {
  barricade: s('edge', 300, { wood: 6 }),
  reinforced: s('edge', 900, { wood: 8, metal: 6 }, { bench: 1, time: 2 }),
  steelWall: s('edge', 2400, { metal: 14, parts: 3 }, { bench: 2, time: 2.6 }),
  gate: s('edge', 500, { wood: 8, metal: 2 }, { bench: 1, time: 1.8, single: true }),
  electricFence: s('edge', 250, { metal: 8, parts: 4 }, { bench: 2, power: 3, time: 2 }),
  barbed: s('tile', 200, { metal: 2 }, { solid: false, indoor: 'never', single: false }),
  spikes: s('tile', 8, { wood: 8 }, { solid: false, indoor: 'never', time: 2, single: false }),
  projector: s('tile', 150, { metal: 6, parts: 2 }, { bench: 1, power: 2, time: 1.8 }),
  generator: s('tile', 300, { metal: 14, parts: 6 }, { bench: 2, power: -10, time: 3 }),
  turret: s('tile', 250, { metal: 16, parts: 10 }, { bench: 2, power: 3, time: 3 }),
  rainCatcher: s('tile', 150, { wood: 8, cloth: 2 }, { bench: 1, indoor: 'never' }),
  garden: s('tile', 100, { wood: 10 }, { bench: 1, solid: false, indoor: 'never' }),
  workbench: s('tile', 200, { wood: 12, metal: 6 }, { time: 2 }),
  infirmary: s('tile', 150, { wood: 10, cloth: 6 }, { bench: 1, indoor: 'only', time: 2 }),
  bed: s('tile', 80, { wood: 6, cloth: 4 }, { indoor: 'only' }),
  radio: s('tile', 100, { metal: 6, parts: 6 }, { bench: 2, power: 1, indoor: 'only', time: 2 }),
  campfire: s('tile', 60, { wood: 4 }, { solid: false }),
  chest: s('tile', 150, { wood: 10, metal: 2 }),
  torchStand: s('tile', 40, { wood: 2, cloth: 1 }, { solid: false }),
};

export const BUILD = {
  repairPerSecond: 40,
  /** Rebuilding from nothing costs half the material. */
  repairCost: 0.5,
  refund: 0.7,
  /** Whoever changes his mind so soon after building, in seconds, gets everything back. */
  fresh: 20,
  reach: 72,
  benchRange: 320,
  /** Workbench upgrades: each level costs the same again. */
  benchLevels: 3,
  barbedSlow: 0.5,
  barbedDamage: 6,
  barbedWear: 4,
  spikesDamage: 45,
  fenceDamage: 20,
  turretRange: 170,
  turretDamage: 45,
  turretNails: 160,
  /** Damage of one nail: a full turret is good for about a minute of fire. */
  turretNail: 18,
  rainPerDay: 2,
  gardenPerDay: 1,
  campfirePerWood: 45,
  campfireMax: 6,
  generatorTank: 6,
  /** Fuel per second = (idle + perPower * load) / 90, so ten power burn what the brief asks for. */
  generatorIdle: 0.3,
  generatorPerPower: 0.07,
  /** Share of its strength at which a generator that is being beaten stalls, and seconds between two warnings. */
  stallsAt: 0.5,
  beatenEvery: 40,
  power: 10,
  fuseTime: 5,
  streetCost: { metal: 4, parts: 2 } as Cost,
  streetLamps: 3,
  streetRange: 320,
  streetPower: 4,
} as const;

/** What each base level asks for beyond the one before. */
export const BASE_LEVELS = {
  radius: 384,
  max: 5,
  moralePerDay: 5,
  chestSlots: 10,
  people: 6,
} as const;

/** Most important first: when there is not enough power, the last one goes dark first. The player can change it. */
export const POWER_ORDER = ['radio', 'electricFence', 'turret', 'projector', 'street'] as const;
