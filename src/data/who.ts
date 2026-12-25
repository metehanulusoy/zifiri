import type { Color } from './palette.ts';
import type { Job, Role } from './people.ts';

/** What somebody cannot stand. sim/people/hearts.ts knows what each one does. */
export type Fear =
  'emptyPot' | 'losing' | 'silence' | 'tooLate' | 'fog' | 'noAnswer' | 'dark' | 'cold' | 'alone' | 'red';

/** What would make somebody happy again. The first six come true once, the others lift the mood again and again. */
export type Wish =
  | 'soup'
  | 'garden'
  | 'turbine'
  | 'samples'
  | 'targets'
  | 'voice'
  | 'tea'
  | 'bed'
  | 'book'
  | 'song'
  | 'light'
  | 'walls';

/** Clothes and hair, in the words of the person model in render/models/person.ts. */
export interface WhoLook {
  skin: Color;
  hair: Color;
  hairStyle: 'short' | 'long' | 'bun' | 'bald' | 'cap' | 'beanie' | 'scarf' | 'messy';
  hat?: Color;
  shirt: Color;
  sleeve?: Color;
  pants: Color;
  apron?: Color;
  coat?: boolean;
  beard?: Color;
}

export interface WhoDef {
  role: Role;
  fear: Fear;
  wish: Wish;
  /** Only for travellers; the six known survivors have their own models by role. */
  look?: WhoLook;
}

const traveller = (fear: Fear, wish: Wish, look: WhoLook): WhoDef => ({ role: 'stranger', fear, wish, look });

/**
 * Everybody who can live in the base. The number is Person.who; the texts are who.<n>.name, .full, .past,
 * .fear, .wish and .hi. The first six wait at fixed places, the others turn up through events.
 */
// prettier-ignore
export const WHO: readonly WhoDef[] = [
  { role: 'cook', fear: 'emptyPot', wish: 'soup' },
  { role: 'farmer', fear: 'losing', wish: 'garden' },
  { role: 'mechanic', fear: 'silence', wish: 'turbine' },
  { role: 'doctor', fear: 'tooLate', wish: 'samples' },
  { role: 'marksman', fear: 'fog', wish: 'targets' },
  { role: 'radio', fear: 'noAnswer', wish: 'voice' },
  traveller('dark', 'tea', { skin: 'skin1', hair: 'hair1', hairStyle: 'bun', shirt: 'teal', pants: 'navy' }),
  traveller('losing', 'tea', { skin: 'skin2', hair: 'ash', hairStyle: 'beanie', hat: 'navy', shirt: 'felt', pants: 'jean', beard: 'ash' }),
  traveller('alone', 'book', { skin: 'skin1', hair: 'hair2', hairStyle: 'long', shirt: 'mustard', pants: 'jean' }),
  traveller('cold', 'book', { skin: 'skin1', hair: 'steel', hairStyle: 'short', shirt: 'moss', pants: 'bark', beard: 'steel' }),
  traveller('red', 'garden', { skin: 'skin2', hair: 'hair1', hairStyle: 'scarf', hat: 'teal', shirt: 'plum', pants: 'umber' }),
  traveller('alone', 'song', { skin: 'skin2', hair: 'soot', hairStyle: 'short', shirt: 'signgreen', pants: 'soot', beard: 'soot' }),
  traveller('dark', 'light', { skin: 'skin1', hair: 'hair1', hairStyle: 'scarf', hat: 'brick', shirt: 'pine3', pants: 'navy' }),
  traveller('red', 'walls', { skin: 'skin2', hair: 'hair2', hairStyle: 'cap', hat: 'bark', shirt: 'oak', pants: 'jean' }),
  traveller('alone', 'song', { skin: 'skin1', hair: 'tile', hairStyle: 'bun', shirt: 'sky', pants: 'soot' }),
  traveller('dark', 'light', { skin: 'skin1', hair: 'coal', hairStyle: 'messy', shirt: 'slate', pants: 'navy' }),
  traveller('cold', 'bed', { skin: 'skin2', hair: 'ash', hairStyle: 'scarf', hat: 'plum', shirt: 'rose', pants: 'umber' }),
  traveller('losing', 'song', { skin: 'skin1', hair: 'hair1', hairStyle: 'short', shirt: 'bone', pants: 'navy' }),
  traveller('cold', 'bed', { skin: 'skin1', hair: 'hair2', hairStyle: 'long', shirt: 'mint', pants: 'jean' }),
  traveller('alone', 'walls', { skin: 'skin2', hair: 'bone', hairStyle: 'bald', shirt: 'blue', pants: 'bark', beard: 'bone' }),
];

