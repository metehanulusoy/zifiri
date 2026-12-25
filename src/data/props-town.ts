import { prop, type PropDef } from './prop-def.ts';

const d = prop;

/** Landmarks and outdoor things that only the town generator uses. Models face +x. */
export const TOWN_PROPS = {
  // Rock that closes the valley: one, two and three tiles wide.
  crag: d(16, 16, 2),
  bluff: d(32, 32, 2),
  massif: d(48, 48, 2),
  /** Step in a slope: bare rock towards +x, grown over behind. */
  ledge: d(16, 16, 1),
  boulder: d(24, 24, 2),
  /** Mouth of the road tunnel in the northern pass. */
  tunnel: d(32, 96, 2),
  // Forest floor.
  fallenTree: d(40, 8, 1, 'logs'),
  /** Pine torn out by the landslide. */
  tornPine: d(40, 8, 1),
  fern: d(0, 0, 0),
  mushrooms: d(0, 0, 0),
  flowers: d(0, 0, 0),
  hazel: d(8, 8, 2),
  fruitTree: d(8, 8, 2),
  waterfall: d(16, 32, 2),
  // Gardens and fields.
  kale: d(0, 0, 0),
  corn: d(0, 0, 0),
  pumpkins: d(0, 0, 0),
  beanPoles: d(0, 0, 0),
  scarecrow: d(0, 0, 0),
  haystack: d(24, 24, 1),
  coop: d(16, 24, 1),
  hives: d(8, 24, 1),
  well: d(24, 24, 1),
  /** Stone street fountain with a trough, always running. */
  spring: d(16, 32, 1),
  washLine: d(0, 0, 0),
  woodpile: d(8, 24, 1, 'logs'),
  wheelbarrow: d(16, 8, 1),
  /** Granary on stilts, the pride of an old farmyard. */
  serender: d(40, 40, 2, 'granary'),
  tractor: d(32, 16, 1, 'trunk'),
  trailer: d(32, 16, 1, 'crate'),
  greenhouse: d(32, 48, 1),
  // Tea.
  teaRack: d(16, 32, 1),
  teaBaskets: d(0, 0, 0),
  // Streets and the square.
  cafeTable: d(16, 16, 1),
  planter: d(8, 24, 1),
  clockPost: d(8, 8, 2),
  busStop: d(16, 48, 2),
  noticeStand: d(8, 24, 1),
  phoneBox: d(16, 16, 2),
  hydrant: d(0, 0, 0),
  fruitCrates: d(16, 16, 1, 'stall'),
  siren: d(8, 8, 2),
  dish: d(0, 0, 0),
  solarTank: d(0, 0, 0),
  roofVent: d(0, 0, 0),
  // Works.
  waterTower: d(40, 40, 2),
  gasPump: d(16, 16, 2, 'fuelTank'),
  priceBoard: d(8, 24, 2),
  pallets: d(16, 16, 1),
  spool: d(16, 16, 1),
  pipes: d(48, 16, 1),
  lumber: d(40, 16, 1, 'logs'),
  scrap: d(32, 32, 1, 'machine'),
  transformer: d(24, 32, 2),
  forklift: d(24, 16, 1),
  smokestack: d(24, 24, 2),
  tyreStack: d(16, 16, 1),
  // School yard.
  slide: d(40, 8, 1),
  swing: d(8, 40, 1),
  seesaw: d(8, 40, 1),
  hoop: d(8, 8, 2),
  bikeRack: d(8, 32, 1),
  // Hospital.
  ambulance: d(40, 16, 2, 'trunk', true),
  helipad: d(0, 0, 0),
  aidTent: d(48, 32, 2, 'medicine'),
  // Checkpoint.
  barrierArm: d(8, 48, 1),
  roadBlock: d(8, 32, 1),
  razorWire: d(8, 32, 1),
  tankTrap: d(16, 16, 1),
  tent: d(48, 32, 2, 'crate'),
  watchTower: d(32, 32, 2),
  floodlight: d(16, 16, 2),
  armyCrate: d(16, 16, 1, 'crate'),
  // Lake, stream and forest camps.
  mooring: d(0, 0, 0),
  nets: d(8, 32, 1),
  waterWheel: d(16, 32, 2),
  campTent: d(32, 24, 1, 'backpack'),
  // Tower and laboratory.
  bigDish: d(32, 32, 2),
  airShaft: d(16, 16, 2),
} as const satisfies Record<string, PropDef>;
