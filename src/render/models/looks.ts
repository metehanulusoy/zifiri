import type { Color } from '../../data/palette.ts';
import type { Role } from '../../data/people.ts';
import type { WhoLook } from '../../data/who.ts';
import type { Recolor } from '../color.ts';
import type { Look } from './person.ts';

/** The player: a volunteer firefighter with a reflective vest. */
export const PLAYER: Look = {
  skin: 'skin1',
  hair: 'hair2',
  hairStyle: 'short',
  shirt: 'orange',
  stripes: 'cream',
  pants: 'jean',
  shoes: 'soot',
};

/** The survivors with a name, the trader, and whoever has no clothes of his own in data/who.ts. Portraits use them too. */
export const SURVIVORS: Record<Role | 'trader', WhoLook & { pack?: Color }> = {
  cook: { skin: 'skin1', hair: 'ash', hairStyle: 'bun', shirt: 'brick', apron: 'bone', pants: 'navy' },
  farmer: {
    skin: 'skin2',
    hair: 'ash',
    hairStyle: 'cap',
    hat: 'olive',
    shirt: 'moss',
    pants: 'bark',
    beard: 'ash',
  },
  mechanic: { skin: 'skin2', hair: 'hair2', hairStyle: 'bun', shirt: 'blue', sleeve: 'skin2', pants: 'navy' },
  doctor: { skin: 'skin1', hair: 'hair2', hairStyle: 'long', shirt: 'snow', pants: 'jean', coat: true },
  marksman: { skin: 'skin3', hair: 'hair1', hairStyle: 'beanie', hat: 'olive', shirt: 'signblue', pants: 'soot' },
  radio: { skin: 'skin1', hair: 'tile', hairStyle: 'messy', shirt: 'mustard', pants: 'jean' },
  trader: {
    skin: 'skin2',
    hair: 'hair1',
    hairStyle: 'cap',
    hat: 'bark',
    shirt: 'plum',
    pants: 'umber',
    pack: 'wood',
    beard: 'hair1',
  },
  stranger: { skin: 'skin1', hair: 'hair2', hairStyle: 'long', shirt: 'rose', pants: 'navy' },
};

/**
 * Clothes for the common dead. Each entry recolours the same baked sprites. None of them wears the orange of the player
 * or the mustard of his coat, or he would be looked for in the crowd.
 */
export const WALKER_CLOTHES = [
  { shirt: 'plum', pants: 'navy', hair: 'hair1' },
  { shirt: 'signblue', pants: 'soot', hair: 'hair2' },
  { shirt: 'olive', pants: 'jean', hair: 'hair1' },
  { shirt: 'teal', pants: 'soot', hair: 'hair1' },
  { shirt: 'felt', pants: 'soot', hair: 'ash' },
  { shirt: 'brick', pants: 'jean', hair: 'hair1' },
  { shirt: 'bone', pants: 'bark', hair: 'hair2' },
  { shirt: 'signgreen', pants: 'navy', hair: 'steel' },
] as const;

export const ZOMBIES: Record<string, Look> = {
  walker: {
    skin: 'zskin',
    hair: 'hair1',
    hairStyle: 'short',
    shirt: 'plum',
    pants: 'navy',
    eyes: 'gold',
    eyesGlow: true,
    blood: 0.09,
    seed: 3,
  },
  runner: {
    skin: 'zskin',
    hair: 'coal',
    hairStyle: 'messy',
    shirt: 'red',
    pants: 'navy',
    eyes: 'gold',
    eyesGlow: true,
    blood: 0.05,
    seed: 5,
  },
  crawler: {
    skin: 'zskin',
    hair: 'feltd',
    hairStyle: 'short',
    shirt: 'moss',
    pants: 'navy',
    eyes: 'gold',
    eyesGlow: true,
    blood: 0.12,
    seed: 7,
  },
  screamer: {
    skin: 'zpale',
    hair: 'coal',
    hairStyle: 'long',
    shirt: 'bone',
    pants: 'bone',
    eyes: 'snow',
    eyesGlow: true,
    mouth: 'gore',
    blood: 0.05,
    seed: 2,
  },
  spitter: {
    skin: 'lime',
    hair: 'moss',
    hairStyle: 'short',
    shirt: 'bark',
    pants: 'soot',
    eyes: 'acid',
    eyesGlow: true,
    mouth: 'acid',
    blood: 0.05,
    seed: 8,
  },
  boomer: {
    skin: 'zskin',
    hair: 'hair1',
    hairStyle: 'short',
    shirt: 'rose',
    pants: 'soot',
    eyes: 'gold',
    eyesGlow: true,
    blood: 0.12,
    bulk: 3,
    tall: 2,
    seed: 4,
  },
  armored: {
    skin: 'zskin',
    hair: 'iron',
    hairStyle: 'helmet',
    hat: 'iron',
    shirt: 'steel',
    sleeve: 'tile2',
    pants: 'soot',
    eyes: 'gold',
    eyesGlow: true,
    bulk: 1,
    seed: 1,
  },
  giant: {
    skin: 'zdark',
    hair: 'hair1',
    hairStyle: 'short',
    shirt: 'bark',
    pants: 'soot',
    eyes: 'ember',
    eyesGlow: true,
    blood: 0.1,
    bulk: 3,
    tall: 13,
    seed: 6,
  },
  shade: {
    skin: 'ink',
    hair: 'ink',
    hairStyle: 'short',
    shirt: 'ink',
    pants: 'ink',
    shoes: 'ink',
    eyes: 'snow',
    eyesGlow: true,
    seed: 1,
  },
  /** Somebody who died and got up again with a full bag. */
  old: { ...PLAYER, skin: 'zskin', eyes: 'gold', eyesGlow: true, blood: 0.1, pack: 'bark', seed: 9 },
};

/** Other clothes for the special ones, so that two of a kind rarely look the same. */
export const SPECIAL_CLOTHES: Record<string, readonly Recolor[]> = {
  runner: [{}, { shirt: 'bone', pants: 'soot' }, { shirt: 'signgreen', pants: 'navy' }, { shirt: 'blue' }],
  crawler: [{}, { shirt: 'brick' }, { shirt: 'felt' }],
  screamer: [{}, { shirt: 'rose', pants: 'rose' }, { shirt: 'mint', pants: 'mint' }],
  spitter: [{}, { shirt: 'umber', pants: 'navy' }],
  boomer: [{}, { shirt: 'olive' }, { shirt: 'blue' }],
  armored: [{}, { shirt: 'iron' }],
  giant: [{}, { shirt: 'felt' }],
};