/** Number of survivors with a name on the map; the rest of WHO are travellers. */
export const NAMED = 6;

/** What each of them does until the player says otherwise. */
export const FIRST_JOB: Record<Role, Job> = {
  cook: 'craft',
  farmer: 'repair',
  mechanic: 'repair',
  doctor: 'craft',
  marksman: 'guard',
  radio: 'guard',
  stranger: 'repair',
};

/** How people move. Pixels and seconds. */
export const PACE = {
  radius: 4,
  /** Somebody who has to catch up or get away. */
  run: 98,
  /** Share of the speed left with a bad wound. */
  limp: 0.55,
  /** A follower sets out when the player is further away than the first and stops inside the second. */
  follow: [46, 28],
  /** A follower this far behind and out of sight is brought back to the player's heels. */
  lost: 350,
  /** Ticks without getting on before somebody mistrusts the short cut, and pixels between two places he remembers. */
  snag: 4,
  nook: 40,
  /** Free room between two people. */
  room: 10,
  /** They run from a zombie this close when they are not on guard, and from one behind a wall this close. */
  flee: 60,
  wall: 26,
  /** Nobody looks for more room than this around a refuge, and what a longer way to it costs per pixel. */
  safe: 150,
  effort: 0.08,
  /** Running past one within arm's length is a risk worth this much room; from `wide` on it does not matter. */
  arm: 22,
  risk: 100,
  wide: 44,
  /** Somebody waiting is heard from here, and looks up from here. In the house people start to talk from `chat`. */
  call: 150,
  notice: 90,
  chat: 60,
  /** With a zombie on somebody's heels this close, the whole group runs. */
  danger: 140,
  /** Whoever comes this close to the bed of the base has arrived. */
  arrive: 104,
  /** Scavengers are out of sight after this many pixels. */
  leave: 360,
  /** Seconds between two walks through the house. */
  idle: [5, 16],
} as const;

/** What guards do beyond the numbers in PEOPLE. */
export const WATCH = {
  /** Whoever stands in the dark is only seen from here. */
  darkRange: 60,
  /** The marksman takes his time: shots per second. His damage per second stays the same. */
  marksmanRate: 0.75,
  /** By day only what is already attacking. */
  dayRange: 110,
  push: 26,
  /** Seconds between two loud shots of the whole house, and between two looks around. */
  noise: 1,
  look: 0.25,
  /** Seconds before a guard thinks about a better place. */
  move: 3,
  /** A guard steps back from the window when a zombie is this close, and keeps back for so many seconds. */
  close: 34,
  wait: 1.5,
  /** Once they are inside he keeps this much distance and shoots on the run. Less than `darkRange`, or he would see nobody. */
  keep: 42,
  /** An opening they can simply walk through is watched first, one guard for every so many pixels. */
  weak: 110,
  /** Posts in the open: how far apart, how much worse than a window, and how far zombies must be to take one. */
  apart: 48,
  open: 45,
  hot: 130,
} as const;

/** What anybody does with a zombie at the throat: a blow with whatever is at hand, to get free. */
export const SHOVED = { reach: 19, every: 1.1, damage: 7, push: 150, stun: 0.5 } as const;

export const LABOUR = {
  /** Health points per second under a hammer, and seconds between two strokes. */
  repair: 6,
  stroke: 0.6,
  /** Structures below this share of their health come first. */
  urgent: 0.5,
  /** Seconds of work at the bench before the day's piece is done. */
  craft: 50,
  /** Scavengers who have not left by this tick of the day stay at home. */
  leaveBefore: 13000,
  /** Health points a scavenger loses in a bad encounter, and what he has left in any case. */
  wound: 45,
  least: 12,
  /** Seconds after which somebody on the way out or home stops walking and is simply there. */
  patience: 40,
} as const;

