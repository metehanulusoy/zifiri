import type { ItemId } from './items.ts';
import type { ContainerKind, LootEntry, LootTable } from './loot-def.ts';
import type { RegionKey } from './regions.ts';

type Row = readonly [id: ItemId, lo: number, hi: number, weight: number];

const t = (time: number, lo: number, hi: number, ...rows: Row[]): LootTable => ({
  time,
  rolls: [lo, hi],
  entries: rows.map(([id, a, b, weight]): LootEntry => ({ id, n: [a, b], weight })),
});

/**
 * What every kind of furniture may hold: item, fewest, most, weight. The numbers are tuned so that a day
 * with 38 searches in a generated town brings the income in INCOME; tests/unit/loot.test.ts walks ten such days.
 */
// prettier-ignore
export const LOOT: Record<ContainerKind, LootTable> = {
  // Outdoors.
  trunk: t(2.4, 1, 3, ['metal', 3, 5, 34], ['wood', 2, 5, 8], ['parts', 1, 3, 20], ['cloth', 1, 2, 5], ['fuel', 1, 2, 27],
    ['ammo9', 6, 12, 8], ['water', 1, 1, 5], ['flare', 1, 1, 2], ['bandage', 1, 1, 2], ['shells', 3, 5, 8], ['spear', 1, 1, 1]),
  logs: t(1.8, 1, 1, ['wood', 6, 10, 1]),
  fireEngine: t(3, 2, 3, ['metal', 4, 6, 27], ['parts', 1, 3, 16], ['cloth', 2, 3, 7], ['bandage', 1, 2, 8], ['water', 1, 2, 8],
    ['fuel', 1, 2, 17], ['medkit', 1, 1, 3], ['flare', 1, 1, 6]),
  tackle: t(2.4, 1, 2, ['rod', 1, 1, 12], ['food', 1, 1, 11], ['wood', 3, 5, 13], ['cloth', 1, 2, 6], ['fuel', 1, 1, 12],
    ['metal', 2, 3, 13]),
  crate: t(2, 1, 3, ['wood', 4, 8, 23], ['metal', 3, 6, 34], ['nails', 10, 20, 5], ['parts', 1, 2, 11], ['ammo9', 6, 12, 7],
    ['water', 1, 2, 7], ['food', 1, 1, 6], ['cloth', 1, 3, 5], ['chem', 1, 2, 6], ['fuel', 1, 1, 9]),
  bin: t(1.5, 0, 1, ['metal', 1, 3, 34], ['wood', 1, 3, 13], ['cloth', 1, 1, 7], ['food', 1, 1, 3], ['parts', 1, 1, 10]),
  barrel: t(1.8, 1, 2, ['fuel', 1, 2, 30], ['metal', 2, 4, 34], ['wood', 3, 5, 11], ['chem', 1, 2, 10]),
  stall: t(1.6, 1, 2, ['wood', 3, 5, 19], ['food', 1, 1, 13], ['water', 1, 1, 11], ['tea', 1, 2, 9], ['cloth', 1, 1, 5],
    ['candle', 1, 2, 7]),
  container: t(3, 2, 3, ['metal', 5, 8, 38], ['wood', 4, 7, 13], ['parts', 2, 4, 18], ['fuel', 1, 3, 17], ['nails', 15, 30, 6],
    ['chem', 1, 2, 6], ['cloth', 1, 3, 4]),
  granary: t(2.6, 2, 3, ['food', 1, 2, 34], ['tea', 1, 2, 9], ['wood', 3, 6, 16], ['cloth', 1, 3, 13], ['metal', 2, 4, 12],
    ['candle', 1, 2, 5]),
  // Homes.
  cupboard: t(1.6, 1, 2, ['wood', 2, 4, 18], ['metal', 2, 4, 34], ['food', 1, 1, 19], ['water', 1, 1, 17], ['tea', 1, 1, 4],
    ['candle', 1, 2, 4], ['chem', 1, 1, 10], ['fuel', 1, 1, 9], ['ammo9', 5, 8, 5], ['parts', 1, 1, 6]),
  drawer: t(1.5, 0, 3, ['metal', 1, 3, 27], ['wood', 1, 3, 11], ['ammo9', 6, 12, 17], ['flashcell', 1, 1, 9], ['candle', 1, 2, 4],
    ['cloth', 1, 1, 5], ['parts', 1, 2, 16], ['bandage', 1, 1, 4], ['shells', 2, 4, 9], ['clock', 1, 1, 3]),
  fridge: t(1.6, 1, 2, ['metal', 2, 4, 29], ['food', 1, 1, 19], ['water', 1, 2, 19], ['parts', 1, 2, 10]),
  wardrobe: t(2, 1, 2, ['cloth', 2, 4, 18], ['wood', 3, 6, 19], ['ammo9', 6, 10, 10], ['shells', 3, 6, 15], ['coat', 1, 1, 4],
    ['machete', 1, 1, 2]),
  bookshelf: t(1.8, 1, 2, ['wood', 3, 6, 24], ['candle', 1, 2, 4], ['flashcell', 1, 1, 5], ['ammo9', 4, 8, 5]),
  // Shops.
  shelfFood: t(1.8, 1, 2, ['wood', 2, 5, 15], ['metal', 2, 4, 22], ['food', 1, 1, 21], ['water', 1, 1, 15], ['tea', 1, 1, 4],
    ['candle', 1, 2, 3]),
  shelfGoods: t(2, 1, 3, ['metal', 3, 5, 31], ['wood', 3, 5, 16], ['nails', 10, 20, 5], ['chem', 1, 2, 10], ['cloth', 1, 2, 4],
    ['flashcell', 1, 1, 4], ['candle', 1, 3, 3], ['parts', 1, 2, 13], ['ammo9', 6, 10, 5], ['fuel', 1, 1, 12]),
  counter: t(1.8, 1, 3, ['ammo9', 8, 14, 22], ['wood', 2, 5, 11], ['metal', 2, 4, 20], ['flashcell', 1, 1, 5], ['candle', 1, 2, 3],
    ['water', 1, 1, 5], ['parts', 1, 2, 10], ['shells', 3, 6, 12]),
  clothRack: t(1.8, 1, 2, ['cloth', 2, 4, 24], ['wood', 2, 4, 8], ['metal', 1, 3, 11], ['coat', 1, 1, 4]),
  mailbag: t(2, 0, 2, ['cloth', 1, 1, 8], ['wood', 1, 3, 8], ['food', 1, 1, 5], ['clock', 1, 1, 5], ['flashcell', 1, 1, 5],
    ['candle', 1, 2, 5], ['parts', 1, 2, 13], ['ammo9', 5, 10, 7]),
  safe: t(3, 2, 2, ['ammo9', 14, 24, 18], ['shells', 4, 8, 12], ['silencer', 1, 1, 5], ['bigmag', 1, 1, 5], ['medkit', 1, 1, 6],
    ['antibiotic', 1, 1, 6], ['parts', 2, 3, 9]),
  // School and offices.
  desk: t(1.6, 0, 3, ['wood', 2, 5, 17], ['metal', 2, 4, 25], ['ammo9', 6, 12, 12], ['flashcell', 1, 1, 8], ['candle', 1, 2, 3],
    ['parts', 1, 2, 15], ['water', 1, 1, 4], ['food', 1, 1, 4], ['bandage', 1, 1, 2], ['shells', 2, 4, 5]),
  locker: t(1.8, 0, 3, ['metal', 2, 5, 29], ['ammo9', 6, 14, 15], ['cloth', 1, 3, 8], ['shells', 3, 6, 14], ['bandage', 1, 1, 6],
    ['water', 1, 1, 8], ['food', 1, 1, 6], ['flashcell', 1, 1, 5], ['gunlight', 1, 1, 2], ['nails', 10, 20, 4]),
  backpack: t(1.5, 1, 2, ['food', 1, 1, 14], ['water', 1, 1, 14], ['cloth', 1, 1, 7], ['flashcell', 1, 1, 6], ['bandage', 1, 1, 5],
    ['ammo9', 5, 8, 7], ['candle', 1, 1, 5]),
  // Work places.
  toolbox: t(2.2, 1, 3, ['metal', 3, 6, 36], ['parts', 1, 3, 25], ['nails', 15, 30, 8], ['wood', 2, 4, 8], ['fuse', 1, 1, 4],
    ['fuel', 1, 2, 14], ['nailgun', 1, 1, 4], ['gunlight', 1, 1, 2]),
  machine: t(2.6, 1, 2, ['metal', 3, 6, 45], ['parts', 1, 3, 30], ['fuel', 1, 2, 25], ['chem', 1, 2, 6]),
  fuelTank: t(2.6, 1, 2, ['fuel', 2, 4, 55], ['metal', 2, 4, 22], ['chem', 1, 2, 6]),
  teaSacks: t(1.8, 1, 2, ['tea', 1, 2, 20], ['cloth', 2, 4, 16], ['wood', 3, 6, 16], ['machete', 1, 1, 4]),
  // Hospital and laboratory.
  medicine: t(1.8, 1, 2, ['bandage', 1, 2, 19], ['chem', 1, 2, 21], ['antibiotic', 1, 1, 4], ['medkit', 1, 1, 3], ['cloth', 1, 2, 8],
    ['water', 1, 1, 6], ['metal', 1, 3, 16]),
  hospitalCart: t(1.8, 1, 2, ['bandage', 1, 1, 19], ['chem', 1, 2, 18], ['cloth', 1, 2, 10], ['antibiotic', 1, 1, 5],
    ['medkit', 1, 1, 4], ['metal', 2, 4, 20]),
  labCabinet: t(2.2, 1, 2, ['chem', 1, 3, 24], ['parts', 1, 3, 18], ['antibiotic', 1, 1, 6], ['metal', 2, 4, 22],
    ['flashcell', 1, 1, 4], ['medkit', 1, 1, 3]),
  // Arms.
  weaponRack: t(2.6, 2, 3, ['ammo9', 14, 26, 20], ['shells', 4, 8, 16], ['rifle', 4, 8, 10], ['metal', 3, 5, 13], ['smg', 1, 1, 9],
    ['vest', 1, 1, 7], ['flare', 1, 2, 8], ['silencer', 1, 1, 4], ['bigmag', 1, 1, 4], ['bag36', 1, 1, 5]),
  hunting: t(2.4, 1, 2, ['shells', 4, 8, 27], ['arrows', 4, 8, 14], ['rifle', 2, 5, 8], ['cloth', 1, 2, 6], ['food', 1, 1, 10],
    ['wood', 3, 5, 10], ['bow', 1, 1, 4], ['coat', 1, 1, 4]),
  // Pockets of the dead.
  body: t(1.5, 0, 1, ['ammo9', 4, 8, 23], ['cloth', 1, 1, 11], ['metal', 1, 2, 11], ['candle', 1, 1, 4], ['flashcell', 1, 1, 3],
    ['food', 1, 1, 3], ['water', 1, 1, 3], ['bandage', 1, 1, 2], ['shells', 1, 3, 8]),
};

