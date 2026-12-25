import type { Settings } from '../app/settings.ts';

/** How a page lies: down, down with a thumb on either side, or standing up with a strip for the thumbs. */
export type Pose = 'lying' | 'thumbs' | 'standing';

/** Device pixels for one pixel of the world and for one dot of the display. */
export interface Sizes {
  world: number;
  display: number;
}

/** Height of the visible world in game pixels, lying down and standing up. */
const TALL = { lying: 270, thumbs: 270, standing: 292 } as const;
/** More pixels than this are never drawn; a large window gets larger ones instead. */
const MAX_PIXELS = 190000;
/** A letter is ten dots tall with its accents and tails: 14 CSS pixels at least. */
const SMALLEST = 1.4;
/** The largest letters of the display are twice as large as the normal ones where they find room. */
const LARGEST = 2;
/** Width and height in dots that the display needs to place everything. */
const LEAST = { lying: [204, 128], thumbs: [250, 140], standing: [150, 128] } as const;

/**
 * Sizes for a picture of `w` by `h` device pixels. They stay whole numbers, so every pixel of the drawings is square.
 * Where the largest letters have to be cut back the middle ones go along with them: every step has to show.
 */
export function sizesFor(w: number, h: number, dpr: number, pose: Pose, textSize: Settings['textSize']): Sizes {
  let world = Math.max(1, Math.round((pose === 'standing' ? w : h) / TALL[pose]));
  while ((w / world) * (h / world) > MAX_PIXELS) world++;
  const [wide, tall] = LEAST[pose];
  const fitting = (dots: number): number => Math.max(1, Math.min(dots, Math.floor(w / wide), Math.floor(h / tall)));
  const small = fitting(Math.max(world, Math.ceil(SMALLEST * dpr)));
  const large = fitting(small * LARGEST);
  return { world, display: [small, Math.round((small + large) / 2), large][textSize] };
}
