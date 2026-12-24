import type { ItemId } from '../../data/items.ts';
import { WEAPONS, type WeaponId } from '../../data/weapons.ts';
import type { Held, Look, Pose } from '../models/person.ts';
import { person } from '../models/person.ts';
import type { Vox } from '../vox.ts';

type Vec = readonly [number, number, number];

/** Eight pictures per pair of steps for people, so that walking looks round. */
export const WALK = 8;
const SWING = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];

const TOOLS: Partial<Record<ItemId, Held>> = {
  torch: 'torch',
  candle: 'torch',
  flashcell: 'flashlight',
  bandage: 'bandage',
  medkit: 'bandage',
  water: 'bottle',
  tea: 'bottle',
  molotov: 'bottle',
  pipebomb: 'bomb',
  clock: 'clock',
  flare: 'flare',
};

export function heldOf(id: ItemId | undefined): Held {
  if (!id) return 'none';
  if (id in WEAPONS) return id as WeaponId;
  return TOOLS[id] ?? 'none';
}

const LONG = new Set<Held>(['shotgun', 'smg', 'sniper', 'flamer', 'nailgun']);
const MELEE = new Set<Held>(['crowbar', 'spiked', 'machete', 'axe', 'hammer']);

/** What a body is doing, in the few numbers a picture needs. */
export interface Doing {
  /** 0..7 within a pair of steps, -1 standing. */
  step: number;
  run: boolean;
  crouch: boolean;
  held: Held;
  /** 0..2 while a blow lands, -1 otherwise. */
  blow: number;
  /** Gun raised, kicked back by a shot. */
  aim: boolean;
  kick: boolean;
  /** Busy hands: 0 or 1 alternate while working. */
  work: number;
  kind: 'free' | 'search' | 'work' | 'use' | 'carry' | 'reload' | 'lie' | 'sit';
}

export function idle(): Doing {
  return {
    step: -1,
    run: false,
    crouch: false,
    held: 'none',
    blow: -1,
    aim: false,
    kick: false,
    work: 0,
    kind: 'free',
  };
}

export function nameOf(d: Doing): string {
  return `${d.kind}${d.work}${d.held}${d.step}${d.run ? 'r' : ''}${d.crouch ? 'c' : ''}${d.blow}${d.aim ? 'a' : ''}${d.kick ? 'k' : ''}`;
}

const REST: Vec = [0, 0, -5];

function armed(d: Doing, base: Pose): Pose {
  const { held } = d;
  if (MELEE.has(held)) {
    if (d.blow === 0) return { ...base, held, lean: -1, right: [-1, 2, 5], left: [3, -1, -2], aim: 0.9, side: 0.1 };
    if (d.blow === 1) return { ...base, held, lean: 2, right: [7, 1, 0], left: [4, 2, -2], aim: 0.1, side: 0.35 };
    if (d.blow === 2)
      return { ...base, held, lean: 2, right: [6, -5, -3], left: [2, 1, -3], aim: -0.25, side: -0.8 };
    return { ...base, held, right: [3, 1, -4], left: base.left, aim: 0.65 };
  }
  if (held === 'spear') {
    if (d.blow === 0) return { ...base, held, right: [-3, 0, -1], left: [5, 3, -1], aim: 0.02 };
    if (d.blow >= 1) return { ...base, held, lean: 3, right: [9, -1, -1], left: [5, 3, -2], aim: 0 };
    return { ...base, held, right: [2, 0, -3], left: base.left, aim: 0.75 };
  }
  if (held === 'bow')
    return d.aim
      ? { ...base, held, right: [6, 0, 0], left: [d.kick ? 0 : 2, 6, 0], aim: 0 }
      : { ...base, held, right: [3, 1, -4], left: base.left, aim: 0 };
  if (held === 'pistol')
    return d.aim
      ? { ...base, held, right: [d.kick ? 5 : 6, -3, d.kick ? 1 : -1], left: [5, 3, -1], muzzle: d.kick }
      : { ...base, held, right: [3, 0, -4], left: base.left, aim: -0.7 };
  if (LONG.has(held))
    return d.aim
      ? { ...base, held, right: [d.kick ? 1 : 2, -1, -1], left: [7, 4, -1], muzzle: d.kick }
      : { ...base, held, right: [1, -1, -4], left: [5, 4, -3], aim: 0.45 };
  if (held === 'torch' || held === 'flare') return { ...base, held, right: [4, 1, 0], aim: 0.8 };
  if (held === 'none') return base;
  return { ...base, held, right: [4, 0, -2], aim: 0.2 };
}

export function poseOf(d: Doing): Pose {
  const swing = d.step < 0 ? 0 : SWING[d.step];
  const stride = swing * (d.run ? 1.5 : d.crouch ? 0.7 : 1);
  const bob = d.step >= 0 && (d.step & 3) === 0 ? 1 : 0;
  const crouch = d.crouch ? 2 : 0;
  const lean = d.run ? 3 : d.crouch ? 2 : d.step >= 0 ? 1 : 0;
  const arms = d.run ? 4 : 2;
  const base: Pose = {
    stride,
    bob,
    crouch,
    lean,
    right: d.step < 0 ? REST : [Math.round(-swing * arms), 0, d.run ? -3 : -5],
    left: d.step < 0 ? REST : [Math.round(swing * arms), 0, d.run ? -3 : -5],
  };
  switch (d.kind) {
    case 'search':
      return { ...base, crouch: 3, lean: 3, right: [6, -1 - d.work, -3 - d.work], left: [6, d.work, -4 + d.work] };
    case 'work':
      return {
        ...base,
        held: 'hammer',
        lean: d.work ? 2 : 0,
        right: d.work ? [7, -1, -2] : [2, 0, 4],
        left: [6, 2, -3],
        aim: d.work ? 0.1 : 0.9,
      };
    case 'use':
      return { ...base, held: d.held, right: [5, -4, d.work ? 1 : 0], left: [4, 3, -1], aim: 0.3 };
    case 'carry':
      return { ...base, held: 'box', right: [7, 0, -2], left: [7, 0, -2] };
    case 'reload':
      return { ...base, held: d.held, right: [4, -1, -2], left: [d.work ? 4 : 2, 3, -3], aim: 0.35 };
    case 'lie':
      return { right: [0, 3, -4], left: [2, -1, -3] };
    case 'sit':
      return { crouch: 3, lean: 0, right: [6, -1, -1], left: [6, 1, -1] };
    default:
      return armed(d, base);
  }
}

/** Builds the body for a posture. Lying ones come back resting on their backs. */
export function bodyOf(look: Look, d: Doing): Vox {
  const v = person(look, poseOf(d));
  return d.kind === 'lie' ? v.pitched(3) : v;
}

/** One quarter of a roll: the crouched body tumbles forward. */
export function tumble(look: Look, quarter: number): Vox {
  return person(look, { crouch: 4, lean: 4, right: [5, -1, -3], left: [5, 1, -3] }).pitched(quarter);
}
