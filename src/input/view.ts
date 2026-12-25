import { getLang } from '../i18n/index.ts';
import type { Paint } from '../ui/art/paint.ts';
import { button, knob, ring, strip, type Look, type StickLook } from './art.ts';
import { CORNER, FIGHT, fitWords, type ButtonId, type Rect, type TouchLayout } from './layout.ts';
import type { Mode, Scene } from './scene.ts';
import type { Stick } from './stick.ts';
import type { Control } from './thin.ts';
import type { Touch } from './touch.ts';
import { namePlate, Words } from './words.ts';
import './touch.css';

/** What the picture of the touch controls needs to know. */
export interface ViewSource {
  readonly scene: Scene;
  readonly touch: Touch;
  /** Fingers play the game right now. */
  readonly active: boolean;
  /** A game is on the screen, played or covered by a menu. */
  readonly present: boolean;
  readonly crouches: boolean;
  isShown(id: ButtonId): boolean;
  /** Somebody stands under it who must not be lost from sight. */
  isThin(id: Control): boolean;
  /** Name of what a button does at the moment, and the one word for it. */
  nameOf(id: ButtonId): string;
  wordFor(id: ButtonId): string;
  readonly settings: { readonly textSize: 0 | 1 | 2 };
}

export interface TouchView {
  arrange(layout: TouchLayout): void;
  /** Once per drawn frame. */
  update(): void;
  dispose(): void;
}

const MODES: readonly Mode[] = ['foot', 'drive', 'place', 'sleep', 'none'];
const ALL: readonly ButtonId[] = [...FIGHT, ...CORNER];
/** Size of the part under the thumb, drawing pixels. */
const KNOB = 26;
/** What the page can know about the touch controls, CSS pixels. */
const PAGE = ['--band', '--corner-w', '--corner-h'] as const;

let bow: readonly Rect[] = [];
let walk: Rect | null = null;

/**
 * The room that the thumbs need right now: the strip below the picture, the small buttons in the upper corner, the
 * large ones round the thumbs and the ring of the stick that walks.
 */
export function thumbRoom(): {
  band: number;
  corner: { w: number; h: number };
  bow: readonly Rect[];
  walk: Rect | null;
} {
  // Read from the attribute: asking for the computed style on every frame would cost a layout.
  const [band, w, h] = PAGE.map(k => parseFloat(document.documentElement.style.getPropertyValue(k)) || 0);
  return { band, corner: { w, h }, bow, walk };
}

interface Key {
  id: ButtonId;
  el: HTMLButtonElement;
  art: HTMLCanvasElement;
  name: HTMLCanvasElement;
  /** Everything its picture depends on, packed into numbers and one name. */
  seen: number;
  held: string | null;
  shown: boolean;
  thin: boolean;
  w: number;
}

interface Pad {
  aims: boolean;
  el: HTMLElement;
  ring: HTMLCanvasElement;
  knob: HTMLCanvasElement;
  look: StickLook | '';
  thin: boolean;
  cx: number;
  cy: number;
}

function place(el: HTMLElement, x: number, y: number, w: number, h: number): void {
  Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
}

/** Puts a drawing on its canvas, `unit` CSS pixels for each of its dots. */
function show(p: Paint, el: HTMLCanvasElement, unit: number): void {
  p.show(el);
  el.style.width = `${p.w * unit}px`;
  el.style.height = `${p.h * unit}px`;
}

/** Draws the sticks and buttons as small canvases. Each is painted again only when something about it changed. */
export class Glass implements TouchView {
  private readonly root: HTMLElement;
  private readonly source: ViewSource;
  private readonly floor = document.createElement('canvas');
  private readonly keys: Key[];
  private readonly sticks: Pad[];
  private readonly words = new Words();
  private layout: TouchLayout | null = null;
  private share = 0;
  private said: string | null | undefined;
  private lang = '';