/** Average income of a day, the yardstick for LOOT. Shells count from the day SHELLS_FROM on. */
export const SHELLS_FROM = 4;
export const INCOME = {
  searches: 38,
  perDay: {
    wood: 50,
    metal: 45,
    parts: 9,
    cloth: 8,
    fuel: 5,
    chem: 5,
    ammo9: 45,
    shells: 10,
    bandage: 2,
    flashcell: 2,
    food: 3,
    water: 4,
  },
} as const;

type Mix = Partial<Record<ContainerKind, number>>;

/** Which furniture stands where, in percent, counted in eight generated towns; `body` is a guess. Scavengers search by it. */
// prettier-ignore
export const REGION_MIX: Record<RegionKey, Mix> = {
  station: { crate: 11, barrel: 11, locker: 11, cupboard: 11, toolbox: 11, bin: 10, logs: 7, fireEngine: 5, drawer: 5, wardrobe: 5, fridge: 5, shelfGoods: 5, trunk: 1 },
  market: { crate: 17, shelfGoods: 10, desk: 8, shelfFood: 7, medicine: 7, clothRack: 7, cupboard: 7, counter: 6, stall: 5, drawer: 4, bin: 4, fridge: 4, bookshelf: 3, barrel: 2, mailbag: 2, toolbox: 2, body: 8 },
  houses: { drawer: 27, cupboard: 24, wardrobe: 15, fridge: 9, logs: 9, barrel: 6, medicine: 4, trunk: 2, crate: 2, bin: 1, stall: 1, bookshelf: 1, body: 8 },
  school: { backpack: 24, bookshelf: 14, locker: 11, wardrobe: 7, medicine: 6, logs: 6, drawer: 6, desk: 4, cupboard: 4, crate: 4, barrel: 3, shelfGoods: 2, trunk: 2, toolbox: 2, shelfFood: 2, fridge: 2, body: 8 },
  forest: { logs: 19, cupboard: 14, shelfFood: 12, machine: 9, drawer: 7, wardrobe: 7, tackle: 6, crate: 5, backpack: 4, toolbox: 4, barrel: 3, desk: 3, locker: 2, body: 8 },
  industry: { shelfGoods: 22, crate: 19, desk: 13, logs: 10, toolbox: 8, machine: 6, trunk: 5, barrel: 5, bookshelf: 3, locker: 2, medicine: 2, fuelTank: 2, container: 1, body: 8 },
  teaFactory: { teaSacks: 19, crate: 14, shelfGoods: 12, machine: 7, labCabinet: 7, desk: 5, locker: 5, trunk: 4, logs: 4, drawer: 3, cupboard: 3, toolbox: 3, wardrobe: 3, medicine: 2, granary: 1, body: 8 },
  hospital: { medicine: 28, drawer: 18, hospitalCart: 16, desk: 6, cupboard: 6, logs: 4, trunk: 3, crate: 3, locker: 2, counter: 2, labCabinet: 2, fridge: 2, bin: 2, wardrobe: 2, body: 8 },
  checkpoint: { locker: 34, crate: 26, weaponRack: 9, cupboard: 7, trunk: 6, barrel: 3, fridge: 3, desk: 3, logs: 3, drawer: 2, medicine: 2, container: 2, body: 8 },
  tower: { crate: 17, desk: 14, toolbox: 14, logs: 14, barrel: 13, shelfGoods: 8, trunk: 5, machine: 5, shelfFood: 5, drawer: 3, body: 8 },
  lab: { labCabinet: 39, locker: 21, machine: 12, desk: 8, medicine: 6, hospitalCart: 5, crate: 3, wardrobe: 3, trunk: 2, body: 8 },
};

