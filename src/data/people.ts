export const ROLES = ['cook', 'farmer', 'mechanic', 'doctor', 'marksman', 'radio', 'stranger'] as const;
export type Role = (typeof ROLES)[number];
export const JOBS = ['guard', 'repair', 'craft', 'scavenge', 'rest'] as const;
export type Job = (typeof JOBS)[number];

export const PEOPLE = {
  max: 6,
  hp: 80,
  walk: 58,
  /** Seconds before it comes down they see a gob of acid over their heads. */
  heed: 0.3,
  guardDamage: 9,
  guardRange: 120,
  marksmanDamage: 18,
  marksmanRange: 150,
  guardRate: 1.5,
  repairPerDay: 800,
  craftPerDay: 1,
  /** Chance to come home hurt, by region danger 1 to 5. */
  hurt: [0.05, 0.05, 0.1, 0.15, 0.2, 0.25],
  scavengeBase: 2,
  food: 1,
  water: 1,
  mechanicRepair: 2,
  mechanicPrice: 0.8,
  farmerYield: 2,
  cookShare: 2,
  hideBite: 0.3,
  turnAfterDays: 1,
  carrySpeed: 0.6,
} as const;

export const MORALE = {
  start: 60,
  leaveBelow: 25,
  meal: 8,
  light: 4,
  bed: 4,
  base: 5,
  music: 3,
  death: -22,
  hungry: -14,
  thirsty: -14,
  dark: -8,
  noBed: -5,
  hurt: -6,
  quarrel: -6,
} as const;