  constructor(root: HTMLElement, source: ViewSource) {
    this.root = root;
    this.source = source;
    root.classList.add('ztouch');
    this.floor.className = 'floor';
    this.sticks = [false, true].map(aims => {
      const el = document.createElement('div');
      const pad: Pad = {
        aims,
        el,
        ring: document.createElement('canvas'),
        knob: document.createElement('canvas'),
        look: '',
        thin: false,
        cx: NaN,
        cy: NaN,
      };
      el.append(pad.ring, pad.knob);
      return pad;
    });
    this.keys = ALL.map(id => {
      const el = document.createElement('button');
      el.type = 'button';
      el.tabIndex = -1;
      el.dataset.id = id;
      el.hidden = true;
      const art = document.createElement('canvas');
      const name = document.createElement('canvas');
      name.hidden = true;
      el.append(art, name);
      if (id === 'context') el.append(this.words.el);
      return { id, el, art, name, seen: -1, held: null, shown: false, thin: false, w: 0 };
    });
    root.append(this.floor, ...this.sticks.map(s => s.el), ...this.keys.map(k => k.el));
  }

  dispose(): void {
    this.root.replaceChildren();
    this.root.classList.remove('ztouch', 'on', 'strip');
    for (const name of PAGE) document.documentElement.style.removeProperty(name);
    bow = [];
    walk = null;
  }

  arrange(layout: TouchLayout): void {
    this.layout = layout;
    const { shape, unit, band, corner, spots } = layout;
    // Picture, display and menus keep clear of the strip below and of the small buttons in the upper corner.
    const sizes = [band, corner.w, corner.h];
    PAGE.forEach((name, i) => document.documentElement.style.setProperty(name, `${sizes[i]}px`));
    bow = [spots.roll, spots.weapon, spots.crouch, spots.light, layout.words];
    bow = [...bow, ...(layout.portrait ? CORNER.map(id => spots[id]) : [spots.camera])];
    const { move, radius } = layout;
    walk = { x: move.x - radius, y: move.y - radius, w: 2 * radius, h: 2 * radius };
    if (band > 0) show(strip(Math.ceil(shape.w / unit), Math.ceil(band / unit)), this.floor, unit);
    for (const k of this.keys) k.seen = -1;
    for (const s of this.sticks) s.look = '';
    this.said = undefined;
    this.lang = '';
  }

  update(): void {
    const { source, root, layout } = this;
    if (!layout) return;
    const { active } = source;
    root.classList.toggle('on', active);
    root.classList.toggle('strip', source.present && layout.portrait);
    if (!active) return;
    this.speak(layout);
    for (const k of this.keys) this.key(k, layout);
    this.stick(this.sticks[0], source.touch.move, layout.move, layout);
    this.stick(this.sticks[1], source.touch.aim, layout.aim, layout);
  }

  /** The words of the context button decide how wide it is. */
  private speak(layout: TouchLayout): void {
    const { scene, settings } = this.source;
    const lang = getLang();
    if (lang !== this.lang) for (const k of this.keys) k.seen = -1;
    // Lying down speed and fuel need the room at the wheel, and the display names the buttons of the builder.
    const alone = !layout.portrait && (scene.mode === 'drive' || scene.mode === 'place');
    const text = alone ? null : scene.words;
    if (text === this.said && lang === this.lang) return;
    this.said = text;
    this.lang = lang;
    const width = this.words.write(text ?? '', layout, settings.textSize, scene.can);
    fitWords(layout, alone ? null : width);
  }

