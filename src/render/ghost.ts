import { LIGHTS } from '../data/player.ts';
import { MATERIALS, type Cost, type ItemId } from '../data/items.ts';
import { BUILD, STRUCTURES, type StructureKind } from '../data/structures.ts';
import { t } from '../i18n/index.ts';
import { TILE, type World } from '../world/grid.ts';
import { iconBox, iconPixels, ICON_SIZE } from '../ui/icons/index.ts';
import type { Library } from './actors/library.ts';
import { placeOf, planned, shapeOf, shownAt } from './actors/things.ts';
import type { Camera } from './camera.ts';
import { drawText, textWidth, type Surface } from './font.ts';
import type { Box } from './hud/edges.ts';
import { wrap } from './hud/goal.ts';
import { blend, INK, veil } from './hud/ink.ts';
import { placeFor } from './hud/places.ts';

/** A structure that follows the aim until it is put down. */
export interface Plan {
  kind: StructureKind;
  x: number;
  y: number;
  rot: number;
  /** Text key of what is wrong with this place, empty when all is well. */
  reason: string;
  cost: Cost;
  has: (id: ItemId) => number;
  /** Around a turret, in equal steps: true where it will see nobody. Empty for everything else. */
  blind: readonly boolean[];
  /** Text key of what a wall in this place shuts; empty for everything else. */
  shuts: string;
}

/**
 * Shows what is about to be built. Good and bad places differ in colour, in line and in a cross; a wall that everybody
 * walks round is pale. The words about it keep clear of what is `taken`. Tells where they stand.
 */
export function drawPlan(
  out: Surface,
  cam: Camera,
  lib: Library,
  w: World,
  q: Plan,
  scale: number,
  taken: readonly Box[],
): Box {
  const good = q.reason === '';
  const idle = q.shuts === 'build.shuts.none' || q.shuts === 'build.shuts.half';
  const tone = !good ? INK.no : idle ? INK.clock : INK.yes;
  const st = planned(q.kind, q.x, q.y, q.rot);
  const at = placeOf(st);
  outline(out, cam, q, tone, good);
  if (q.kind === 'projector') cone(out, cam, at.x, at.y, st.angle, tone);
  else if (q.kind === 'turret') circle(out, cam, at.x, at.y, BUILD.turretRange, tone, q.blind);
  else if (q.kind === 'campfire') circle(out, cam, at.x, at.y, LIGHTS.campfire.range, tone);
  else if (q.kind === 'torchStand') circle(out, cam, at.x, at.y, LIGHTS.torch.range, tone);

  const shape = shapeOf(st);
  const sprite = lib.view(shape.name, shape.make, shape.angle + cam.angle, shape.views);
  const pal = lib.palette(shape.name, shape.make);
  const shown = shownAt(w, st, cam.cos, cam.sin);
  const sx = Math.floor(cam.sx(shown.x, shown.y));
  const sy = Math.floor(cam.sy(shown.x, shown.y));
  for (let j = 0; j < sprite.h; j++)
    for (let i = sprite.from[j]; i < sprite.to[j]; i++) {
      const c = sprite.idx[j * sprite.w + i];
      if (c === 0) continue;
      const x = sx + sprite.ox + i;
      const y = sy + sprite.oy + j;
      if (x < 0 || y < 0 || x >= out.w || y >= out.h) continue;
      // Every other pixel lets the ground through: it is not there yet.
      if (c !== 1 && ((x + y) & 1) === 1) continue;
      const o = y * out.w + x;
      out.px[o] = c === 1 ? tone : blend((pal[c] | 0xff000000) >>> 0, tone, 84);
    }
  if (!good) cross(out, sx, sy - 10, tone);
  return words(out, q, sx, sy + 12 * scale, tone, scale, taken);
}

function dash(out: Surface, x0: number, y0: number, x1: number, y1: number, color: number, solid: boolean): void {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) {
    if (!solid && (i >> 1) % 2 === 1) continue;
    const x = Math.floor(x0 + ((x1 - x0) * i) / n);
    const y = Math.floor(y0 + ((y1 - y0) * i) / n);
    if (x >= 0 && y >= 0 && x < out.w && y < out.h) out.px[y * out.w + x] = color;
  }
}

/** The tile, or the line between two tiles, with notches at the ends. */
function outline(out: Surface, cam: Camera, q: Plan, tone: number, good: boolean): void {
  const x = q.x * TILE;
  const y = q.y * TILE;
  const p = (ax: number, ay: number): [number, number] => [cam.sx(ax, ay), cam.sy(ax, ay)];
  const line = (a: [number, number], b: [number, number]): void => dash(out, ...a, ...b, tone, good);
  if (STRUCTURES[q.kind].place === 'edge') {
    const north = q.rot === 0;
    const a = p(x, y);
    const b = north ? p(x + TILE, y) : p(x, y + TILE);
    line(a, b);
    const n = 4;
    const nx = north ? 0 : n;
    const ny = north ? n : 0;
    line(p(x - nx, y - ny), p(x + nx, y + ny));
    const ex = north ? x + TILE : x;
    const ey = north ? y : y + TILE;
    line(p(ex - nx, ey - ny), p(ex + nx, ey + ny));
    return;
  }
  const corners: [number, number][] = [p(x, y), p(x + TILE, y), p(x + TILE, y + TILE), p(x, y + TILE)];
  for (let k = 0; k < 4; k++) line(corners[k], corners[(k + 1) % 4]);
}

