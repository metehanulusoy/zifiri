export const TRUCK = {
  speed: 190,
  reverse: 60,
  accel: 120,
  brake: 260,
  drag: 0.7,
  turn: 2.6,
  fuelEvery: 40,
  tank: 10,
  needsFuel: 3,
  hp: 400,
  length: 40,
  width: 18,
  noise: 380,
  slots: 24,
  slotsBig: 36,
  ramMin: 40,
  ramMax: 160,
  ramFrom: 60,
  wear: 0.05,
  wearBumper: 0.02,
  slowPerHit: 0.08,
  slowBumper: 0.04,
  battery: 360,
  repairMetal: 1,
  repairHp: 60,
} as const;

export const BIKE = {
  speed: 130,
  accel: 150,
  brake: 220,
  turn: 3.4,
  noise: 60,
  slots: 4,
  length: 22,
  width: 8,
  fallSpeed: 70,
} as const;

/** Grip by ground, see Ground in world/grid.ts. */
export const GRIP = { road: 1, soft: 0.8, mud: 0.6, wet: 0.85, snow: 0.8 } as const;
