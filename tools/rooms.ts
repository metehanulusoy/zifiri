/**
 * Pictures of furniture and interiors without a browser. Everything is written to plans/rooms/.
 *   node tools/rooms.ts sheet [part of a name ...]     all furniture models from two sides
 *   node tools/rooms.ts kinds [building style ...]     furnished buildings with the roof off
 *   node tools/rooms.ts town [kind or building id ...] the same for buildings of the finished town
 * SEED (default 1), TURN (0 to 7) and NIGHT change the pictures of the buildings.
 */
import { mkdirSync } from 'node:fs';
import { Rng } from '../src/core/rng.ts';
import { AMBIENT } from '../src/data/palette.ts';
import { bake, TILT } from '../src/render/bake.ts';
import { buildPalette, hex } from '../src/render/color.ts';
import { BAYER, Compositor, type Mood } from '../src/render/composite.ts';
import { drawText, textWidth, type Surface } from '../src/render/font.ts';
import { Frame } from '../src/render/frame.ts';
import { LightMap } from '../src/render/lightmap.ts';
import { FURNITURE_MODELS } from '../src/render/models/furniture.ts';
import { person } from '../src/render/models/person.ts';
import { PLAYER } from '../src/render/models/looks.ts';
import { Scenery } from '../src/render/scenery.ts';
import type { Vox } from '../src/render/vox.ts';
import { fillGround } from '../src/world/builder.ts';
import { createWorld, Ground, type Building, type World } from '../src/world/grid.ts';
import { furnishBuilding, storyScenes } from '../src/world/rooms.ts';
import { generateTown } from '../src/world/town.ts';
import { build, sizeOf } from '../src/world/town/shell.ts';
import { openSite } from '../src/world/town/site.ts';
import { STYLES, type StyleId } from '../src/world/town/styles.ts';
import { savePng } from './lib/png.ts';

const OUT = 'plans/rooms';
const DEG = Math.PI / 180;

function crop(frame: Frame): Uint32Array {
  const out = new Uint32Array(frame.w * frame.h);
  for (let y = 0; y < frame.h; y++)
    for (let x = 0; x < frame.w; x++) out[y * frame.w + x] = frame.C[frame.origin + y * frame.stride + x];
  return out;
}

/** Looks shown per model; `ALL=1` shows every one, `ROTS=0,3` other sides than the usual two. */
const MOST = process.env.ALL ? 16 : 4;
const ROTS = (process.env.ROTS ?? '1,2').split(',').map(Number);

