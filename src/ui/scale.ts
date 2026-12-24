/** Sizes of the interface in CSS pixels. */
export interface Scale {
  /** One pixel of the drawings: lines, frames, icons. */
  px: number;
  /** One dot of the typeface. */
  fp: number;
  /** One dot of a smaller title: half as large again as a pixel, but whole on this display. */
  tp: number;
}

const TEXT_STEPS = [1, 1.34, 1.67] as const;
/** On a phone the smallest type already fills the width with some 30 letters, so it grows more slowly there. */
const PHONE_STEPS = [1, 1.17, 1.34] as const;
const PHONE = 480;

/** The typeface has 10 dots to the em: capitals are 7, accents and tails share the rest. */
export const FONT_EM = 10;

/**
 * Pixel art only stays sharp on whole device pixels, so both sizes are snapped to them. The smallest
 * type is two CSS pixels per dot: capitals are then 14 CSS pixels tall on every phone.
 */
export function scaleFor(w: number, h: number, dpr: number, textSize: 0 | 1 | 2): Scale {
  const snap = (v: number): number => Math.max(1, Math.round(v * dpr)) / dpr;
  const px = snap(Math.max(2, Math.min(5, Math.min(w, h) / 330)));
  const steps: number[] = [];
  for (const k of Math.min(w, h) < PHONE ? PHONE_STEPS : TEXT_STEPS) {
    const last = steps.at(-1);
    let v = snap(px * k);
    // On coarse screens two steps may land on the same pixel; every step has to be visible.
    if (last !== undefined && v <= last) v = last + 1 / dpr;
    steps.push(v);
  }
  return { px, fp: steps[textSize], tp: Math.max(px, Math.floor(px * 1.5 * dpr + 0.01) / dpr) };
}
