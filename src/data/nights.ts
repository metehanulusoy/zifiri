import type { StructureKind } from './structures.ts';
import type { WeaponId } from './weapons.ts';

export interface NightDef {
  budget: number;
  red: boolean;
}

/** Index 0 is night 1. Later nights follow ENDLESS. */
export const NIGHTS: readonly NightDef[] = [
  { budget: 20, red: false },
  { budget: 32, red: false },
  { budget: 48, red: true },
  { budget: 38, red: false },
  { budget: 67, red: false },
  { budget: 75, red: true },
  { budget: 105, red: false },
  { budget: 120, red: false },
  { budget: 224, red: true },
  { budget: 236, red: false },
];

export const WAVES = {
  first: 8,
  warn: 8,
  /** So many seconds before its time most of a wave sets out, to stand around the base when the horn sounds. */
  early: 22,
  quiet: 4,
  normal: { gap: 46, ways: 2, shares: [12, 18, 22, 26, 22] },
  red: { gap: 33, ways: 5, shares: [10, 12, 14, 15, 16, 17, 16] },
  near: 460,
  far: 630,
  /** Here they wait for each other before they come: out of the light, and too far away to keep anybody awake. */
  ring: [335, 400],
  capDesktop: 300,
  capPhone: 120,
  bossWave: 5,
  /** Bodies per tick that may appear, so a big wave does not cost a frame. */
  perTick: 3,
  /** Heat around the base makes the whole night a little bigger, at most by this share. */
  heatShare: 0.1,
  /** A side of the base this loud by day is where the first two waves come from. */
  loudAt: 30,
  /** The ninth night: nobody sees the Shepherd in the distance who is further from home than this. */
  awayAt: 640,
  /** This share of a wave follows the trail of a player who is away from home. */
  hunters: 0.3,
  /** A noise of his own that carries further than this shows them where he is, and so does a light in the open. */
  trailNoise: 100,
  /** So far around the end of the trail they look for him, and with this chance per look, ten a second, they give up. */
  search: 110,
  giveUp: 0.004,
  /** Closer than this at dawn they fight on; the others go home. */
  staysAt: 200,
  /** Seconds they walk at most: houses stand in the way of some, and those lie down where they have got to. */
  wayHome: 90,
  /** Share of the night the player must spend near the base for the night to count. */
  homeShare: 0.5,
} as const;

/**
 * Giants come one at a time and only with the last waves, so the first one is an event and never a pile.
 * The number counts the waves that may bring one, by night; endless nights go on with the last entry.
 */
export const GIANT_WAVES: readonly number[] = [0, 0, 0, 0, 0, 1, 1, 2, 3, 3, 4];

/**
 * Red nights grow by 9 percent a night from where the story stopped, calm ones are smaller by a fifth.
 * `most` keeps the arithmetic of night 200 in bounds; the stage is full long before.
 */
export const ENDLESS = { grow: 1.09, redEvery: 3, redBase: 220, calmShare: 0.8, most: 30_000 } as const;

/** What the average player owns when a night begins. The balance bot starts from these rows. */
export interface Loadout {
  wall: number;
  projectors: number;
  barbed: number;
  turrets: number;
  guards: number;
  ammo: number;
  shells: number;
  bandages: number;
  molotovs: number;
  wallKind: StructureKind;
  /** Best thing to strike with. */
  blade: WeaponId;
}

const l = (
  wall: number,
  projectors: number,
  barbed: number,
  turrets: number,
  guards: number,
  ammo: number,
  shells: number,
  bandages: number,
  molotovs: number,
  wallKind: StructureKind,
  blade: WeaponId,
): Loadout => ({
  wall,
  projectors,
  barbed,
  turrets,
  guards,
  ammo,
  shells,
  bandages,
  molotovs,
  wallKind,
  blade,
});

export const LOADOUTS: readonly Loadout[] = [
  l(300, 1, 0, 0, 0, 24, 0, 1, 0, 'barricade', 'crowbar'),
  l(300, 1, 2, 0, 0, 40, 0, 2, 0, 'barricade', 'crowbar'),
  l(500, 1, 6, 0, 0, 80, 0, 2, 1, 'reinforced', 'crowbar'),
  l(700, 2, 6, 0, 0, 60, 8, 2, 1, 'reinforced', 'spiked'),
  l(900, 2, 8, 0, 1, 70, 10, 3, 1, 'reinforced', 'spiked'),
  l(900, 3, 8, 1, 1, 130, 16, 3, 2, 'reinforced', 'spiked'),
  l(1200, 3, 8, 1, 2, 90, 16, 3, 2, 'steelWall', 'machete'),
  l(1600, 3, 8, 1, 2, 110, 20, 4, 2, 'steelWall', 'machete'),
  l(2000, 4, 8, 2, 3, 150, 24, 4, 3, 'steelWall', 'machete'),
  l(2400, 5, 8, 3, 3, 260, 30, 5, 3, 'steelWall', 'machete'),
];