function circle(
  out: Surface,
  cam: Camera,
  x: number,
  y: number,
  r: number,
  tone: number,
  blind: readonly boolean[] = [],
): void {
  const n = 64;
  for (let k = 0; k < n; k += 2) {
    const dark = blind[k >> 1] ?? false;
    const a = (k / n) * Math.PI * 2;
    const b = ((k + 1) / n) * Math.PI * 2;
    const at = (w: number): [number, number] => [
      cam.sx(x + Math.cos(w) * r, y + Math.sin(w) * r),
      cam.sy(x + Math.cos(w) * r, y + Math.sin(w) * r),
    ];
    dash(out, ...at(a), ...at(b), dark ? INK.clock : tone, !dark);
  }
}

function cone(out: Surface, cam: Camera, x: number, y: number, angle: number, tone: number): void {
  const { range, cone: wide } = LIGHTS.projector;
  const half = (wide / 360) * Math.PI;
  for (const side of [-half, half]) {
    const ex = x + Math.cos(angle + side) * range;
    const ey = y + Math.sin(angle + side) * range;
    dash(out, cam.sx(x, y), cam.sy(x, y), cam.sx(ex, ey), cam.sy(ex, ey), tone, false);
  }
}

function cross(out: Surface, x: number, y: number, tone: number): void {
  for (let i = -4; i <= 4; i++)
    for (const j of [i, -i])
      for (const w of [0, 1]) {
        const px = x + i + w;
        const py = y + j;
        if (px >= 0 && py >= 0 && px < out.w && py < out.h) out.px[py * out.w + px] = tone;
      }
}

/** What it costs and what is left, or why it cannot stand here. */
function words(
  out: Surface,
  q: Plan,
  x: number,
  y: number,
  tone: number,
  scale: number,
  taken: readonly Box[],
): Box {
  const said: { key: string; color: number }[] = [];
  if (q.reason !== '') said.push({ key: q.reason, color: tone });
  else if (q.shuts !== '') said.push({ key: q.shuts, color: tone });
  if (q.blind.filter(Boolean).length > q.blind.length / 2)
    said.push({ key: 'build.turret.blind', color: INK.text });
  const parts = MATERIALS.filter(m => (q.cost[m] ?? 0) > 0).map(m => ({
    m,
    text: `${q.has(m)}/${q.cost[m]}`,
    ok: q.has(m) >= q.cost[m]!,
  }));
  type Part = (typeof parts)[number];
  const width = (part: Part, k: number): number => iconBox(part.m).w + 6 * k + textWidth(part.text, k);
  const layout = (
    k: number,
  ): { lines: { text: string; color: number; w: number }[]; price: number; wide: number } => {
    const lines = said.flatMap(({ key, color }) =>
      wrap(t(key), (out.w - 4) / k - 8).map(text => ({ text, color, w: textWidth(text, k) + 8 * k })),
    );
    const price = parts.reduce((a, part) => a + width(part, k), parts.length > 0 ? 4 * k : 0);
    return { lines, price, wide: Math.max(price, ...lines.map(l => l.w)) };
  };
  const boxOf = (k: number): Box => {
    const { lines, price, wide } = layout(k);
    const left = Math.max(2, Math.min(out.w - wide - 2, x - (wide >> 1)));
    return [left, y, left + wide, y + lines.length * (13 * k + 1) + (price > 0 ? 14 * k : 0)];
  };
  const { at, k } = placeFor(boxOf, scale, taken, out.w, out.h);
  const { lines, price, wide } = layout(k);
  const middle = at[0] + (wide >> 1);
  y = at[1];
  for (const { text, color, w } of lines) {
    const left = middle - (w >> 1);
    veil(out, left, y, w, 13 * k, INK.dark, 214);
    drawText(out, text, left + 4 * k, y + 3 * k, color, k);
    y += 13 * k + 1;
  }
  let left = middle - (price >> 1);
  veil(out, left, y, price, 14 * k, INK.dark, 214);
  left += 4 * k;
  for (const part of parts) {
    const b = iconBox(part.m);
    const px = iconPixels(part.m);
    for (let j = 0; j < b.h; j++)
      for (let i = 0; i < b.w; i++) {
        const c = px[(b.y + j) * ICON_SIZE + b.x + i];
        const ax = left + i;
        const ay = y + 7 * k - (b.h >> 1) + j;
        if (c !== 0 && ax >= 0 && ay >= 0 && ax < out.w && ay < out.h) out.px[ay * out.w + ax] = c;
      }
    drawText(out, part.text, left + b.w + 2 * k, y + 4 * k, part.ok ? INK.text : INK.no, k);
    left += width(part, k);
  }
  return at;
}