/** Where an ordinary player goes on days 1 to 10. */
export const OUTINGS: readonly (readonly RegionKey[])[] = [
  ['market', 'houses'],
  ['houses', 'market'],
  ['school', 'houses'],
  ['industry', 'school'],
  ['industry', 'market'],
  ['teaFactory', 'houses'],
  ['hospital', 'market'],
  ['checkpoint', 'houses'],
  ['tower', 'industry'],
  ['lab', 'houses'],
];

export const SEARCH = {
  /** After this many empty places in a row the next one holds something. */
  dry: 2,
  /** Rooms without a window hold one thing more. */
  darkBonus: 1,
  /** Weapons and clothes that were found before turn up this much less often. */
  again: 0.2,
  /** Endless mode: every so many days a share of the emptied places is full again. */
  refillDays: 5,
  refillShare: 0.5,
  /** Reach to the edge of the furniture, and how far one may step away from an open one. */
  reach: 20,
  leave: 40,
  /** Hands that are at it already reach this far for the next pockets. */
  next: 32,
} as const;

/** Weapons nobody should miss: from this day on the next fitting place holds one, with rounds for it. */
export const PROMISES: readonly {
  id: ItemId;
  day: number;
  ammo: ItemId;
  n: number;
  in: readonly ContainerKind[];
}[] = [
  {
    id: 'pistol',
    day: 2,
    ammo: 'ammo9',
    n: 24,
    in: ['counter', 'drawer', 'desk', 'locker', 'wardrobe', 'safe', 'trunk', 'hunting', 'weaponRack', 'toolbox'],
  },
  {
    id: 'shotgun',
    day: 4,
    ammo: 'shells',
    n: 8,
    in: ['wardrobe', 'locker', 'trunk', 'hunting', 'weaponRack', 'counter', 'safe', 'container', 'shelfGoods'],
  },
];

