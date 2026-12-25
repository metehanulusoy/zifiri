import type { Rng } from '../../core/rng.ts';
import type { ContainerKind } from '../../data/loot-def.ts';
import { TOWN_PLAN, type Building, type RoomKind } from '../grid.ts';

/** A room somebody would want in a building of this kind. */
export interface Wish {
  kind: RoomKind;
  /** What the room is furnished as; finer than its kind. */
  role: string;
  /** Floor it would like, in tiles. */
  area: number;
  /** Shortest side it can live with. */
  min: number;
  /** Wants daylight (above 0) or is glad to do without. */
  light: number;
  /** How it feels about being the way in from the street. */
  entry: number;
}

/**
 * How the floor is cut. `front`: one big room at the street, small ones behind it. `end`: a big hall with
 * a strip of rooms at one end. `wing`: as `end`, but between hall and strip lie a room at the street and two
 * behind it that never see a window: the first three of `rest`. `cross`: two rows of rooms. `corridor`:
 * rooms on both sides of a passage.
 */
export type Form = 'front' | 'end' | 'wing' | 'cross' | 'corridor';

export interface Program {
  main: Wish;
  /** In order of importance. */
  rest: Wish[];
  /** Goes on when the list is used up. */
  more: Wish[];
  forms: Form[];
  /** Containers that have to be somewhere in the open part of the building. */
  need: ContainerKind[];
}

const wish = (kind: RoomKind, role: string, area: number, min: number, light: number, entry: number): Wish => ({
  kind,
  role,
  area,
  min,
  light,
  entry,
});

const BATH = wish('bathroom', 'bath', 7, 2, -1.5, -14);
const KITCHEN = wish('kitchen', 'kitchen', 14, 3, 0.8, 1);
const LIVING = wish('living', 'living', 24, 3, 1.6, 8);
const BEDROOM = wish('bedroom', 'bedroom', 14, 3, 1.4, -7);
const KIDS = wish('bedroom', 'kids', 12, 3, 1.4, -8);
const PANTRY = wish('storage', 'pantry', 7, 2, -2.5, -2);
const STOCK = wish('storage', 'stock', 14, 2, -2.5, -1);
const OFFICE = wish('office', 'office', 13, 3, 1, -1);
const MANAGER = wish('office', 'manager', 14, 3, 1, -3);
const ARCHIVE = wish('storage', 'archive', 12, 2, -2.5, -4);
const HALL = wish('hall', 'corridor', 0, 2, 0, 5);
const shop = (role: string, kind: RoomKind = 'shop'): Wish => wish(kind, role, 40, 3, 0.4, 10);

const make = (main: Wish, rest: Wish[], more: Wish[], forms: Form[], need: ContainerKind[]): Program => ({
  main,
  rest,
  more,
  forms,
  need,
});

const trade = (role: string, rest: Wish[], need: ContainerKind[], more: Wish[] = [STOCK, OFFICE]): Program =>
  make(shop(role), rest, more, ['front', 'front', 'end'], need);