  private key(k: Key, layout: TouchLayout): void {
    const { source } = this;
    const { scene, touch } = source;
    const shown = source.isShown(k.id);
    if (shown !== k.shown) k.el.hidden = !(k.shown = shown);
    if (!shown) return;
    this.fade(k, k.id);
    const look: Look = {
      down: touch.isPressed(k.id),
      lit: (k.id === 'crouch' && source.crouches) || (k.id === 'light' && scene.lampOn),
      // Words need a quiet ground, whatever the picture shows behind them.
      solid: k.id === 'context' || (layout.portrait && layout.spots[k.id].y > layout.shape.h - layout.band),
      bare: k.id === 'context' && this.words.bare,
    };
    const bits = [
      look.down,
      look.lit,
      look.bare,
      scene.gun,
      scene.push,
      scene.throws,
      scene.can,
      scene.lampOn,
      scene.words === '',
      scene.first,
    ];
    let seen = MODES.indexOf(scene.mode);
    for (const b of bits) seen = seen * 2 + (b ? 1 : 0);
    const r = layout.spots[k.id];
    const share = k.id === 'context' ? scene.share : 0;
    const same = seen === k.seen && scene.held === k.held && r.w === k.w;
    if (same && (k.id !== 'context' || Math.abs(share - this.share) < 0.01)) return;
    const unit = (CORNER as readonly string[]).includes(k.id) ? layout.small : layout.unit;
    if (!same) {
      place(k.el, r.x, r.y, r.w, r.h);
      k.el.ariaLabel = source.nameOf(k.id);
    }
    const p = button(k.id, Math.round(r.w / unit), Math.round(r.h / unit), scene, look, share);
    show(p, k.art, unit);
    if (k.id === 'context') this.share = share;
    if (!same) this.plate(k, r, layout);
    Object.assign(k, { seen, held: scene.held, w: r.w });
  }

  /** The name under a button, over its lower rim, so that it stays clear of what comes below. */
  private plate(k: Key, r: Rect, layout: TouchLayout): void {
    // The button with the words says its own name, unless they have no room and it is as round as the others.
    const round = FIGHT.some(id => id === k.id) && (k.id !== 'context' || r.w === r.h);
    k.name.hidden = !(this.source.scene.first && (round || (k.id === 'camera' && !layout.portrait)));
    if (k.name.hidden) return;
    const { p, dot } = namePlate(this.source.wordFor(k.id), layout.shape.dpr);
    show(p, k.name, dot);
    const snap = (v: number): number => Math.round(v * layout.shape.dpr) / layout.shape.dpr;
    Object.assign(k.name.style, {
      left: `${snap((r.w - p.w * dot) / 2)}px`,
      top: `${snap(r.h - p.h * dot * 0.6)}px`,
    });
  }

  /** Lets the picture through where it matters more than the control. */
  private fade(c: Key | Pad, id: Control): void {
    const thin = this.source.isThin(id);
    if (thin !== c.thin) c.el.classList.toggle('thin', (c.thin = thin));
  }

  private stick(s: Pad, now: Stick, home: { x: number; y: number }, layout: TouchLayout): void {
    this.fade(s, s.aims ? 'aim' : 'move');
    const { unit, radius, portrait, shape } = layout;
    const dots = Math.round(radius / unit);
    const look: StickLook = now.finger < 0 ? 'rest' : now.loud ? 'loud' : 'held';
    if (look !== s.look) {
      show(ring(dots, s.aims, look, portrait), s.ring, unit);
      show(knob(KNOB, look, s.aims), s.knob, unit);
      s.knob.hidden = look === 'rest';
      s.look = look;
    }
    const cx = now.finger < 0 ? home.x : now.cx;
    const cy = now.finger < 0 ? home.y : now.cy;
    const snap = (v: number): number => Math.round(v * shape.dpr) / shape.dpr;
    if (cx !== s.cx || cy !== s.cy) {
      const half = (dots + 2) * unit;
      place(s.el, snap(cx - half), snap(cy - half), half * 2, half * 2);
      s.cx = cx;
      s.cy = cy;
    }
    if (look === 'rest') return;
    const at = (dots + 2 - KNOB / 2) * unit;
    s.knob.style.transform = `translate(${snap(at + now.x * radius)}px, ${snap(at + now.y * radius)}px)`;
  }
}
