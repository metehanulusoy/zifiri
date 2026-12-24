import { CAP_TOP, GLYPHS, GLYPH_H, type Glyph } from './glyphs.ts';

/** A plain ABGR picture that text and icons are drawn on. */
export interface Surface {
  w: number;
  h: number;
  px: Uint32Array;
}

const MISSING: Glyph = { w: 4, rows: [0, 0, 15, 9, 9, 9, 9, 9, 15, 0, 0] };

export function glyphOf(ch: string): Glyph {
  return GLYPHS.get(ch) ?? MISSING;
}

export function textWidth(text: string, scale = 1): number {
  let w = 0;
  for (const ch of text) w += glyphOf(ch).w + 1;
  return Math.max(0, w - 1) * scale;
}

/** Draws text with its capital letters starting at y. */
export function drawText(
  s: Surface,
  text: string,
  x: number,
  y: number,
  color: number,
  scale = 1,
  shadow = 0,
): void {
  if (shadow !== 0) {
    drawRun(s, text, x + scale, y, shadow, scale);
    drawRun(s, text, x, y + scale, shadow, scale);
    drawRun(s, text, x + scale, y + scale, shadow, scale);
  }
  drawRun(s, text, x, y, color, scale);
}

function drawRun(s: Surface, text: string, x: number, y: number, color: number, k: number): void {
  let cx = Math.round(x);
  const top = Math.round(y) - CAP_TOP * k;
  for (const ch of text) {
    const g = glyphOf(ch);
    for (let r = 0; r < GLYPH_H; r++) {
      const bits = g.rows[r];
      if (bits === 0) continue;
      for (let c = 0; c < g.w; c++) if ((bits >> c) & 1) fill(s, cx + c * k, top + r * k, k, k, color);
    }
    cx += (g.w + 1) * k;
  }
}

export function fill(s: Surface, x: number, y: number, w: number, h: number, color: number): void {
  const x0 = Math.max(0, x);
  const x1 = Math.min(s.w, x + w);
  const y0 = Math.max(0, y);
  const y1 = Math.min(s.h, y + h);
  for (let j = y0; j < y1; j++) s.px.fill(color, j * s.w + x0, j * s.w + x1);
}

export function outlineBox(s: Surface, x: number, y: number, w: number, h: number, color: number): void {
  fill(s, x, y, w, 1, color);
  fill(s, x, y + h - 1, w, 1, color);
  fill(s, x, y, 1, h, color);
  fill(s, x + w - 1, y, 1, h, color);
}