/** Things in the hand, on the ground and on the work bench. */
export const HANDS = {
  /** Walking over it is enough for material and ammunition; the rest is picked up by hand. */
  pickup: 14,
  /** What the player put down himself waits until he has been this far away. */
  forget: 40,
  /** Things on the ground lie together when they are this close. */
  heap: 12,
  mostDrops: 260,
  /** Food and drink are refused above this, medicine at full health. */
  full: 96,
  /** A battery is only worth changing below this share. */
  chargeBelow: 0.9,
  serviceBelow: 0.98,
  candleGap: 11,
} as const;

/** At the bench and at the fire. */
export const CRAFT = {
  /** Most pieces ordered at once. */
  most: 20,
  fireReach: 60,
  truckTime: 4,
} as const;

/** Hammer work. Prices and speeds stand in structures.ts. */
export const WORK = {
  /** Seconds between two blows. */
  stroke: 0.36,
  /** Small things are not whole again in the blink of an eye: a full repair takes at least this long. */
  shortest: 1.5,
  /** Faster repairs with every small gift from spare skill choices. */
  perGift: 0.05,
  /** Seconds of taking apart, per second of building. */
  dismantle: 0.7,
  /** Under this share of its health a thing asks to be mended before it is used. */
  broken: 0.6,
  /** Pieces of wood that burn in a new camp fire. */
  firstFire: 2,
} as const;

