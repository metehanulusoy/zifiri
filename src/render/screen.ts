import type { AimContext } from '../app/contracts.ts';
import type { ActionId } from '../app/settings.ts';
import { CHEST } from '../input/math.ts';
import type { Sim } from '../sim/sim.ts';
import { cursorCss, type CursorKind } from './cursor.ts';
import type { Box } from './hud/edges.ts';
import { Hud, SLOTS } from './hud/hud.ts';
import { freeMiddle, type Rooms } from './hud/places.ts';
import { sizesFor } from './size.ts';
import { Stage, type StageView, type Stock } from './stage.ts';

/** The display is redrawn this often, and at once when something important changed. */
const HUD_EVERY = 1 / 24;
/** Up to this height of the page, in CSS pixels, menu.css puts the words of the title into two columns. */
const LOW = 480;

export interface Layout {
  touch: boolean;
  holds?: boolean;
  textSize: 0 | 1 | 2;
  /** CSS pixels at the bottom that belong to the thumbs and not to the picture. */
  band: number;
  /** CSS pixels that the small buttons take in the upper right corner, 0 without them. */
  corner: { w: number; h: number };
  /** The large buttons round the thumbs, and the ring of the stick that walks, CSS pixels. */
  bow?: readonly Rect[];
  walk?: Rect | null;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Layer {
  el: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  image: ImageData | null;
  px: Uint32Array | null;
}

/** Finished pixels only pass through a canvas, and saves read them back: the graphics card would be a detour. */
const PLAIN: CanvasRenderingContext2DSettings = { willReadFrequently: true };

function layer(el: HTMLCanvasElement, opaque: boolean): Layer {
  const ctx = el.getContext('2d', { ...PLAIN, alpha: !opaque });
  if (!ctx) throw new Error('canvas 2d is not available');
  Object.assign(el.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    imageRendering: 'pixelated',
    transformOrigin: '0 0',
    pointerEvents: 'none',
  });
  return { el, ctx, image: null, px: null };
}

const scaled = (b: Box, k: number): Box => [b[0] * k, b[1] * k, b[2] * k, b[3] * k];
const boxOf = ({ x, y, w, h }: Rect, k: number): Box => [x * k, y * k, (x + w) * k, (y + h) * k];

/** Copies pixels to a canvas; the ImageData is only a window onto the renderer's own memory. */
function show(l: Layer, px: Uint32Array, w: number, h: number): void {
  if (l.px !== px || !l.image || l.el.width !== w || l.el.height !== h) {
    l.el.width = w;
    l.el.height = h;
    l.image = new ImageData(new Uint8ClampedArray(px.buffer as ArrayBuffer, px.byteOffset, w * h * 4), w, h);
    l.px = px;
  }
  l.ctx.putImageData(l.image, 0, 0);
}

/** The three canvases of the page: the world, the player gliding above it, and the display. */
export class Screen {
  readonly root: HTMLElement;
  readonly surface: HTMLCanvasElement;
  readonly hud = new Hud();
  stage: Stage | null = null;
  /** Something to draw over the finished picture before it is shown, for the developer view. */
  over: ((stage: Stage) => void) | null = null;
  /** Is a page open over the game? */
  covered = false;
  /** Where the page shows words over the picture, CSS pixels. The signs in the world and the goal give way to them. */
  words: readonly Box[] = [];
  /** Device pixels per game pixel and per pixel of the display. */
  k = 4;
  private hs = 4;
  private dpr = 1;
  private w = 480;
  private h = 270;
  private low = false;
  private readonly world: Layer;
  private readonly hero: Layer;
  private readonly glass: Layer;
  private readonly probe = document.createElement('div');
  private layout: Layout = { touch: false, textSize: 0, band: 0, corner: { w: 0, h: 0 } };
  private inset = { top: 0, right: 0, bottom: 0, left: 0 };
  private hudT = 1;
  private bright = 0;
  private hudKey = '';
  private cursor = '';
  private moved = '';

  constructor(root: HTMLElement) {
    this.root = root;
    const find = (id: string): HTMLCanvasElement => {
      const el = root.querySelector<HTMLCanvasElement>(`canvas#${id}`) ?? document.createElement('canvas');
      el.id = id;
      if (!el.isConnected) root.append(el);
      return el;
    };
    this.world = layer(find('game'), true);
    this.hero = layer(find('hero'), false);
    this.glass = layer(find('hud'), false);
    this.surface = this.glass.el;
    this.surface.style.pointerEvents = 'auto';
    this.surface.style.touchAction = 'none';
    // Safe areas are only known to CSS; an empty box carries them over.
    this.probe.style.cssText =
      'position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    root.append(this.probe);
    new ResizeObserver(() => this.measure()).observe(root);
    this.measure();
  }

  attach(sim: Sim, stock: Stock): void {
    this.stage = new Stage(sim, stock);
    this.stage.resize(this.w, this.h);
    this.hudKey = '';
  }