const PROGRAMS: Record<string, (rng: Rng, plan: number) => Program> = {
  station: () =>
    make(
      wish('garage', 'station', 40, 4, 0.2, 6),
      [
        wish('bedroom', 'dorm', 20, 3, 1.2, -5),
        wish('kitchen', 'mess', 18, 3, 1, -1),
        wish('bathroom', 'lockers', 8, 2, -1.5, -12),
        wish('office', 'watch', 12, 3, 1, 1),
      ],
      [STOCK, OFFICE],
      ['end', 'front'],
      ['locker', 'toolbox', 'cupboard'],
    ),
  grocery: () => trade('grocery', [STOCK, BATH, OFFICE], ['counter', 'shelfFood', 'fridge']),
  bakery: () =>
    trade(
      'bakery',
      [wish('kitchen', 'bakehouse', 20, 4, 0.2, -2), wish('storage', 'flour', 10, 2, -2.5, -1)],
      ['counter', 'shelfFood'],
    ),
  cafe: () => trade('cafe', [wish('kitchen', 'galley', 12, 3, 0.4, -1), BATH, STOCK], ['counter', 'cupboard']),
  pharmacy: () =>
    make(
      shop('pharmacy', 'pharmacy'),
      [wish('storage', 'medicine', 12, 2, -2.5, -1), OFFICE, BATH],
      [STOCK, OFFICE],
      ['front', 'front', 'end'],
      ['medicine', 'counter'],
    ),
  hardware: () =>
    trade(
      'hardware',
      [STOCK, wish('workshop', 'repair', 16, 3, 0.4, 1), BATH],
      ['shelfGoods', 'counter', 'toolbox'],
    ),
  tailor: () => trade('tailor', [wish('workshop', 'sewing', 16, 3, 1.4, -1), PANTRY], ['clothRack', 'counter']),
  butcher: () => trade('butcher', [wish('storage', 'cold', 12, 2, -3, -2), BATH, OFFICE], ['fridge', 'counter']),
  greengrocer: () => trade('greengrocer', [STOCK, BATH], ['stall', 'counter', 'shelfFood']),
  restaurant: () =>
    trade(
      'restaurant',
      [wish('kitchen', 'galley', 16, 3, 0.4, 0), PANTRY, BATH],
      ['counter', 'cupboard', 'fridge'],
    ),
  hunting: () => trade('hunting', [STOCK, wish('workshop', 'repair', 14, 3, 0.2, 0)], ['hunting', 'counter']),
  post: () =>
    trade('post', [wish('storage', 'mail', 16, 3, -2, 0), MANAGER, BATH], ['mailbag', 'counter', 'desk', 'safe']),
  barber: () => trade('barber', [PANTRY, BATH], ['drawer', 'cupboard']),
  stationer: () => trade('stationer', [STOCK, OFFICE], ['bookshelf', 'counter', 'shelfGoods']),
  townhall: () =>
    make(
      HALL,
      [
        MANAGER,
        ARCHIVE,
        wish('office', 'council', 26, 4, 1.4, -3),
        OFFICE,
        BATH,
        OFFICE,
        wish('kitchen', 'galley', 9, 2, 0, -3),
        STOCK,
      ],
      [OFFICE, OFFICE, ARCHIVE],
      ['corridor', 'corridor', 'cross'],
      ['desk', 'safe', 'bookshelf'],
    ),
  hotel: () =>
    make(
      HALL,
      [
        wish('office', 'reception', 16, 3, 0.4, 6),
        wish('bedroom', 'guest', 13, 3, 1.4, -8),
        wish('bedroom', 'guest', 13, 3, 1.4, -8),
        BATH,
        wish('storage', 'linen', 8, 2, -2.5, -4),
        wish('bedroom', 'guest', 13, 3, 1.4, -8),
        wish('kitchen', 'galley', 12, 3, 0.6, 0),
      ],
      [wish('bedroom', 'guest', 13, 3, 1.4, -8), wish('bedroom', 'guest', 13, 3, 1.4, -8), BATH],
      ['corridor', 'corridor', 'cross'],
      ['wardrobe', 'drawer', 'counter'],
    ),
  depot: () =>
    make(
      wish('storage', 'depot', 90, 4, -0.2, 6),
      [OFFICE, wish('storage', 'cages', 16, 3, -2, -3), BATH],
      [STOCK, OFFICE],
      ['end', 'front'],
      ['crate', 'shelfGoods', 'desk'],
    ),
  house: rng =>
    make(
      LIVING,
      [KITCHEN, BEDROOM, BATH, rng.chance(0.55) ? KIDS : BEDROOM, rng.chance(0.5) ? PANTRY : OFFICE, KIDS],
      [BEDROOM, PANTRY, KIDS],
      ['cross'],
      ['cupboard', 'fridge', 'wardrobe', 'drawer'],
    ),
  cabin: () =>
    make(
      wish('living', 'cabin', 24, 3, 1, 8),
      [wish('bedroom', 'loft', 14, 3, 1, -5), PANTRY, wish('bedroom', 'loft', 12, 3, 1, -5)],
      [PANTRY, wish('bedroom', 'loft', 12, 3, 1, -5)],
      ['cross', 'front', 'end'],
      ['cupboard', 'logs', 'wardrobe'],
    ),
  school: () => {
    const room = wish('classroom', 'classroom', 28, 4, 2, -6);
    return make(
      HALL,
      [
        room,
        wish('office', 'library', 24, 4, 1.4, -4),
        wish('patient', 'infirmary', 14, 3, 1.2, -5),
        room,
        wish('office', 'teachers', 20, 3, 1.4, -3),
        room,
        BATH,
        wish('storage', 'sports', 12, 2, -2, -2),
        room,
      ],
      [room, room, STOCK, OFFICE],
      ['corridor'],
      ['medicine', 'backpack', 'bookshelf', 'locker', 'desk'],
    );
  },
  hospital: () => {
    const patient = wish('patient', 'patient', 20, 3, 1.6, -7);
    return make(
      HALL,
      [
        wish('ward', 'ward', 34, 4, 2, -5),
        wish('pharmacy', 'dispensary', 16, 3, 0, -5),
        patient,
        wish('patient', 'surgery', 20, 4, 0.2, -7),
        patient,
        wish('office', 'doctor', 14, 3, 1.4, -3),
        BATH,
        wish('storage', 'medicine', 12, 2, -2, -4),
        wish('kitchen', 'galley', 14, 3, 0.6, -2),
        patient,
        wish('ward', 'ward', 30, 4, 2, -5),
      ],
      [patient, patient, OFFICE, BATH, wish('storage', 'linen', 10, 2, -2, -4)],
      ['corridor'],
      ['medicine', 'hospitalCart', 'labCabinet', 'locker'],
    );
  },
  teaFactory: (_rng, plan) => {
    const main = wish('workshop', 'tea', 200, 5, 0.2, 8);
    const store = wish('storage', 'teaStore', 30, 3, -1.5, 0);
    const changing = wish('hall', 'changing', 14, 2, 0, 0);
    // The factory of the first edition had one hall for everything.
    if (plan < 2)
      return make(
        main,
        [store, OFFICE, changing, BATH, wish('kitchen', 'mess', 14, 3, 0.8, -1)],
        [STOCK, OFFICE],
        ['end'],
        ['machine', 'teaSacks', 'desk', 'locker'],
      );
    return make(
      main,
      [
        wish('workshop', 'teaLab', 36, 3, 1, -3),
        wish('storage', 'oxidation', 40, 3, -4, -30),
        store,
        OFFICE,
        changing,
        BATH,
      ],
      [STOCK, OFFICE],
      ['wing'],
      ['labCabinet', 'machine', 'teaSacks', 'desk', 'locker'],
    );
  },
  workshop: () =>
    make(
      wish('workshop', 'repair', 80, 4, 0.4, 8),
      [STOCK, OFFICE, BATH],
      [STOCK, OFFICE],
      ['end', 'end', 'front'],
      ['toolbox', 'machine', 'desk'],
    ),
  garage: () =>
    make(
      wish('garage', 'garage', 50, 3, 0.2, 8),
      [OFFICE, STOCK, BATH],
      [STOCK, OFFICE],
      ['end', 'front'],
      ['toolbox', 'counter'],
    ),
  guardhouse: () =>
    make(
      wish('office', 'guard', 16, 3, 1, 6),
      [wish('storage', 'armory', 9, 2, -2, -4), BATH],
      [STOCK],
      ['front', 'end'],
      ['desk', 'locker'],
    ),
  barracks: () =>
    make(
      wish('bedroom', 'bunks', 50, 4, 1, 5),
      [
        wish('storage', 'armory', 14, 3, -2.5, -4),
        wish('kitchen', 'mess', 16, 3, 0.8, 0),
        wish('bathroom', 'lockers', 9, 2, -1.5, -6),
      ],
      [STOCK, OFFICE],
      ['end', 'front'],
      ['locker', 'weaponRack', 'cupboard'],
    ),
  towerHut: () =>
    make(
      wish('office', 'radio', 26, 3, 1, 6),
      [wish('storage', 'spares', 12, 2, -2, -2), wish('bedroom', 'loft', 12, 3, 1, -4)],
      [STOCK, OFFICE],
      ['front', 'end', 'cross'],
      ['desk', 'toolbox', 'machine'],
    ),
  lab: () =>
    make(
      HALL,
      [
        wish('workshop', 'lab', 40, 4, 0.2, -3),
        wish('storage', 'samples', 20, 3, -3, -6),
        wish('office', 'doctor', 14, 3, 1, -3),
        wish('workshop', 'control', 24, 3, 0, -3),
        wish('bedroom', 'dorm', 16, 3, 0.4, -6),
        BATH,
        wish('hall', 'changing', 12, 2, 0, 3),
      ],
      [wish('workshop', 'lab', 30, 4, 0.2, -3), wish('storage', 'samples', 16, 3, -3, -6)],
      ['corridor', 'cross'],
      ['labCabinet', 'machine', 'desk', 'locker'],
    ),
  mill: () =>
    make(
      wish('workshop', 'mill', 34, 4, 0.4, 8),
      [wish('storage', 'flour', 14, 2, -2, 0), wish('bedroom', 'loft', 12, 3, 1, -4)],
      [STOCK],
      ['front', 'end', 'cross'],
      ['machine', 'shelfFood', 'cupboard'],
    ),
  smithy: () =>
    make(
      wish('workshop', 'smithy', 70, 4, 0.4, 8),
      [STOCK, OFFICE, BATH],
      [STOCK, OFFICE],
      ['end', 'end', 'front'],
      ['toolbox', 'machine'],
    ),
  sawmill: () =>
    make(
      wish('workshop', 'sawmill', 100, 4, 0.4, 8),
      [OFFICE, STOCK, BATH],
      [STOCK, OFFICE],
      ['end', 'end', 'front'],
      ['toolbox', 'machine', 'logs', 'desk'],
    ),
  powerhouse: () =>
    make(
      wish('workshop', 'powerhouse', 50, 5, 0.4, 8),
      [wish('office', 'dispatch', 14, 3, 0.6, 0), STOCK, BATH],
      [STOCK, OFFICE],
      ['end', 'end', 'front'],
      ['machine', 'toolbox', 'desk'],
    ),
  ambulance: () =>
    make(
      wish('garage', 'ambulance', 44, 4, 0.2, 8),
      [wish('storage', 'medicine', 10, 2, -2, -2), OFFICE, BATH],
      [STOCK, OFFICE],
      ['end', 'front'],
      ['medicine', 'hospitalCart', 'desk'],
    ),
  freight: () =>
    make(
      wish('storage', 'freight', 90, 4, -0.2, 6),
      [OFFICE, STOCK, BATH],
      [STOCK, OFFICE],
      ['end', 'front'],
      ['crate', 'shelfGoods', 'desk'],
    ),
  cobbler: () => trade('cobbler', [STOCK, PANTRY], ['clothRack', 'counter', 'toolbox']),
  draper: () => trade('draper', [STOCK, wish('workshop', 'sewing', 14, 3, 1.2, -1)], ['clothRack', 'counter']),
  pastry: () =>
    trade('pastry', [wish('kitchen', 'bakehouse', 18, 4, 0.2, -2), PANTRY], ['counter', 'shelfFood', 'fridge']),
  pide: () =>
    trade(
      'restaurant',
      [wish('kitchen', 'bakehouse', 20, 4, 0.4, -1), PANTRY, BATH],
      ['counter', 'cupboard', 'fridge'],
    ),
  shed: () => make(wish('storage', 'shed', 14, 2, 0, 5), [], [STOCK], ['end', 'front'], ['crate', 'toolbox']),
};