/** The home: power, sleep, moving house and harvest. */
export const HOME = {
  /** Switches work this far from a generator. */
  switchRange: 400,
  /** Seconds to pour one can of fuel, to load a turret, to pick or to light something. */
  pour: 0.6,
  load: 0.8,
  pick: 0.6,
  spareFuse: 2,
  /** Under this much fuel the generator starts to cough. */
  lowFuel: 1,
  /** Seconds one can lasts at full load, see BUILD.generatorIdle. */
  canLasts: 90,
  /** Radians the floodlight turns in a second. */
  turn: 3,
  /** Seconds a floodlight needs to its full brightness, and to go dark. */
  warm: 1.2,
  cool: 0.3,
  /** Awake zombies closer than this keep the player out of bed, and so does a wave that comes this soon. */
  safe: 320,
  beforeWave: 10,
  /** Somebody this rested does not fall asleep. */
  rested: 97,
  /** Seconds before moving about ends the sleep, and how near a searching zombie may come to a sleeper. */
  settle: 0.7,
  startle: 150,
  /** Wetness per second that a roof of one's own takes away, on top of what dries by itself. */
  dry: 2.4,
  /** Days of harvest and water that pile up. */
  piles: 3,
  /** Seconds of rain that fill one more bottle. */
  rainBottle: 100,
  /** A zombie on the fire puts it out. */
  trample: 9,
  /** Fuel in the generator and things in the chest on the first morning. */
  startFuel: 3,
  startChest: [
    ['wood', 6],
    ['water', 1],
    ['candle', 2],
    ['flare', 1],
  ] as readonly (readonly [ItemId, number])[],
} as const;