  arrange(layout: Layout): void {
    const { layout: old } = this;
    this.layout = layout;
    const same = old.corner.w === layout.corner.w && old.corner.h === layout.corner.h && old.band === layout.band;
    if (same && old.touch === layout.touch && old.textSize === layout.textSize) return;
    this.measure();
  }

  /** Fits the canvases into the page. */
  private measure(): void {
    const dpr = window.devicePixelRatio || 1;
    const { layout, root } = this;
    const W = Math.max(160, Math.round(root.clientWidth * dpr));
    const H = Math.max(160, Math.round((root.clientHeight - layout.band) * dpr));
    const lying = root.clientWidth >= root.clientHeight;
    const pose = !lying ? 'standing' : layout.touch ? 'thumbs' : 'lying';
    const { world: k, display: hs } = sizesFor(W, H, dpr, pose, layout.textSize);
    this.dpr = dpr;
    this.low = root.clientHeight <= LOW;
    this.k = k;
    this.w = Math.ceil(W / k) + 1;
    this.h = Math.ceil(H / k) + 1;
    this.stage?.resize(this.w, this.h);
    this.size(this.world.el, this.w, this.h, k);
    this.hs = hs;
    this.hud.resize(Math.floor(W / hs), Math.floor(H / hs));
    this.size(this.glass.el, this.hud.s.w, this.hud.s.h, hs);
    const pad = getComputedStyle(this.probe);
    const px = (v: string): number => Math.ceil(((parseFloat(v) || 0) * dpr) / hs);
    this.inset = {
      top: px(pad.paddingTop),
      right: px(pad.paddingRight),
      bottom: layout.band > 0 ? 0 : px(pad.paddingBottom),
      left: px(pad.paddingLeft),
    };
    this.hudKey = '';
    this.cursor = '';
  }

  private size(el: HTMLCanvasElement, w: number, h: number, k: number): void {
    el.style.width = `${(w * k) / this.dpr}px`;
    el.style.height = `${(h * k) / this.dpr}px`;
  }

  /** Letters in the world grow when asked for, and where a game pixel is smaller than a CSS pixel. */
  get worldText(): number {
    return this.layout.textSize === 2 || this.k / this.dpr < 1.15 ? 2 : 1;
  }

  draw(view: StageView, alpha: number, dt: number): void {
    if (this.dpr !== devicePixelRatio) {
      // The window has come to a screen with finer dots. It keeps its size, so no browser calls that a resize.
      this.measure();
      dispatchEvent(new Event('resize'));
    }
    const { stage, world, dpr, k } = this;
    if (!stage) return;
    const { signs = [], goal } = this.rooms ?? {};
    view.taken = [...this.words, ...signs, ...(goal ? [goal] : [])].map(b => scaled(b, dpr / k));
    view.low = this.low;
    this.lean(stage);
    stage.draw(view, alpha, dt);
    this.over?.(stage);
    const { cam, out, hero } = stage;
    show(world, out.px, out.w, out.h);
    const move = `translate(${-Math.floor(cam.fracX * k) / dpr}px, ${-Math.floor(cam.fracY * k) / dpr}px)`;
    if (move !== this.moved) world.el.style.transform = this.moved = move;
    const { style } = this.hero.el;
    if (hero.shown) {
      show(this.hero, hero.px, hero.w, hero.h);
      this.size(this.hero.el, hero.w, hero.h, k);
      style.transform = `translate(${Math.round(hero.x * k) / dpr}px, ${Math.round(hero.y * k) / dpr}px)`;
      style.display = '';
    } else style.display = 'none';
  }

  /** A phone lying down has its thumbs and quick slots over the picture. The player stands in the middle of the rest. */
  private lean({ cam }: Stage): void {
    const { layout, hud, hs, k, dpr } = this;
    const { bow = [], walk } = layout;
    if (!layout.touch || layout.band > 0 || !walk) cam.offX = cam.offY = 0;
    // Nothing is written for the dead. The picture stays where it was, or it would jump as he falls.
    else if (hud.rooms) {
      const thumbs = [walk, ...bow].map(b => boxOf(b, dpr / hs));
      const at = freeMiddle(hud.s.w, hud.s.h, hud.rooms.signs[SLOTS][1], thumbs);
      cam.offX = Math.round((at.x * hs) / k);
      cam.offY = Math.round((at.y * hs) / k);
    }
  }

