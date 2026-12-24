import { prop, type PropDef } from './prop-def.ts';
import { ROOM_PROPS } from './props-room.ts';
import { TOWN_PROPS } from './props-town.ts';

const d = prop;

const STREET_PROPS = {
  pine: d(8, 8, 2),
  tree: d(8, 8, 2),
  deadTree: d(8, 8, 2),
  bush: d(0, 0, 0),
  tea: d(16, 16, 1),
  rock: d(16, 16, 1),
  stump: d(8, 8, 1),
  logs: d(24, 8, 1, 'logs'),
  reeds: d(0, 0, 0),
  cliff: d(16, 16, 2),
  car: d(32, 16, 1, 'trunk', true),
  minibus: d(40, 16, 2, 'trunk', true),
  truckWreck: d(40, 16, 1, 'trunk', true),
  fireEngine: d(56, 24, 2, 'fireEngine'),
  boat: d(32, 16, 1, 'tackle'),
  crate: d(16, 16, 1, 'crate'),
  crates: d(24, 24, 1, 'crate'),
  bin: d(16, 16, 1, 'bin'),
  barrel: d(8, 8, 1, 'barrel'),
  lampPost: d(4, 4, 0),
  pole: d(4, 4, 0),
  bench: d(8, 24, 1),
  fountain: d(40, 40, 1),
  stall: d(16, 32, 1, 'stall'),
  signPost: d(0, 0, 0),
  sandbags: d(8, 32, 1),
  cone: d(0, 0, 0),
  container: d(64, 32, 2, 'container'),
  rubble: d(16, 16, 1),
  tank: d(32, 32, 2),
  radioMast: d(32, 32, 2),
  chimney: d(0, 0, 0),
  acUnit: d(0, 0, 0),
} as const satisfies Record<string, PropDef>;

export const PROPS = { ...STREET_PROPS, ...TOWN_PROPS, ...ROOM_PROPS };

export type PropKind = keyof typeof PROPS;
export type { PropDef };
