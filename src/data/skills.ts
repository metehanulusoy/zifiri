export const SKILL_TREES = ['fight', 'survive', 'build', 'lead'] as const;
export type SkillTree = (typeof SKILL_TREES)[number];

export const SKILL_IDS = [
  'quickHands',
  'coldEye',
  'shove',
  'fastMag',
  'lastBreath',
  'wideSwing',
  'softStep',
  'nightEyes',
  'smallStomach',
  'longWind',
  'strongBlood',
  'packMule',
  'handyman',
  'thrifty',
  'wideBeam',
  'salvager',
  'muffler',
  'thriftyTurret',
  'calmVoice',
  'watchtower',
  'goodScouts',
  'fieldMedics',
  'strongBack',
  'merchantFriend',
] as const;
export type SkillId = (typeof SKILL_IDS)[number];

export interface SkillDef {
  tree: SkillTree;
  value: number;
}

export const SKILLS: Record<SkillId, SkillDef> = {
  quickHands: { tree: 'fight', value: 1.15 },
  coldEye: { tree: 'fight', value: 0.35 },
  shove: { tree: 'fight', value: 2 },
  fastMag: { tree: 'fight', value: 0.7 },
  lastBreath: { tree: 'fight', value: 1 },
  wideSwing: { tree: 'fight', value: 5 },
  softStep: { tree: 'survive', value: 0.6 },
  nightEyes: { tree: 'survive', value: 40 },
  smallStomach: { tree: 'survive', value: 0.75 },
  longWind: { tree: 'survive', value: 25 },
  strongBlood: { tree: 'survive', value: 0.6 },
  packMule: { tree: 'survive', value: 8 },
  handyman: { tree: 'build', value: 1.5 },
  thrifty: { tree: 'build', value: 0.75 },
  wideBeam: { tree: 'build', value: 15 },
  salvager: { tree: 'build', value: 1 },
  muffler: { tree: 'build', value: 0.6 },
  thriftyTurret: { tree: 'build', value: 0.5 },
  calmVoice: { tree: 'lead', value: 0.8 },
  watchtower: { tree: 'lead', value: 30 },
  goodScouts: { tree: 'lead', value: 1 },
  fieldMedics: { tree: 'lead', value: 1 },
  strongBack: { tree: 'lead', value: 1 },
  merchantFriend: { tree: 'lead', value: 1 },
};

/** Small lasting gifts for players who own every skill. */
export const SPARE_GIFTS = ['tough', 'steady', 'sharp'] as const;

export function xpForLevel(n: number): number {
  return 80 + 40 * n;
}