  /**
   * `key` names the button of an action, `placing` is true while a structure hangs on the pointer, `count` is the
   * number that is counted down before the game goes on.
   */
  display(sim: Sim, dt: number, time: number, placing: boolean, count: number, key: (a: ActionId) => string): void {
    const { stage, hud, glass, layout } = this;
    if (!stage) return;
    this.hudT += dt;
    const { player: p } = sim.s;
    const now = `${p.hp | 0}/${p.hot}/${p.reload > 0 ? 1 : 0}/${p.slots[p.hot]?.mag ?? 0}/${placing ? 1 : 0}/${p.mode}/${count}`;
    if (now === this.hudKey && this.hudT < HUD_EVERY) return;
    this.hudKey = now;
    this.hudT = 0;
    const { cam } = stage;
    const { touch, holds } = layout;
    this.bright += (this.behindLetters(stage) - this.bright) * 0.15;
    const { bright, inset } = this;
    const css = this.hs / this.dpr;
    const corner = { w: Math.ceil(this.layout.corner.w / css), h: Math.ceil(this.layout.corner.h / css) };
    const bow = layout.bow?.map(b => boxOf(b, 1 / css));
    const words = this.words.map(b => scaled(b, 1 / css));
    const { covered } = this;
    const { x, y, w, h } = stage.signs.plate;
    const prompt = w > 0 ? scaled([x, y, x + w, y + h], this.k / this.hs) : null;
    hud.draw({
      sim,
      cam,
      touch,
      holds,
      css,
      corner,
      bow,
      inset,
      time,
      placing,
      count,
      bright,
      words,
      prompt,
      covered,
      key,
    });
    show(glass, hud.s.px, hud.s.w, hud.s.h);
  }

  /** Where words find room between the display and the player, CSS pixels. Null while no display is shown. */
  get rooms(): Rooms | null {
    const { rooms } = this.hud;
    if (!this.stage || !rooms) return null;
    const dot = this.hs / this.dpr;
    const { news, sounds, beside, goal, signs, up } = rooms;
    const of = (b: Box): Box => scaled(b, dot);
    const maybe = (b: Box | null): Box | null => b && of(b);
    const [more, second, plate] = [sounds, beside, goal].map(maybe);
    return { dot, up, news: of(news), sounds: more, beside: second, goal: plate, signs: signs.map(of) };
  }

  /** 0 for a dark corner, 1 for snow in the beam of a lamp. A few dozen pixels are enough to tell. */
  private behindLetters({ out }: Stage): number {
    const k = this.hs / this.k;
    let sum = 0;
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 10; i++) {
        const x = Math.min(out.w - 1, Math.floor((i * 11 + 10) * k));
        const y = Math.min(out.h - 1, Math.floor((j * 8 + 10) * k));
        const c = out.px[y * out.w + x];
        sum += (c & 255) * 0.3 + ((c >> 8) & 255) * 0.6 + ((c >> 16) & 255) * 0.1;
      }
    return Math.min(1, Math.max(0, (sum / 60 - 84) / 90));
  }

  /** Empties the display, for the title screen. */
  blank(): void {
    if (this.hudKey === 'blank') return;
    this.hudKey = 'blank';
    this.glass.ctx.clearRect(0, 0, this.glass.el.width, this.glass.el.height);
    this.hero.el.style.display = 'none';
  }

  /** Where the player stands on the page, for the hand that aims. */
  aim(ctx: AimContext): void {
    const { stage, k, dpr } = this;
    if (!stage) return;
    const { cam, sim } = stage;
    const { player: p } = sim.s;
    const own = p.vehicle >= 0 ? sim.s.vehicles[p.vehicle] : p;
    ctx.angle = cam.angle;
    ctx.scale = k / dpr;
    ctx.px = (cam.sx(own.x, own.y) - cam.fracX) * ctx.scale;
    ctx.py = (cam.sy(own.x, own.y, p.vehicle >= 0 ? 0 : CHEST) - cam.fracY) * ctx.scale;
    ctx.inVehicle = p.vehicle >= 0;
  }

  /** The point on the ground under a point of the page. */
  ground(x: number, y: number): { x: number; y: number } | null {
    const { stage, k, dpr } = this;
    return stage ? stage.cam.toWorld((x * dpr) / k, (y * dpr) / k) : null;
  }

  /** Which quick slot was tapped, -1 for none. */
  slotAt(x: number, y: number): number {
    return this.hud.slotAt((x * this.dpr) / this.hs, (y * this.dpr) / this.hs);
  }

  pointer(kind: CursorKind | null): void {
    const css = kind ? cursorCss(kind, this.k / this.dpr >= 4.5) : 'default';
    if (css === this.cursor) return;
    this.cursor = css;
    this.surface.style.cursor = css;
  }

  /** The middle of the picture in another shape, for saves and the share card. */
  snapshot(w: number, h: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', PLAIN);
    const { stage, world, hero } = this;
    if (!g || !stage) return c;
    const { out } = stage;
    const s = Math.max(w / (out.w - 1), h / (out.h - 1));
    const sw = w / s;
    const sh = h / s;
    // Round the player, wherever the thumbs have moved him to.
    const { offX, offY } = stage.cam;
    const x0 = Math.floor(Math.max(0, Math.min(out.w - sw, (out.w - sw) / 2 + offX)));
    const y0 = Math.floor(Math.max(0, Math.min(out.h - sh, (out.h - sh) / 2 + offY)));
    g.imageSmoothingEnabled = s < 1;
    g.drawImage(world.el, x0, y0, sw, sh, 0, 0, w, h);
    if (stage.hero.shown) {
      const x = Math.round(stage.hero.x + stage.cam.fracX) - x0;
      const y = Math.round(stage.hero.y + stage.cam.fracY) - y0;
      g.drawImage(hero.el, x * s, y * s, stage.hero.w * s, stage.hero.h * s);
    }
    return c;
  }
}