/** Buildings the furnisher has not heard of are lived in: a room, a store, an office. */
const ANY = (): Program =>
  make(
    wish('living', 'living', 26, 3, 1.2, 8),
    [STOCK, OFFICE, BATH],
    [STOCK, OFFICE],
    ['front', 'end', 'cross'],
    ['crate', 'desk'],
  );

/** The board over the door says more than the kind of a building does. */
const TRADES: Readonly<Record<string, string>> = {
  DEMİRCİ: 'smithy',
  KERESTE: 'sawmill',
  'SU SANTRALİ': 'powerhouse',
  AMBULANS: 'ambulance',
  NAKLİYAT: 'freight',
  KUNDURACI: 'cobbler',
  MANİFATURA: 'draper',
  PASTANE: 'pastry',
  'PİDE SALONU': 'pide',
};

export function programFor(b: Building, rng: Rng, plan: number = TOWN_PLAN): Program {
  const board = b.signs.find(s => TRADES[s.text] !== undefined);
  return (PROGRAMS[board ? TRADES[board.text] : b.kind] ?? PROGRAMS[b.kind] ?? ANY)(rng, plan);
}

/** What a one-room building of a kind that normally has a corridor consists of. */
export function soleRoom(p: Program): Wish {
  if (p.main.role !== HALL.role) return p.main;
  return p.rest[0];
}