/** Variants shown per model; the ones beyond the last different look repeat and are left out. */
function variantsOf(make: (variant: number) => Vox): number[] {
  const seen = new Set<string>();
  const out: number[] = [];
  for (let k = 0; k < 16 && out.length < MOST; k++) {
    const v = make(k);
    const id = `${v.w}x${v.l}x${v.h}:${v.slots.map(s => s.color).join()}:${Buffer.from(v.d).toString('base64')}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(k);
  }
  return out;
}

function widthOf(name: string, variant: number, v: Vox): number {
  return Math.max(Math.ceil(Math.hypot(v.w, v.l)) + 6, Math.ceil(textWidth(`${name} ${variant}`) / 2) + 3);
}

function sheet(filters: string[]): void {
  const names = Object.keys(FURNITURE_MODELS).filter(n => filters.length === 0 || filters.some(f => n.includes(f)));
  const cells: { name: string; variant: number; vox: Vox }[] = [];
  for (const name of names)
    for (const variant of variantsOf(FURNITURE_MODELS[name]))
      cells.push({ name, variant, vox: FURNITURE_MODELS[name](variant) });
  const W = 480;
  const pages: (typeof cells)[number][][] = [[]];
  // Rows are packed left to right; a page is as tall as it needs to be.
  let page = 0;
  let x = 0;
  let y = 0;
  let tall = 0;
  const place: { page: number; x: number; y: number }[] = [];
  for (const c of cells) {
    const wide = widthOf(c.name, c.variant, c.vox);
    const high = Math.ceil(Math.hypot(c.vox.w, c.vox.l) * 0.72 + c.vox.h) + 14;
    if (x + wide * 2 > W) {
      x = 0;
      y += tall;
      tall = 0;
    }
    if (y + high > 560) {
      page++;
      pages.push([]);
      x = y = tall = 0;
    }
    pages[page].push(c);
    place.push({ page, x, y });
    x += wide * 2;
    tall = Math.max(tall, high);
  }
  let n = 0;
  pages.forEach((list, p) => {
    const H = Math.max(80, ...list.map((c, i) => place[n + i].y + c.vox.h + Math.hypot(c.vox.w, c.vox.l) + 14));
    const frame = new Frame();
    frame.resize(W, Math.ceil(H));
    frame.C.fill((hex(0x6b625c) | 0x40000000) >>> 0);
    const labels: [string, number, number][] = [];
    for (const c of list) {
      const at = place[n++];
      const wide = widthOf(c.name, c.variant, c.vox);
      const deep = Math.hypot(c.vox.w, c.vox.l) * 0.72;
      const pal = buildPalette(c.vox.slots);
      ROTS.slice(0, 2).forEach((rot, i) => {
        const s = bake(c.vox, (-35 + rot * 90) * DEG);
        const cx = Math.round(at.x + wide * (i + 0.5));
        const cy = Math.round(at.y + 10 + c.vox.h + deep / 2);
        if (s.shadow) frame.shadow(s.shadow, cx, cy);
        frame.blit(s, pal, cx, cy);
      });
      labels.push([`${c.name} ${c.variant}`, at.x + 1, at.y + 2]);
    }
    const me = bake(person(PLAYER, { right: [0, 0, -5], left: [0, 0, -5] }), 60 * DEG);
    frame.blit(me, buildPalette(person(PLAYER, { right: [0, 0, -5], left: [0, 0, -5] }).slots), W - 14, 40);
    const surface: Surface = { w: frame.w, h: frame.h, px: crop(frame) };
    for (const [text, lx, ly] of labels) drawText(surface, text, lx, ly, hex(0xfff1d6));
    const file = `${OUT}/sheet-${filters.join('-') || 'all'}-${p}.png`;
    savePng(file, surface.px, surface.w, surface.h, 3);
    console.log(file, surface.w, surface.h, `${list.length} models`);
  });
}

const SEED = Number(process.env.SEED ?? 1);
const TURN = Number(process.env.TURN ?? 0);
const NIGHT = Boolean(process.env.NIGHT);

/** A meadow with one furnished building in the middle, dressed the way the town dresses it. */
function lonely(style: StyleId, seed: number): { world: World; b: Building } {
  const world = createWorld(seed);
  fillGround(world, 0, 0, 256, 256, Ground.Grass);
  const site = openSite(world);
  const rng = new Rng(seed, `rooms:${style}`);
  const size = sizeOf(style, 2, rng);
  const b = build(
    site,
    { style, region: 1, x: 128 - (size.w >> 1), y: 128 - (size.l >> 1), ...size, front: 2 },
    rng,
  );
  furnishBuilding(world, b, rng);
  return { world, b };
}

function photo(world: World, b: Building, turn: number, open: boolean): Surface {
  const scenery = new Scenery(world);
  scenery.setTurn(turn);
  const a = scenery.angle;
  const c = Math.abs(Math.cos(a));
  const s = Math.abs(Math.sin(a));
  const W = Math.ceil((b.w * c + b.l * s) * 16) + 26;
  const H = Math.ceil((b.w * s + b.l * c) * 16 * TILT) + 62;
  const frame = new Frame();
  frame.resize(W, H);
  const x = (b.x + b.w / 2) * 16;
  const y = (b.y + b.l / 2) * 16;
  const u0 = Math.floor(x * Math.cos(a) - y * Math.sin(a) - W / 2);
  const v0 = Math.floor((x * Math.sin(a) + y * Math.cos(a)) * TILT - H / 2 - 16);
  scenery.draw(frame, u0, v0, 999);
  const fade = new Uint8Array(256);
  if (open) fade[b.id] = 16;
  scenery.drawUpper(frame, u0, v0, fade, BAYER);
  const lights = new LightMap();
  lights.begin(u0, v0, W, H, a);
  const mood: Mood = {
    sky: NIGHT ? AMBIENT.night : AMBIENT.day,
    indoor: NIGHT ? AMBIENT.indoorNight : [150, 150, 160],
    haze: 40,
    fog: 0,
    fogColor: [150, 160, 180],
    reach: 240,
    veil: 0,
    flash: 0,
    wet: 0,
    snow: 0,
  };
  const px = new Uint32Array(W * H);
  new Compositor().run(frame, lights, mood, u0, v0, 0, px, NIGHT);
  return { w: W, h: H, px };
}

/** Lays pictures side by side with a line of text on each. */
function album(file: string, shots: { shot: Surface; text: string }[]): void {
  const wide = Math.max(...shots.map(s => s.shot.w));
  const cols = Math.min(shots.length, wide > 330 ? 1 : wide > 150 ? 2 : 3);
  const high = Math.max(...shots.map(s => s.shot.h));
  const W = wide * cols;
  const H = high * Math.ceil(shots.length / cols);
  const all: Surface = { w: W, h: H, px: new Uint32Array(W * H).fill(hex(0x2a2f33)) };
  shots.forEach(({ shot, text }, i) => {
    const x0 = (i % cols) * wide;
    const y0 = Math.floor(i / cols) * high;
    for (let y = 0; y < shot.h; y++) all.px.set(shot.px.subarray(y * shot.w, (y + 1) * shot.w), (y0 + y) * W + x0);
    drawText(all, text, x0 + 3, y0 + 3, hex(0xfff1d6));
  });
  savePng(file, all.px, W, H, W > 500 ? 2 : 3);
  console.log(file, W, H);
}

/** Four seeds of every building style, one picture per style. */
function kinds(filters: string[]): void {
  const names = (Object.keys(STYLES) as StyleId[]).filter(n => filters.length === 0 || filters.includes(n));
  for (const name of names) {
    const shots = Array.from({ length: Number(process.env.N ?? 4) }, (_, k) => {
      const { world, b } = lonely(name, SEED + k);
      const text = `${SEED + k} ${storyScenes(world).get(b.id) ?? ''}`;
      console.log(name, text, world.rooms.map(r => r.kind).join(' '));
      return { shot: photo(world, b, TURN, true), text };
    });
    album(`${OUT}/kind-${name}.png`, shots);
  }
}

/** Buildings of the finished town by kind or number, up to `N` of them. */
function town(filters: string[]): void {
  const world = generateTown(SEED);
  const list = world.buildings.filter(
    b => filters.length === 0 || filters.includes(b.kind) || filters.includes(String(b.id)),
  );
  const shots = list.slice(0, Number(process.env.N ?? 6)).map(b => ({
    shot: photo(world, b, TURN, true),
    text: `${b.id} ${b.signs[0]?.text ?? b.kind} ${storyScenes(world).get(b.id) ?? ''}`,
  }));
  album(`${OUT}/town-${filters.join('-') || 'all'}-${SEED}.png`, shots);
}

mkdirSync(OUT, { recursive: true });
const [, , mode = 'sheet', ...rest] = process.argv;
if (mode === 'sheet') sheet(rest);
if (mode === 'kinds') kinds(rest);
if (mode === 'town') town(rest);
