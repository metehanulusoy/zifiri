import type { ItemId } from '../../data/items.ts';
import type { RegionKey } from '../../data/regions.ts';
import type { SkillId } from '../../data/skills.ts';
import type { StructureKind } from '../../data/structures.ts';
import { ink } from '../art/paint.ts';
import { ARMS } from './arms.ts';
import { GEAR } from './gear.ts';
import { GOODS } from './goods.ts';
import { ICON, parseIcon } from './pix.ts';
import { PLACES } from './places.ts';
import { SIGNS, type SignId } from './signs.ts';
import { TALENTS } from './talents.ts';
import { WORKS } from './works.ts';

export type { SignId } from './signs.ts';
export type IconId = ItemId | StructureKind | SkillId | SignId | RegionKey;

export const ICON_SIZE = ICON;

const ART: Record<IconId, string> = { ...GOODS, ...ARMS, ...GEAR, ...WORKS, ...TALENTS, ...SIGNS, ...PLACES };

export const ICON_IDS = Object.keys(ART) as IconId[];

const cache = new Map<string, Uint32Array>();

/** 16 x 16 pixels as 0xAABBGGRR, dark border included. For canvases that work on plain pixels. */
export function iconPixels(id: IconId): Uint32Array {
  let px = cache.get(id);
  if (px) return px;
  const { colors, soft } = parseIcon(ART[id]);
  const hard = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < ICON && y < ICON && colors[y * ICON + x] !== null && soft[y * ICON + x] === 0;
  const edge = ink('ink');
  px = new Uint32Array(ICON * ICON);
  for (let y = 0; y < ICON; y++)
    for (let x = 0; x < ICON; x++) {
      const c = colors[y * ICON + x];
      if (c) px[y * ICON + x] = ink(c);
      else if (hard(x - 1, y) || hard(x + 1, y) || hard(x, y - 1) || hard(x, y + 1)) px[y * ICON + x] = edge;
    }
  cache.set(id, px);
  return px;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The part of an icon that has pixels, so that signs can sit tight beside a word. */
export function iconBox(id: IconId): Box {
  const px = iconPixels(id);
  let [x0, y0, x1, y1] = [ICON, ICON, 0, 0];
  for (let i = 0; i < px.length; i++) {
    if (px[i] === 0) continue;
    const x = i % ICON;
    const y = (i - x) / ICON;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x + 1);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y + 1);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

const sheets = new Map<string, HTMLCanvasElement>();

function canvasOf(id: IconId): HTMLCanvasElement {
  let c = sheets.get(id);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = ICON;
  c.height = ICON;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(ICON, ICON);
  new Uint32Array(img.data.buffer).set(iconPixels(id));
  ctx.putImageData(img, 0, 0);
  sheets.set(id, c);
  return c;
}

/** Draws an icon with its upper left corner at x, y; every pixel becomes `scale` pixels wide. */
export function drawIcon(ctx: CanvasRenderingContext2D, id: IconId, x: number, y: number, scale = 1): void {
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(canvasOf(id), x, y, ICON * scale, ICON * scale);
  ctx.imageSmoothingEnabled = smooth;
}

const urls = new Map<string, string>();

/** The icon as a PNG data address. With `tight` only the part that has pixels. */
export function iconUrl(id: IconId, scale = 1, tight = false): string {
  const key = `${id} ${scale} ${tight ? 1 : 0}`;
  let url = urls.get(key);
  if (url) return url;
  const b = tight ? iconBox(id) : { x: 0, y: 0, w: ICON, h: ICON };
  const c = document.createElement('canvas');
  c.width = b.w * scale;
  c.height = b.h * scale;
  drawIcon(c.getContext('2d')!, id, -b.x * scale, -b.y * scale, scale);
  url = c.toDataURL();
  urls.set(key, url);
  return url;
}
