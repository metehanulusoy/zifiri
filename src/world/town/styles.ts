import type { Color } from '../../data/palette.ts';
import { Ground, type WallPattern } from '../grid.ts';

export type Range = readonly [number, number];

/** How a kind of building looks from the street. Everything here is a choice the seed makes. */
export interface Style {
  /** Width along the street and depth away from it, in tiles. */
  wide: Range;
  deep: Range;
  walls: readonly Color[];
  patterns: readonly WallPattern[];
  /** flat, ridge along the street, or gable end towards the street. */
  roofs: readonly ('flat' | 'along' | 'across')[];
  covers: readonly Color[];
  height: Range;
  floor: number;
  front: 'shop' | 'home' | 'hall' | 'works';
  /** Lettering, board colour and ink. Signs in this town are Turkish in every language. */
  sign?: { text: string; back: Color; ink: Color };
  awning?: readonly Color[];
  /** Hardly any windows. */
  dim?: boolean;
}

const PASTEL: readonly Color[] = ['cream', 'peach', 'rose', 'mint', 'bone', 'coral', 'sky', 'sand'];
const TILED: readonly Color[] = ['tile', 'tile2', 'tile', 'slate'];
const TAR: readonly Color[] = ['roof', 'slate', 'feltd'];

const shop = (
  text: string,
  back: Color,
  awning: readonly Color[],
  more: Partial<Style> = {},
  ink: Color = 'snow',
): Style => ({
  wide: [8, 10],
  deep: [7, 8],
  walls: PASTEL,
  patterns: ['plaster', 'plaster', 'brick'],
  roofs: ['flat', 'flat', 'flat', 'along'],
  covers: TAR,
  height: [29, 34],
  floor: Ground.Tiles,
  front: 'shop',
  sign: { text, back, ink },
  awning,
  ...more,
});

const works = (text: string, back: Color, more: Partial<Style> = {}, ink: Color = 'cream'): Style => ({
  wide: [12, 15],
  deep: [9, 11],
  walls: ['steel', 'ash', 'felt', 'teal'],
  patterns: ['panel', 'concrete', 'brick'],
  roofs: ['flat', 'along'],
  covers: ['slate', 'roof', 'iron'],
  height: [34, 40],
  floor: Ground.Concrete,
  front: 'works',
  sign: { text, back, ink },
  ...more,
});

