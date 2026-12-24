import { BAG } from '../data/items.ts';
import { FINGER, type Rect, type Shape } from './layout.ts';

/** What the canvas shows to a player with fingers, CSS pixels: everything the thumbs have to keep clear of. */
export interface Display {
  /** Day, clock, bars and the signs of need, in the upper left corner. */
  gauges: Rect;
  /** Quick slots, in the lower middle. */
  slots: Rect;
  /** Above their right end: rounds and lamp on foot, speed and fuel at the wheel. */
  rounds: Rect[];
}

/** The measures of src/render/hud/hud.ts, in pixels of the display. Signs of need stand below the bars. */
const GAUGES = { w: 94, h: 94, bars: 62 } as const;
const SLOT = { least: 19, gap: 2, below: 4, frame: 1 } as const;
/** The wide line with the rounds, and the narrower ones that are piled up on it. */
const ROUNDS = [
  { w: 84, h: 34 },
  { w: 62, h: 66 },
] as const;

/**
 * Works out where the display draws. `band` is the strip below the picture that belongs to the thumbs. When not
 * `strict`, only what is always there counts: signs of need, a low lamp and the fuel come and go.
 */
export function displayOf(shape: Shape, band: number, strict = true): Display {
  const { w, h, inset, dot } = shape;
  const n = BAG.hot;
  const free = w - inset.left - inset.right;
  const most = Math.floor((free / dot - 8) / n) - SLOT.gap;
  const size = Math.max(SLOT.least, Math.min(Math.ceil(FINGER / dot), most));
  const wide = (n * (size + SLOT.gap) - SLOT.gap + 2 * SLOT.frame) * dot;
  const slots = {
    x: inset.left + (free - wide) / 2,
    y: (band > 0 ? h - band : h - inset.bottom) - (size + SLOT.below + SLOT.frame) * dot,
    w: wide,
    h: (size + 2 * SLOT.frame) * dot,
  };
  const end = slots.x + slots.w;
  return {
    gauges: { x: inset.left, y: inset.top, w: GAUGES.w * dot, h: (strict ? GAUGES.h : GAUGES.bars) * dot },
    slots,
    rounds: ROUNDS.slice(0, strict ? 2 : 1).map(({ w: a, h: b }) => ({
      x: end - a * dot,
      y: slots.y - b * dot,
      w: a * dot,
      h: b * dot,
    })),
  };
}