/**
 * What somebody at the bench makes, in this order, as long as the stores hold less than `want` of it.
 * Recipe ids from recipes.ts; ammunition only for weapons that are in the house.
 */
// prettier-ignore
export const WANTED: readonly { id: string; want: number }[] = [
  { id: 'bandage', want: 3 },
  { id: 'antibiotic', want: 1 },
  { id: 'meal', want: 4 },
  { id: 'nails', want: 80 },
  { id: 'ammo9', want: 64 },
  { id: 'shells', want: 16 },
  { id: 'rifle', want: 10 },
  { id: 'arrows', want: 20 },
  { id: 'medkit', want: 1 },
  { id: 'antibiotic', want: 3 },
  { id: 'molotov', want: 3 },
  { id: 'torch', want: 3 },
  { id: 'ammo9', want: 180 },
  { id: 'bandage', want: 10 },
];

export const HEALING = {
  /** Points a night brings to whoever has eaten, more in a bed, in an infirmary and on a day off. */
  night: 14,
  bed: 8,
  infirmary: 12,
  rest: 16,
  /** Back on their feet from here. */
  fit: 55,
  /** Bandages the whole house rolls a day with the skill for it: one per head, up to this stock, and the cloth for one. */
  medicStock: 12,
  cloth: 2,
} as const;

export const TABLE = {
  /** Supper is served when this share of dusk is over. */
  supper: 0.7,
} as const;

/** How many lines each group has in i18n/people-talk.ts: people.line.<role>.<k> and people.say.<when>.<k>. */
export const LINES = { role: 7, sign: 3, walk: 4, call: 3, bye: 3, sent: 2, thanks: 2 } as const;

/** Things people talk about by themselves, the most pressing first, with the number of lines for each. */
export const TOPICS = {
  wounded: 1,
  hurt: 1,
  last: 1,
  red: 2,
  died: 2,
  hungry: 2,
  thirsty: 1,
  quarrel: 1,
  low: 1,
  firstNight: 2,
  survived: 1,
  lit: 2,
  dark: 2,
  back: 1,
  new: 1,
  noBed: 1,
  night: 1,
  fog: 1,
  snow: 1,
  rain: 1,
  full: 1,
  warm: 1,
  good: 1,
} as const;
export type Topic = keyof typeof TOPICS;

/** Extra morale from fears and wishes, on top of MORALE. */
export const HEART = {
  fear: -10,
  wish: 20,
  /** Small wishes, every day they come true. */
  small: 6,
  /** Food and water in the stores that make the cook's wish come true. */
  soup: 6,
  gardens: 2,
  walls: 3,
  board: { wood: 2, cloth: 1 },
  /** Everybody is a little sad when somebody leaves. */
  farewell: -6,
  /** A good deed: treated, bandaged. And a word with somebody, once a day. */
  thanks: 10,
  word: 2,
  /** Top of the scale. */
  most: 100,
  /** Fears and wishes told per day, and remarks nobody asked for, so that the messages do not pile up. */
  told: 3,
  remarks: 2,
} as const;

export const BITE = {
  /** A scavenger who comes home hurt was bitten with this chance. */
  scavenger: 0.25,
  /** Days in the back room, and the chance to get well without and with a doctor. */
  days: 2,
  recover: 0.5,
  recoverDoctor: 0.8,
  /** Share of the night between which they turn, and seconds of warning before. */
  turns: [0.2, 0.55],
  warning: 25,
  /** A zombie this close when somebody loses health was the one that bit. */
  near: 34,
} as const;

/**
 * How the radio operator names a direction: the quarter closest to it, where every tile of distance counts as this
 * many radians. More quarters than this at once are simply everywhere.
 */
export const BEARING = { far: 0.003, most: 2 } as const;

/** From this close the question what to do about a bite comes up by itself, in pixels. */
export const ASK = 60;

/** Cards on the table when a skill may be chosen. */
export const CARDS = {
  offer: 3,
  /** How often each small gift can be taken. */
  gifts: 10,
  toughHealth: 5,
  /** No zombie on the player's heels within this range before the game stops for a choice. */
  calm: 170,
  /** And so many seconds without a blow or a shot: the hand that was fighting must not choose. */
  quiet: 3,
} as const;
