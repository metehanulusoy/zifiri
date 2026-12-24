/** What things are made of, for the ear: grounds, items, structures, weapons and the kinds of the dead. */
import { ITEMS, type ItemId } from '../data/items.ts';
import type { StructureKind } from '../data/structures.ts';
import { WEAPON_IDS, type WeaponId } from '../data/weapons.ts';
import type { ZombieKind } from '../data/zombies.ts';
import { Ground } from '../world/grid.ts';
import type { SoundId } from './bank.ts';

const STEPS: Record<number, SoundId> = {
  [Ground.Grass]: 'stepGrass',
  [Ground.Forest]: 'stepDirt',
  [Ground.Dirt]: 'stepDirt',
  [Ground.Mud]: 'stepMud',
  [Ground.Asphalt]: 'stepHard',
  [Ground.Sidewalk]: 'stepHard',
  [Ground.Yard]: 'stepHard',
  [Ground.Gravel]: 'stepGravel',
  [Ground.Sand]: 'stepDirt',
  [Ground.Water]: 'stepSplash',
  [Ground.Tea]: 'stepGrass',
  [Ground.Concrete]: 'stepHard',
  [Ground.Wood]: 'stepWood',
  [Ground.Tiles]: 'stepHard',
  [Ground.Carpet]: 'stepSoft',
  [Ground.Field]: 'stepMud',
  [Ground.Rock]: 'stepHard',
  [Ground.Lino]: 'stepSoft',
  [Ground.Metal]: 'stepMetal',
  [Ground.Plank]: 'stepWood',
};

/** Snow only lies where no roof is. */
export const stepOn = (ground: number, snow: boolean): SoundId =>
  snow ? 'stepSnow' : (STEPS[ground] ?? 'stepDirt');

const PICK: Partial<Record<ItemId, SoundId>> = {
  wood: 'pickWood',
  cloth: 'pickSoft',
  fuel: 'pickGlass',
  chem: 'pickGlass',
  spiked: 'pickWood',
  spear: 'pickWood',
  bow: 'pickWood',
  arrows: 'pickWood',
  water: 'pickGlass',
  tea: 'pickGlass',
  molotov: 'pickGlass',
  sample1: 'pickGlass',
  sample2: 'pickGlass',
  sample3: 'pickGlass',
  cure: 'pickGlass',
  candle: 'pickSoft',
  torch: 'pickWood',
  coat: 'pickSoft',
  vest: 'pickSoft',
  bag28: 'zip',
  bag36: 'zip',
  tyre: 'pickSoft',
  rod: 'pickWood',
  book: 'paper',
  bandage: 'pickSoft',
  medkit: 'zip',
  antibiotic: 'pills',
};

const ITEM_IDS = Object.keys(ITEMS) as ItemId[];
export const itemAt = (index: number): ItemId | null => ITEM_IDS[index] ?? null;

/** Taking something into the hand. */
export function pickOf(id: ItemId | null): SoundId {
  return (id && PICK[id]) ?? 'pickMetal';
}

const WOODEN = new Set<StructureKind>([
  'barricade',
  'gate',
  'spikes',
  'rainCatcher',
  'garden',
  'workbench',
  'infirmary',
  'bed',
  'campfire',
  'chest',
  'torchStand',
]);
export const isWooden = (kind: StructureKind): boolean => WOODEN.has(kind);

/** How a gun sounds, and the echo that belongs to it. */
export interface GunVoice {
  shot: SoundId;
  /** Slopes answer outdoors, walls indoors. */
  far: SoundId | null;
  /** Mechanism after the shot, seconds later. */
  after: SoundId | null;
  wait: number;
  casing: boolean;
}

const gun = (
  shot: SoundId,
  far: SoundId | null,
  after: SoundId | null = null,
  wait = 0,
  casing = true,
): GunVoice => ({
  shot,
  far,
  after,
  wait,
  casing,
});

export const GUNS: Partial<Record<WeaponId, GunVoice>> = {
  pistol: gun('pistol', 'valleySmall'),
  shotgun: gun('shotgun', 'valleyBig', 'pump', 0.32),
  smg: gun('smg', 'valleySmall'),
  sniper: gun('rifle', 'valleyLong', 'bolt', 0.42),
  bow: gun('bow', null, null, 0, false),
  nailgun: gun('nailgun', null, null, 0, false),
};
export const weaponAt = (index: number): WeaponId | null => WEAPON_IDS[index] ?? null;

/** Reloading as clicks: at which share of the time which part moves. */
export const RELOAD: Partial<Record<WeaponId, readonly (readonly [number, SoundId])[]>> = {
  pistol: [
    [0, 'magOut'],
    [0.46, 'magIn'],
    [0.79, 'rack'],
  ],
  smg: [
    [0, 'magOut'],
    [0.46, 'magIn'],
    [0.79, 'rack'],
  ],
  sniper: [
    [0, 'magOut'],
    [0.5, 'magIn'],
    [0.8, 'bolt'],
  ],
  nailgun: [
    [0, 'magOut'],
    [0.55, 'magIn'],
  ],
  shotgun: [[0.45, 'shell']],
  bow: [[0.3, 'nock']],
  flamer: [[0.08, 'pour']],
};

/** Voices of a kind: idle, struck, dying, striking and drawing breath for something worse. */
export interface Throat {
  idle: SoundId;
  hit: SoundId;
  die: SoundId | null;
  lunge: SoundId | null;
  draw: SoundId | null;
  /** Pitch of the borrowed ones. */
  shift: number;
  /** Seconds between two sounds while it hunts. */
  every: readonly [number, number];
}

const throat = (
  idle: SoundId,
  hit: SoundId,
  die: SoundId | null,
  lunge: SoundId | null,
  shift: number,
  every: readonly [number, number],
  draw: SoundId | null = null,
): Throat => ({ idle, hit, die, lunge, shift, every, draw });

export const THROATS: Record<ZombieKind, Throat> = {
  walker: throat('walkerIdle', 'walkerHit', 'walkerDie', 'lunge', 1, [2.6, 5.4]),
  runner: throat('runnerIdle', 'runnerHit', 'runnerDie', 'lunge', 1.18, [1.5, 2.8]),
  crawler: throat('crawlerIdle', 'crawlerHit', 'crawlerDie', 'lunge', 0.86, [2, 4]),
  screamer: throat('screamerIdle', 'runnerHit', 'screamerDie', null, 1.32, [3, 6], 'screamDraw'),
  spitter: throat('spitterIdle', 'spitterHit', 'spitterDie', 'lunge', 0.92, [2.6, 5], 'spitDraw'),
  // Its last sound is the burst, and that comes with the explosion.
  boomer: throat('boomerIdle', 'boomerHit', null, 'boomerSwell', 1, [2.4, 4.6]),
  armored: throat('armoredIdle', 'armoredHit', 'armoredDie', 'lunge', 0.74, [2.8, 5.4]),
  giant: throat('giantIdle', 'giantHit', 'giantDie', 'giantCharge', 1.08, [3, 6], 'giantDraw'),
  shade: throat('shadeIdle', 'shadeHit', 'shadeDie', 'shadeIdle', 1.25, [1.8, 3.6]),
  shepherd: throat('shepherdIdle', 'shepherdHit', 'shepherdDie', 'staff', 1, [4, 7], 'roarDraw'),
};