export const STYLES = {
  grocery: shop('BAKKAL', 'signblue', ['red']),
  bakery: shop('FIRIN', 'signgreen', ['signgreen', 'mustard'], {
    walls: ['coral', 'peach', 'cream'],
    wide: [8, 9],
  }),
  pastry: shop('PASTANE', 'plum', ['plum', 'coral'], { walls: ['rose', 'bone'] }),
  cafe: shop('KAHVE', 'bark', ['mustard', 'signgreen'], { floor: Ground.Wood, walls: ['sand', 'mint', 'cream'] }),
  teahouse: shop('ÇAY OCAĞI', 'signgreen', ['red', 'mustard'], { floor: Ground.Wood, wide: [8, 9] }),
  pharmacy: shop('ECZANE', 'signgreen', ['signgreen', 'teal'], { walls: ['bone', 'mint', 'sky'] }),
  hardware: shop('HIRDAVAT', 'mustard', ['blue', 'red'], { wide: [9, 10] }, 'ink'),
  tailor: shop('TERZİ', 'navy', ['blue', 'plum'], { floor: Ground.Wood }),
  draper: shop('MANİFATURA', 'brick2', ['coral', 'blue'], { floor: Ground.Wood, wide: [9, 10] }),
  butcher: shop('KASAP', 'red', ['red'], { walls: ['bone', 'cream', 'sky'] }),
  greengrocer: shop('MANAV', 'signgreen', ['signgreen', 'orange'], { walls: ['cream', 'mint', 'peach'] }),
  restaurant: shop('LOKANTA', 'brick', ['red', 'mustard'], { wide: [9, 11], deep: [8, 8] }),
  pide: shop('PİDE SALONU', 'red', ['orange', 'red'], { wide: [9, 10], deep: [8, 8] }),
  shoes: shop('KUNDURACI', 'bark', ['olive', 'brick'], { wide: [8, 9], floor: Ground.Wood }),
  barber: shop('BERBER', 'signblue', ['blue', 'red'], { wide: [7, 8], deep: [7, 7] }),
  stationer: shop('KIRTASİYE', 'plum', ['mustard', 'blue'], { wide: [8, 9] }),
  hunting: shop('AV BAYİİ', 'umber', ['olive'], { walls: ['sand', 'olive', 'bone'], floor: Ground.Wood }),
  post: shop('POSTANE', 'mustard', ['mustard'], { walls: ['bone', 'cream'], wide: [9, 11] }, 'navy'),
  townhall: {
    wide: [15, 16],
    deep: [8, 9],
    walls: ['bone', 'cream', 'sand'],
    patterns: ['plaster', 'stone'],
    roofs: ['along'],
    covers: ['tile', 'slate'],
    height: [38, 40],
    floor: Ground.Wood,
    front: 'hall',
    sign: { text: 'BELEDİYE', back: 'navy', ink: 'snow' },
  },
  hotel: {
    wide: [12, 13],
    deep: [9, 10],
    walls: ['peach', 'rose', 'sky'],
    patterns: ['plaster'],
    roofs: ['flat'],
    covers: TAR,
    height: [40, 42],
    floor: Ground.Carpet,
    front: 'hall',
    sign: { text: 'OTEL', back: 'brick2', ink: 'gold' },
    awning: ['brick', 'navy'],
  },
  house: {
    wide: [8, 10],
    deep: [6, 8],
    walls: PASTEL,
    patterns: ['plaster', 'plaster', 'plaster', 'plank', 'stone'],
    roofs: ['along', 'along', 'across', 'across', 'flat'],
    covers: TILED,
    height: [28, 32],
    floor: Ground.Wood,
    front: 'home',
  },
  /** Timber house of the high villages: stone foot, dark boards. */
  timber: {
    wide: [8, 9],
    deep: [7, 8],
    walls: ['wood', 'bark', 'oak'],
    patterns: ['plank'],
    roofs: ['along', 'across'],
    covers: ['tile2', 'slate', 'bark'],
    height: [29, 32],
    floor: Ground.Plank,
    front: 'home',
  },
  cabin: {
    wide: [7, 8],
    deep: [6, 7],
    walls: ['wood', 'bark'],
    patterns: ['plank'],
    roofs: ['along', 'across'],
    covers: ['tile2', 'bark', 'moss'],
    height: [27, 29],
    floor: Ground.Plank,
    front: 'home',
  },
  shed: {
    wide: [4, 5],
    deep: [4, 5],
    walls: ['wood', 'bark', 'felt'],
    patterns: ['plank'],
    roofs: ['along', 'across'],
    covers: ['slate', 'tile2', 'iron'],
    height: [24, 26],
    floor: Ground.Dirt,
    front: 'home',
  },
  school: {
    wide: [25, 27],
    deep: [11, 12],
    walls: ['cream', 'peach', 'sand'],
    patterns: ['plaster', 'brick'],
    roofs: ['along'],
    covers: ['tile', 'tile2'],
    height: [38, 40],
    floor: Ground.Lino,
    front: 'hall',
    sign: { text: 'OKUL', back: 'brick', ink: 'snow' },
  },
  hospital: {
    wide: [29, 31],
    deep: [13, 14],
    walls: ['bone', 'snow'],
    patterns: ['tiles', 'plaster'],
    roofs: ['flat'],
    covers: ['ash', 'roof'],
    height: [40, 42],
    floor: Ground.Lino,
    front: 'hall',
    sign: { text: 'HASTANE', back: 'signgreen', ink: 'snow' },
  },
  teaFactory: {
    wide: [25, 27],
    deep: [13, 14],
    walls: ['mint', 'bone', 'ash'],
    patterns: ['brick', 'panel'],
    roofs: ['along'],
    covers: ['iron', 'slate'],
    height: [40, 42],
    floor: Ground.Concrete,
    front: 'works',
    sign: { text: 'ÇAY FABRİKASI', back: 'signgreen', ink: 'cream' },
    dim: true,
  },
  repair: works('TAMİRHANE', 'signblue', { walls: ['steel', 'sky', 'ash'] }),
  smith: works('DEMİRCİ', 'soot', { wide: [9, 11], deep: [8, 9], walls: ['brick2', 'felt'], patterns: ['brick'] }),
  sawmill: works('KERESTE', 'bark', { walls: ['wood', 'oak'], patterns: ['plank'], roofs: ['along'] }),
  depot: works('DEPO', 'signblue', { wide: [16, 19], deep: [11, 13], height: [38, 42], dim: true }),
  freight: works('NAKLİYAT', 'red', { wide: [14, 16], deep: [10, 11], dim: true }, 'snow'),
  store: works('DEPO', 'signgreen', { wide: [12, 14], deep: [9, 10], dim: true }),
  filling: works('AKARYAKIT', 'red', { wide: [9, 9], deep: [7, 7], height: [30, 32], floor: Ground.Tiles }, 'snow'),
  ambulance: works(
    'AMBULANS',
    'signgreen',
    { wide: [9, 9], deep: [8, 8], height: [30, 32], walls: ['bone'] },
    'snow',
  ),
  hydro: works(
    'SU SANTRALİ',
    'signblue',
    {
      wide: [10, 11],
      deep: [7, 8],
      walls: ['bone', 'ash'],
      patterns: ['concrete', 'stone'],
      roofs: ['flat', 'along'],
    },
    'snow',
  ),
  mill: {
    wide: [9, 9],
    deep: [7, 8],
    walls: ['ash', 'felt'],
    patterns: ['stone'],
    roofs: ['along'],
    covers: ['tile2', 'slate'],
    height: [29, 31],
    floor: Ground.Plank,
    front: 'home',
    sign: { text: 'DEĞİRMEN', back: 'bark', ink: 'cream' },
  },
  guardhouse: {
    wide: [5, 6],
    deep: [5, 5],
    walls: ['olive', 'sand', 'ash'],
    patterns: ['concrete', 'panel'],
    roofs: ['flat'],
    covers: TAR,
    height: [26, 28],
    floor: Ground.Concrete,
    front: 'home',
  },
  barracks: {
    wide: [13, 14],
    deep: [7, 7],
    walls: ['olive', 'moss', 'sand'],
    patterns: ['panel', 'plank'],
    roofs: ['along'],
    covers: ['iron', 'moss'],
    height: [27, 29],
    floor: Ground.Plank,
    front: 'home',
  },
  towerHut: {
    wide: [9, 9],
    deep: [7, 7],
    walls: ['ash', 'bone'],
    patterns: ['concrete', 'stone'],
    roofs: ['flat'],
    covers: ['slate'],
    height: [30, 32],
    floor: Ground.Lino,
    front: 'home',
    sign: { text: 'VERİCİ', back: 'red', ink: 'snow' },
  },
  lab: {
    wide: [18, 19],
    deep: [12, 13],
    walls: ['snow', 'ash'],
    patterns: ['panel', 'tiles'],
    roofs: ['flat'],
    covers: ['steel', 'slate'],
    height: [36, 38],
    floor: Ground.Lino,
    front: 'hall',
    dim: true,
  },
} as const satisfies Record<string, Style>;

export type StyleId = keyof typeof STYLES;

/** Styles that are only another face of a kind the room code knows. */
const KIND_OF: Partial<Record<StyleId, string>> = {
  pastry: 'bakery',
  teahouse: 'cafe',
  draper: 'tailor',
  shoes: 'tailor',
  pide: 'restaurant',
  timber: 'house',
  repair: 'workshop',
  smith: 'workshop',
  sawmill: 'workshop',
  hydro: 'workshop',
  freight: 'depot',
  store: 'depot',
  filling: 'garage',
  ambulance: 'garage',
};

export function kindOf(id: StyleId): string {
  return KIND_OF[id] ?? id;
}

export function styleOf(id: StyleId): Style {
  return STYLES[id];
}
