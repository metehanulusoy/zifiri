import type { Color } from '../../data/palette.ts';
import type { Vox } from '../vox.ts';
import { FURNITURE_MODELS } from './furniture.ts';
import { LANDMARK_MODELS } from './landmarks.ts';
import * as N from './nature.ts';
import * as S from './street.ts';
import * as V from './vehicles.ts';

const CAR_COLORS: Color[] = ['red', 'blue', 'olive', 'mustard', 'bone', 'signblue', 'ash'];
const BUS_COLORS: Color[] = ['snow', 'bone', 'cream'];

/** Every static prop by name. The variant picks shape and colour. */
export const PROP_MODELS: Record<string, (variant: number) => Vox> = {
  ...LANDMARK_MODELS,
  ...FURNITURE_MODELS,
  pine: N.pine,
  tree: N.tree,
  deadTree: N.deadTree,
  bush: N.bush,
  tea: N.tea,
  rock: N.rock,
  stump: N.stump,
  logs: N.logs,
  reeds: N.reeds,
  cliff: N.cliff,
  car: k => V.car({ body: CAR_COLORS[k % CAR_COLORS.length], wreck: k >= CAR_COLORS.length }),
  minibus: k => V.minibus({ body: BUS_COLORS[k % 3], wreck: k >= 3 }),
  truckWreck: k => V.truck({ body: CAR_COLORS[(k + 2) % CAR_COLORS.length], wreck: true, load: k % 3 }),
  fireEngine: V.fireEngine,
  boat: V.boat,
  crate: S.crate,
  crates: S.crates,
  bin: S.bin,
  barrel: S.barrel,
  lampPost: k => S.lampPost(k === 1),
  pole: S.pole,
  bench: S.bench,
  fountain: S.fountain,
  stall: S.stall,
  signPost: S.signPost,
  sandbags: S.sandbags,
  cone: S.cone,
  container: S.container,
  rubble: S.rubble,
  tank: S.tank,
  radioMast: k => S.radioMast(k === 1),
  chimney: S.chimney,
  acUnit: S.acUnit,
};
